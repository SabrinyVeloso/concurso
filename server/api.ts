import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { z } from "zod";
import { prisma } from "./db.js";

const SESSION_COOKIE = "setec_session";
const SESSION_DAYS = 7;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const emailSchema = z.string().trim().email().max(255).transform((email) => email.toLowerCase());
const dateSchema = z.string().date();
const passwordSchema = z.string().min(8).max(72);

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

type ApiRequest = IncomingMessage & { body?: unknown };
type AuthUser = { id: string; email: string; displayName: string };
type AuthenticatedRequest = { user: AuthUser; sessionToken: string };

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
}).strict();

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();

const recoveryRequestSchema = z.object({ email: emailSchema }).strict();
const passwordResetSchema = z.object({
  token: z.string().min(32).max(200),
  password: passwordSchema,
}).strict();

const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(100),
  study_start_date: dateSchema,
  study_end_date: dateSchema,
  exam_date: dateSchema,
  daily_goal_minutes: z.number().int().min(3).max(1440),
  weekly_goal_minutes: z.number().int().min(1).max(10080),
  study_days: z.array(z.number().int().min(0).max(6)).min(1).max(7)
    .refine((days) => new Set(days).size === days.length, "Os dias de estudo não podem se repetir."),
  theme: z.enum(["light", "dark"]),
  notifications_enabled: z.boolean(),
}).strict().refine(
  (profile) => profile.study_start_date <= profile.study_end_date && profile.study_end_date <= profile.exam_date,
  { message: "As datas devem estar na ordem: início, fim do planejamento e prova." },
);

const activityCreateSchema = z.object({
  topic_key: z.string().min(1).max(180),
  planned_date: dateSchema,
  planned_minutes: z.number().int().min(1).max(1440),
  status: z.enum(["pending", "completed"]).default("pending"),
  sort_order: z.number().int().min(0).default(0),
  note: z.string().max(2000).default(""),
  completed_at: z.string().datetime().nullable().optional(),
}).strict();

const activityPatchSchema = z.object({
  topic_key: z.string().min(1).max(180).optional(),
  planned_date: dateSchema.optional(),
  planned_minutes: z.number().int().min(1).max(1440).optional(),
  status: z.enum(["pending", "completed"]).optional(),
  sort_order: z.number().int().min(0).optional(),
  note: z.string().max(2000).optional(),
  completed_at: z.string().datetime().nullable().optional(),
}).strict().refine((patch) => Object.keys(patch).length > 0, "Informe ao menos um campo para atualizar.");

const reorderSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    sort_order: z.number().int().min(0),
  }).strict()).length(2),
}).strict();

const progressSchema = z.object({
  topic_key: z.string().min(1).max(180),
  status: z.enum(["not_started", "in_progress", "completed", "review"]),
  notes: z.string().max(10000),
  difficulty: z.number().int().min(1).max(5).nullable(),
  last_review_at: dateSchema.nullable(),
  completed_at: z.string().datetime().nullable(),
}).strict();

const questionSchema = z.object({
  studied_on: dateSchema,
  topic_key: z.string().min(1).max(180),
  source: z.string().max(500),
  question_count: z.number().int().positive().max(100000),
  correct_count: z.number().int().nonnegative().max(100000),
  incorrect_count: z.number().int().nonnegative().max(100000),
  notes: z.string().max(5000),
}).strict().refine(
  (result) => result.correct_count + result.incorrect_count === result.question_count,
  { message: "O total de acertos e erros deve ser igual ao total de questões." },
);

const backupProfileSchema = profileSchema;
const backupSchema = z.object({
  schema_version: z.literal(1),
  exported_at: z.string().datetime(),
  profile: backupProfileSchema,
  topic_progress: z.array(progressSchema).max(500),
  activities: z.array(z.object({
    id: z.string().uuid(),
    topic_key: z.string().min(1).max(180),
    planned_date: dateSchema,
    planned_minutes: z.number().int().min(1).max(1440),
    status: z.enum(["pending", "completed"]),
    sort_order: z.number().int().min(0),
    note: z.string().max(2000),
    completed_at: z.string().datetime().nullable(),
  }).strict()).max(5000),
  sessions: z.array(z.object({
    id: z.string().uuid(),
    topic_key: z.string().min(1).max(180),
    started_at: z.string().datetime(),
    ended_at: z.string().datetime(),
    elapsed_seconds: z.number().int().nonnegative(),
    state: z.literal("completed"),
  }).strict()).max(10000),
  question_results: z.array(z.object({
    id: z.string().uuid(),
    studied_on: dateSchema,
    topic_key: z.string().min(1).max(180),
    source: z.string().max(500),
    question_count: z.number().int().positive(),
    correct_count: z.number().int().nonnegative(),
    incorrect_count: z.number().int().nonnegative(),
    notes: z.string().max(5000),
  }).strict().refine(
    (result) => result.correct_count + result.incorrect_count === result.question_count,
    { message: "O total de acertos e erros deve ser igual ao total de questões." },
  )).max(10000),
}).strict().refine(
  (backup) => backup.profile.study_start_date <= backup.profile.study_end_date
    && backup.profile.study_end_date <= backup.profile.exam_date,
  { message: "As datas do perfil no backup estão em uma ordem inválida." },
);

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(400, result.error.issues[0]?.message ?? "Os dados enviados são inválidos.");
  }
  return result.data;
}

function dateValue(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateString(value: Date) {
  return value.toISOString().slice(0, 10);
}

function isoString(value: Date | null) {
  return value?.toISOString() ?? null;
}

function serializeProfile(profile: {
  userId: string;
  displayName: string;
  studyStartDate: Date;
  studyEndDate: Date;
  examDate: Date;
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  studyDays: unknown;
  theme: "light" | "dark";
  notificationsEnabled: boolean;
}) {
  if (!Array.isArray(profile.studyDays) || profile.studyDays.some((day) => typeof day !== "number")) {
    throw new Error("Stored study days are invalid.");
  }
  const studyDays: number[] = [];
  for (const day of profile.studyDays) {
    if (typeof day !== "number") throw new Error("Stored study days are invalid.");
    studyDays.push(day);
  }
  return {
    user_id: profile.userId,
    display_name: profile.displayName,
    study_start_date: dateString(profile.studyStartDate),
    study_end_date: dateString(profile.studyEndDate),
    exam_date: dateString(profile.examDate),
    daily_goal_minutes: profile.dailyGoalMinutes,
    weekly_goal_minutes: profile.weeklyGoalMinutes,
    study_days: studyDays,
    theme: profile.theme,
    notifications_enabled: profile.notificationsEnabled,
  };
}

function serializeProgress(row: {
  topicKey: string;
  status: "not_started" | "in_progress" | "completed" | "review";
  notes: string;
  difficulty: number | null;
  lastReviewAt: Date | null;
  completedAt: Date | null;
}) {
  return {
    topic_key: row.topicKey,
    status: row.status,
    notes: row.notes,
    difficulty: row.difficulty,
    last_review_at: row.lastReviewAt ? dateString(row.lastReviewAt) : null,
    completed_at: isoString(row.completedAt),
  };
}

function serializeActivity(row: {
  id: string;
  topicKey: string;
  plannedDate: Date;
  plannedMinutes: number;
  status: "pending" | "completed";
  sortOrder: number;
  note: string;
  completedAt: Date | null;
}) {
  return {
    id: row.id,
    topic_key: row.topicKey,
    planned_date: dateString(row.plannedDate),
    planned_minutes: row.plannedMinutes,
    status: row.status,
    sort_order: row.sortOrder,
    note: row.note,
    completed_at: isoString(row.completedAt),
  };
}

function serializeSession(row: {
  id: string;
  topicKey: string;
  startedAt: Date;
  resumedAt: Date | null;
  endedAt: Date | null;
  elapsedSeconds: number;
  state: "running" | "paused" | "completed";
}) {
  return {
    id: row.id,
    topic_key: row.topicKey,
    started_at: row.startedAt.toISOString(),
    resumed_at: isoString(row.resumedAt),
    ended_at: isoString(row.endedAt),
    elapsed_seconds: row.elapsedSeconds,
    state: row.state,
  };
}

function serializeQuestion(row: {
  id: string;
  studiedOn: Date;
  topicKey: string;
  source: string;
  questionCount: number;
  correctCount: number;
  incorrectCount: number;
  notes: string;
}) {
  return {
    id: row.id,
    studied_on: dateString(row.studiedOn),
    topic_key: row.topicKey,
    source: row.source,
    question_count: row.questionCount,
    correct_count: row.correctCount,
    incorrect_count: row.incorrectCount,
    notes: row.notes,
  };
}

function serializeUser(user: AuthUser) {
  return { id: user.id, email: user.email, display_name: user.displayName };
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function clientAddress(req: IncomingMessage) {
  const forwarded = req.headers["x-forwarded-for"];
  const forwardedValue = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const address = forwardedValue?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  return address.slice(0, 128);
}

async function enforceRateLimit(
  limits: Array<{ key: string; windowMs: number; maximum: number }>,
  message: string,
) {
  const now = new Date();
  await prisma.loginAttempt.deleteMany({
    where: { attemptedAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
  });
  const identifiers = limits.map((limit) => sha256(limit.key));
  const counts = await Promise.all(limits.map((limit, index) => prisma.loginAttempt.count({
    where: {
      identifier: identifiers[index],
      attemptedAt: { gte: new Date(now.getTime() - limit.windowMs) },
    },
  })));
  if (counts.some((count, index) => count >= limits[index].maximum)) {
    throw new ApiError(429, message);
  }
  await prisma.loginAttempt.createMany({
    data: [...new Set(identifiers)].map((identifier) => ({ identifier })),
  });
}

function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

function clearSessionCookie(res: ServerResponse) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure}`);
}

function sessionToken(req: IncomingMessage) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const cookies = Array.isArray(cookieHeader) ? cookieHeader.join(";") : cookieHeader;
  const value = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return value?.slice(SESSION_COOKIE.length + 1) || null;
}

async function authenticate(req: IncomingMessage, res: ServerResponse): Promise<AuthenticatedRequest | null> {
  const token = sessionToken(req);
  if (!token) return null;
  const tokenHash = sha256(token);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: { user: { include: { profile: true } } },
  });
  if (!session) {
    clearSessionCookie(res);
    return null;
  }
  if (session.expiresAt <= new Date()) {
    await prisma.authSession.delete({ where: { tokenHash } });
    clearSessionCookie(res);
    return null;
  }
  if (!session.user.profile) throw new Error("Authenticated user has no profile.");
  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.profile.displayName,
    },
    sessionToken: token,
  };
}

async function requireAuth(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req, res);
  if (!auth) throw new ApiError(401, "Entre na sua conta para continuar.");
  return auth;
}

async function readBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body) as unknown;
      } catch {
        throw new ApiError(400, "O corpo da solicitação não contém JSON válido.");
      }
    }
    return req.body;
  }
  const contentLength = Number(req.headers["content-length"] ?? 0);
  if (contentLength > MAX_BODY_BYTES) throw new ApiError(413, "O arquivo enviado excede o limite de 4 MB.");

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += data.length;
    if (total > MAX_BODY_BYTES) throw new ApiError(413, "O arquivo enviado excede o limite de 4 MB.");
    chunks.push(data);
  }
  if (total === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new ApiError(400, "O corpo da solicitação não contém JSON válido.");
  }
}

function respond(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}

function isPrismaCode(error: unknown, code: string) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

async function assertTopic(topicKey: string) {
  const topic = await prisma.topic.findUnique({ where: { key: topicKey }, select: { key: true } });
  if (!topic) throw new ApiError(400, "O conteúdo selecionado não pertence ao edital cadastrado.");
}

async function issueSession(userId: string, res: ServerResponse) {
  const token = randomBytes(32).toString("base64url");
  await prisma.authSession.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000),
    },
  });
  res.setHeader("Set-Cookie", sessionCookie(token));
}

async function createUser(value: unknown, res: ServerResponse) {
  const input = parse(registerSchema, value);
  if (Buffer.byteLength(input.password, "utf8") > 72) {
    throw new ApiError(400, "A senha deve ter no máximo 72 bytes.");
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      profile: {
        create: {
          displayName: input.name,
          studyStartDate: dateValue("2026-12-13"),
          studyEndDate: dateValue("2027-01-14"),
          examDate: dateValue("2027-01-17"),
          studyDays: [0, 1, 2, 3, 4],
        },
      },
    },
    include: { profile: true },
  });
  if (!user.profile) throw new Error("New account profile was not created.");
  await issueSession(user.id, res);
  return { user: serializeUser({ id: user.id, email: user.email, displayName: user.profile.displayName }) };
}

const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString("hex"), 12);

async function signIn(value: unknown, req: IncomingMessage, res: ServerResponse) {
  const input = parse(loginSchema, value);
  if (Buffer.byteLength(input.password, "utf8") > 72) {
    throw new ApiError(401, "E-mail ou senha incorretos.");
  }
  await enforceRateLimit([
    { key: `login-email:${input.email}`, windowMs: 15 * 60 * 1000, maximum: 10 },
    { key: `login-ip:${clientAddress(req)}`, windowMs: 15 * 60 * 1000, maximum: 50 },
  ], "Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.");

  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });
  const passwordHash = user?.passwordHash ?? await dummyPasswordHash;
  const passwordMatches = await bcrypt.compare(input.password, passwordHash);
  if (!user || !passwordMatches || !user.profile) {
    throw new ApiError(401, "E-mail ou senha incorretos.");
  }

  await issueSession(user.id, res);
  return { user: serializeUser({ id: user.id, email: user.email, displayName: user.profile.displayName }) };
}

async function sendPasswordRecovery(value: unknown, req: IncomingMessage) {
  const { email } = parse(recoveryRequestSchema, value);
  const host = process.env.SMTP_HOST;
  const userName = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  const port = Number(process.env.SMTP_PORT || 587);
  const appUrl = process.env.APP_URL;
  if (!host || !userName || !password || !from || !appUrl || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ApiError(503, "A recuperação de senha ainda não está configurada. Defina as variáveis SMTP e APP_URL.");
  }

  await enforceRateLimit([
    { key: `recovery-email:${email}`, windowMs: 60 * 60 * 1000, maximum: 3 },
    { key: `recovery-ip:${clientAddress(req)}`, windowMs: 60 * 60 * 1000, maximum: 20 },
  ], "Muitas solicitações. Aguarde uma hora antes de tentar novamente.");

  const account = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!account) return { message: "Se a conta existir, as instruções de recuperação serão enviadas." };

  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = sha256(rawToken);
  await prisma.passwordResetToken.deleteMany({
    where: { userId: account.id, usedAt: null },
  });
  await prisma.passwordResetToken.create({
    data: {
      tokenHash,
      userId: account.id,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: userName, pass: password },
  });
  const resetUrl = new URL("/", appUrl);
  resetUrl.searchParams.set("mode", "reset");
  resetUrl.searchParams.set("token", rawToken);
  try {
    await transporter.sendMail({
      from,
      to: email,
      subject: "Redefinição de senha · SETEC Study",
      text: `Use este link em até 30 minutos para redefinir sua senha: ${resetUrl.toString()}`,
    });
  } catch (error) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
    throw error;
  }
  return { message: "Se a conta existir, as instruções de recuperação serão enviadas." };
}

async function resetPassword(value: unknown, res: ServerResponse) {
  const input = parse(passwordResetSchema, value);
  if (Buffer.byteLength(input.password, "utf8") > 72) {
    throw new ApiError(400, "A senha deve ter no máximo 72 bytes.");
  }
  const tokenHash = sha256(input.token);
  const reset = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!reset || reset.usedAt || reset.expiresAt <= new Date()) {
    throw new ApiError(400, "O link de redefinição é inválido ou expirou. Solicite outro.");
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  await prisma.$transaction(async (transaction) => {
    const claimed = await transaction.passwordResetToken.updateMany({
      where: { tokenHash, userId: reset.userId, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new ApiError(400, "O link de redefinição é inválido ou expirou. Solicite outro.");
    await transaction.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await transaction.authSession.deleteMany({ where: { userId: reset.userId } });
    await transaction.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
  });
  clearSessionCookie(res);
  return { message: "Senha redefinida. Entre novamente com a nova senha." };
}

function profileInputToData(input: z.infer<typeof profileSchema>) {
  return {
    displayName: input.display_name,
    studyStartDate: dateValue(input.study_start_date),
    studyEndDate: dateValue(input.study_end_date),
    examDate: dateValue(input.exam_date),
    dailyGoalMinutes: input.daily_goal_minutes,
    weeklyGoalMinutes: input.weekly_goal_minutes,
    studyDays: input.study_days,
    theme: input.theme,
    notificationsEnabled: input.notifications_enabled,
  };
}

async function exportBackup(userId: string) {
  const [profile, progress, activities, sessions, questions] = await Promise.all([
    prisma.profile.findUnique({ where: { userId } }),
    prisma.topicProgress.findMany({ where: { userId }, orderBy: { topicKey: "asc" }, take: 501 }),
    prisma.studyActivity.findMany({ where: { userId }, orderBy: [{ plannedDate: "asc" }, { sortOrder: "asc" }], take: 5001 }),
    prisma.studySession.findMany({ where: { userId, state: "completed" }, orderBy: { startedAt: "asc" }, take: 10001 }),
    prisma.questionResult.findMany({ where: { userId }, orderBy: { studiedOn: "asc" }, take: 10001 }),
  ]);
  if (!profile) throw new Error("Authenticated user has no profile.");
  if (progress.length > 500 || activities.length > 5000 || sessions.length > 10000 || questions.length > 10000) {
    throw new ApiError(413, "O backup excede os limites de registros suportados.");
  }
  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    profile: {
      display_name: profile.displayName,
      study_start_date: dateString(profile.studyStartDate),
      study_end_date: dateString(profile.studyEndDate),
      exam_date: dateString(profile.examDate),
      daily_goal_minutes: profile.dailyGoalMinutes,
      weekly_goal_minutes: profile.weeklyGoalMinutes,
      study_days: serializeProfile(profile).study_days,
      theme: profile.theme,
      notifications_enabled: profile.notificationsEnabled,
    },
    topic_progress: progress.map(serializeProgress),
    activities: activities.map(serializeActivity),
    sessions: sessions.map((session) => {
      if (!session.endedAt) throw new Error("A completed study session is missing its end time.");
      return {
        id: session.id,
        topic_key: session.topicKey,
        started_at: session.startedAt.toISOString(),
        ended_at: session.endedAt.toISOString(),
        elapsed_seconds: session.elapsedSeconds,
        state: "completed" as const,
      };
    }),
    question_results: questions.map(serializeQuestion),
  };
}

async function importBackup(userId: string, value: unknown) {
  const backup = parse(backupSchema, value);
  const topicKeys = new Set([
    ...backup.topic_progress.map((item) => item.topic_key),
    ...backup.activities.map((item) => item.topic_key),
    ...backup.sessions.map((item) => item.topic_key),
    ...backup.question_results.map((item) => item.topic_key),
  ]);
  const knownTopics = await prisma.topic.count({ where: { key: { in: [...topicKeys] } } });
  if (knownTopics !== topicKeys.size) throw new ApiError(400, "O backup contém conteúdos que não pertencem ao edital desta versão.");

  await prisma.$transaction(async (transaction) => {
    await transaction.profile.update({ where: { userId }, data: profileInputToData(backup.profile) });

    for (const item of backup.topic_progress) {
      await transaction.topicProgress.upsert({
        where: { userId_topicKey: { userId, topicKey: item.topic_key } },
        create: {
          userId,
          topicKey: item.topic_key,
          status: item.status,
          notes: item.notes,
          difficulty: item.difficulty,
          lastReviewAt: item.last_review_at ? dateValue(item.last_review_at) : null,
          completedAt: item.completed_at ? new Date(item.completed_at) : null,
        },
        update: {
          status: item.status,
          notes: item.notes,
          difficulty: item.difficulty,
          lastReviewAt: item.last_review_at ? dateValue(item.last_review_at) : null,
          completedAt: item.completed_at ? new Date(item.completed_at) : null,
        },
      });
    }

    for (const item of backup.activities) {
      const current = await transaction.studyActivity.findUnique({ where: { id: item.id }, select: { userId: true } });
      if (current && current.userId !== userId) throw new ApiError(400, "O backup contém identificadores de atividades de outra conta.");
      const data = {
        topicKey: item.topic_key,
        plannedDate: dateValue(item.planned_date),
        plannedMinutes: item.planned_minutes,
        status: item.status,
        sortOrder: item.sort_order,
        note: item.note,
        completedAt: item.completed_at ? new Date(item.completed_at) : null,
      };
      if (current) await transaction.studyActivity.update({ where: { id: item.id }, data });
      else await transaction.studyActivity.create({ data: { id: item.id, userId, ...data } });
    }

    for (const item of backup.sessions) {
      const current = await transaction.studySession.findUnique({ where: { id: item.id }, select: { userId: true } });
      if (current && current.userId !== userId) throw new ApiError(400, "O backup contém identificadores de sessões de outra conta.");
      const data = {
        topicKey: item.topic_key,
        startedAt: new Date(item.started_at),
        resumedAt: null,
        endedAt: new Date(item.ended_at),
        elapsedSeconds: item.elapsed_seconds,
        state: "completed" as const,
        openUserId: null,
      };
      if (current) await transaction.studySession.update({ where: { id: item.id }, data });
      else await transaction.studySession.create({ data: { id: item.id, userId, ...data } });
    }

    for (const item of backup.question_results) {
      const current = await transaction.questionResult.findUnique({ where: { id: item.id }, select: { userId: true } });
      if (current && current.userId !== userId) throw new ApiError(400, "O backup contém identificadores de resultados de outra conta.");
      const data = {
        studiedOn: dateValue(item.studied_on),
        topicKey: item.topic_key,
        source: item.source,
        questionCount: item.question_count,
        correctCount: item.correct_count,
        incorrectCount: item.incorrect_count,
        notes: item.notes,
      };
      if (current) await transaction.questionResult.update({ where: { id: item.id }, data });
      else await transaction.questionResult.create({ data: { id: item.id, userId, ...data } });
    }
  });

  return { message: "Backup validado e importado com sucesso." };
}

async function route(req: ApiRequest, res: ServerResponse, url: URL, body: unknown) {
  const method = req.method ?? "GET";
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/api/health" && method === "GET") {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 200, body: { status: "ok", database: "connected" } };
  }

  if (path === "/api/auth/register" && method === "POST") {
    return { status: 201, body: await createUser(body, res) };
  }
  if (path === "/api/auth/login" && method === "POST") {
    return { status: 200, body: await signIn(body, req, res) };
  }
  if (path === "/api/auth/logout" && method === "POST") {
    const auth = await authenticate(req, res);
    if (auth) await prisma.authSession.deleteMany({ where: { tokenHash: sha256(auth.sessionToken) } });
    clearSessionCookie(res);
    return { status: 200, body: { message: "Sessão encerrada." } };
  }
  if (path === "/api/auth/me" && method === "GET") {
    const auth = await authenticate(req, res);
    return { status: 200, body: { user: auth ? serializeUser(auth.user) : null } };
  }
  if (path === "/api/auth/forgot-password" && method === "POST") {
    return { status: 200, body: await sendPasswordRecovery(body, req) };
  }
  if (path === "/api/auth/reset-password" && method === "POST") {
    return { status: 200, body: await resetPassword(body, res) };
  }

  const { user } = await requireAuth(req, res);
  if (path === "/api/profile" && method === "GET") {
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    if (!profile) throw new ApiError(404, "Perfil não encontrado.");
    return { status: 200, body: serializeProfile(profile) };
  }
  if (path === "/api/profile" && method === "PATCH") {
    const input = parse(profileSchema, body);
    const profile = await prisma.profile.update({ where: { userId: user.id }, data: profileInputToData(input) });
    return { status: 200, body: serializeProfile(profile) };
  }
  if (path === "/api/account" && method === "DELETE") {
    await prisma.user.delete({ where: { id: user.id } });
    clearSessionCookie(res);
    return { status: 200, body: { message: "Conta e dados associados excluídos." } };
  }
  if (path === "/api/topics" && method === "GET") {
    const rows = await prisma.topic.findMany({ orderBy: { sortOrder: "asc" } });
    return {
      status: 200,
      body: rows.map((topic) => ({
        key: topic.key,
        subject: topic.subject,
        category: topic.category,
        name: topic.name,
        description: topic.description,
      })),
    };
  }
  if (path === "/api/activities" && method === "GET") {
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (from && !dateSchema.safeParse(from).success) throw new ApiError(400, "A data inicial é inválida.");
    if (to && !dateSchema.safeParse(to).success) throw new ApiError(400, "A data final é inválida.");
    const activities = await prisma.studyActivity.findMany({
      where: {
        userId: user.id,
        ...(from ? { plannedDate: { gte: dateValue(from) } } : {}),
        ...(to ? { plannedDate: { lte: dateValue(to) } } : {}),
      },
      orderBy: [{ plannedDate: "asc" }, { sortOrder: "asc" }],
      take: 5000,
    });
    return { status: 200, body: activities.map(serializeActivity) };
  }
  if (path === "/api/activities" && method === "POST") {
    const input = parse(activityCreateSchema, body);
    await assertTopic(input.topic_key);
    const activity = await prisma.studyActivity.create({
      data: {
        userId: user.id,
        topicKey: input.topic_key,
        plannedDate: dateValue(input.planned_date),
        plannedMinutes: input.planned_minutes,
        status: input.status,
        sortOrder: input.sort_order,
        note: input.note,
        completedAt: input.completed_at ? new Date(input.completed_at) : null,
      },
    });
    return { status: 201, body: serializeActivity(activity) };
  }
  if (path === "/api/activities/bulk" && method === "POST") {
    const inputs = parse(z.array(activityCreateSchema).min(1).max(1000), body);
    const uniqueTopicKeys = [...new Set(inputs.map((item) => item.topic_key))];
    const topics = await prisma.topic.count({ where: { key: { in: uniqueTopicKeys } } });
    if (topics !== uniqueTopicKeys.length) throw new ApiError(400, "O plano contém conteúdos fora do edital.");
    const result = await prisma.studyActivity.createMany({
      data: inputs.map((input) => ({
        userId: user.id,
        topicKey: input.topic_key,
        plannedDate: dateValue(input.planned_date),
        plannedMinutes: input.planned_minutes,
        status: input.status,
        sortOrder: input.sort_order,
        note: input.note,
        completedAt: input.completed_at ? new Date(input.completed_at) : null,
      })),
    });
    return { status: 201, body: { created: result.count } };
  }
  if (path === "/api/activities/reorder" && method === "PUT") {
    const { items } = parse(reorderSchema, body);
    await prisma.$transaction(async (transaction) => {
      for (const item of items) {
        const result = await transaction.studyActivity.updateMany({
          where: { id: item.id, userId: user.id },
          data: { sortOrder: item.sort_order },
        });
        if (result.count !== 1) throw new ApiError(404, "Uma das atividades não foi encontrada.");
      }
    });
    return { status: 200, body: { message: "Ordem atualizada." } };
  }
  const activityMatch = path.match(/^\/api\/activities\/([0-9a-f-]{36})$/i);
  if (activityMatch && method === "PATCH") {
    const input = parse(activityPatchSchema, body);
    if (input.topic_key) await assertTopic(input.topic_key);
    const data = {
      ...(input.topic_key !== undefined ? { topicKey: input.topic_key } : {}),
      ...(input.planned_date !== undefined ? { plannedDate: dateValue(input.planned_date) } : {}),
      ...(input.planned_minutes !== undefined ? { plannedMinutes: input.planned_minutes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sort_order !== undefined ? { sortOrder: input.sort_order } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      ...(input.completed_at !== undefined ? { completedAt: input.completed_at ? new Date(input.completed_at) : null } : {}),
    };
    const result = await prisma.studyActivity.updateMany({ where: { id: activityMatch[1], userId: user.id }, data });
    if (result.count !== 1) throw new ApiError(404, "Atividade não encontrada.");
    return { status: 200, body: { message: "Atividade atualizada." } };
  }
  if (activityMatch && method === "DELETE") {
    const result = await prisma.studyActivity.deleteMany({ where: { id: activityMatch[1], userId: user.id } });
    if (result.count !== 1) throw new ApiError(404, "Atividade não encontrada.");
    return { status: 200, body: { message: "Atividade excluída." } };
  }
  if (path === "/api/progress" && method === "GET") {
    const rows = await prisma.topicProgress.findMany({ where: { userId: user.id }, take: 500 });
    return { status: 200, body: rows.map(serializeProgress) };
  }
  if (path === "/api/progress" && method === "PUT") {
    const input = parse(progressSchema, body);
    await assertTopic(input.topic_key);
    const data = {
      status: input.status,
      notes: input.notes,
      difficulty: input.difficulty,
      lastReviewAt: input.last_review_at ? dateValue(input.last_review_at) : null,
      completedAt: input.completed_at ? new Date(input.completed_at) : null,
    };
    const row = await prisma.topicProgress.upsert({
      where: { userId_topicKey: { userId: user.id, topicKey: input.topic_key } },
      create: { userId: user.id, topicKey: input.topic_key, ...data },
      update: data,
    });
    return { status: 200, body: serializeProgress(row) };
  }
  if (path === "/api/sessions" && method === "GET") {
    const state = url.searchParams.get("state") ?? "completed";
    if (!["completed", "open"].includes(state)) throw new ApiError(400, "O filtro de sessões é inválido.");
    const rows = await prisma.studySession.findMany({
      where: { userId: user.id, state: state === "open" ? { in: ["running", "paused"] } : "completed" },
      orderBy: { startedAt: "desc" },
      take: 10000,
    });
    return { status: 200, body: rows.map(serializeSession) };
  }
  if (path === "/api/sessions" && method === "POST") {
    const input = parse(z.object({ topic_key: z.string().min(1).max(180) }).strict(), body);
    await assertTopic(input.topic_key);
    const startedAt = new Date();
    const session = await prisma.studySession.create({
      data: {
        userId: user.id,
        openUserId: user.id,
        topicKey: input.topic_key,
        startedAt,
        resumedAt: startedAt,
        state: "running",
      },
    });
    return { status: 201, body: serializeSession(session) };
  }
  const sessionMatch = path.match(/^\/api\/sessions\/([0-9a-f-]{36})$/i);
  if (sessionMatch && method === "PATCH") {
    const { action } = parse(z.object({ action: z.enum(["pause", "resume", "finish"]) }).strict(), body);
    const current = await prisma.studySession.findFirst({ where: { id: sessionMatch[1], userId: user.id } });
    if (!current) throw new ApiError(404, "Sessão não encontrada.");
    const now = new Date();
    if (action === "pause" && current.state === "running" && current.resumedAt) {
      const elapsedSeconds = current.elapsedSeconds + Math.max(0, Math.floor((now.getTime() - current.resumedAt.getTime()) / 1000));
      const result = await prisma.studySession.updateMany({
        where: { id: current.id, userId: user.id, state: "running" },
        data: { elapsedSeconds, resumedAt: null, state: "paused" },
      });
      if (result.count !== 1) throw new ApiError(409, "A sessão foi alterada em outra solicitação.");
    } else if (action === "resume" && current.state === "paused") {
      const result = await prisma.studySession.updateMany({
        where: { id: current.id, userId: user.id, state: "paused" },
        data: { resumedAt: now, state: "running" },
      });
      if (result.count !== 1) throw new ApiError(409, "A sessão foi alterada em outra solicitação.");
    } else if (action === "finish" && current.state !== "completed") {
      const addedSeconds = current.state === "running" && current.resumedAt
        ? Math.max(0, Math.floor((now.getTime() - current.resumedAt.getTime()) / 1000))
        : 0;
      const result = await prisma.studySession.updateMany({
        where: { id: current.id, userId: user.id, state: current.state },
        data: {
          elapsedSeconds: current.elapsedSeconds + addedSeconds,
          resumedAt: null,
          endedAt: now,
          openUserId: null,
          state: "completed",
        },
      });
      if (result.count !== 1) throw new ApiError(409, "A sessão foi alterada em outra solicitação.");
    } else {
      throw new ApiError(409, "A ação não é válida para o estado atual da sessão.");
    }
    const updated = await prisma.studySession.findUnique({ where: { id: current.id } });
    if (!updated) throw new Error("Study session disappeared after update.");
    return { status: 200, body: serializeSession(updated) };
  }
  if (sessionMatch && method === "DELETE") {
    const result = await prisma.studySession.deleteMany({
      where: { id: sessionMatch[1], userId: user.id, state: "paused" },
    });
    if (result.count !== 1) throw new ApiError(404, "Sessão pausada não encontrada.");
    return { status: 200, body: { message: "Sessão descartada." } };
  }
  if (path === "/api/questions" && method === "GET") {
    const rows = await prisma.questionResult.findMany({
      where: { userId: user.id },
      orderBy: [{ studiedOn: "desc" }, { createdAt: "desc" }],
      take: 10000,
    });
    return { status: 200, body: rows.map(serializeQuestion) };
  }
  if (path === "/api/questions" && method === "POST") {
    const input = parse(questionSchema, body);
    await assertTopic(input.topic_key);
    const row = await prisma.questionResult.create({
      data: {
        userId: user.id,
        studiedOn: dateValue(input.studied_on),
        topicKey: input.topic_key,
        source: input.source,
        questionCount: input.question_count,
        correctCount: input.correct_count,
        incorrectCount: input.incorrect_count,
        notes: input.notes,
      },
    });
    return { status: 201, body: serializeQuestion(row) };
  }
  const questionMatch = path.match(/^\/api\/questions\/([0-9a-f-]{36})$/i);
  if (questionMatch && method === "DELETE") {
    const result = await prisma.questionResult.deleteMany({ where: { id: questionMatch[1], userId: user.id } });
    if (result.count !== 1) throw new ApiError(404, "Resultado não encontrado.");
    return { status: 200, body: { message: "Resultado excluído." } };
  }
  if (path === "/api/backup" && method === "GET") {
    return { status: 200, body: await exportBackup(user.id) };
  }
  if (path === "/api/backup/import" && method === "POST") {
    return { status: 200, body: await importBackup(user.id, body) };
  }

  throw new ApiError(404, "Rota não encontrada.");
}

export async function handleApiRequest(req: ApiRequest, res: ServerResponse) {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  try {
    if (!url.pathname.startsWith("/api/")) throw new ApiError(404, "Rota não encontrada.");
    if (["POST", "PUT", "PATCH"].includes(req.method ?? "")) {
      const contentType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      if (contentType !== "application/json") {
        throw new ApiError(415, "Envie os dados com Content-Type application/json.");
      }
    }
    const body = ["POST", "PUT", "PATCH"].includes(req.method ?? "") ? await readBody(req) : {};
    const result = await route(req, res, url, body);
    respond(res, result.status, result.body);
  } catch (error) {
    if (error instanceof ApiError) {
      respond(res, error.status, { error: error.message });
      return;
    }
    if (isPrismaCode(error, "P2002")) {
      respond(res, 409, { error: "O e-mail já está cadastrado ou a sessão já está aberta." });
      return;
    }
    if (isPrismaCode(error, "P2003")) {
      respond(res, 400, { error: "Um dos conteúdos selecionados não existe no edital." });
      return;
    }
    console.error("API request failed", {
      method: req.method,
      path: url.pathname,
      error: error instanceof Error ? error.message : "Unknown server error",
    });
    respond(res, 500, { error: "Não foi possível concluir a solicitação. Tente novamente." });
  }
}
