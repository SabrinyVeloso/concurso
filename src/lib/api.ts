import type { ActivityRow, Profile, ProgressRow, QuestionRow, SessionRow } from "./types";

export type AuthUser = {
  id: string;
  email: string;
  display_name: string;
};

type ActivityInput = Omit<ActivityRow, "id" | "completed_at" | "status" | "sort_order"> & {
  status?: ActivityRow["status"];
  sort_order?: number;
  completed_at?: string | null;
};
type QuestionInput = Omit<QuestionRow, "id" | "incorrect_count"> & { incorrect_count: number };
type BackupSession = Pick<SessionRow, "id" | "topic_key" | "started_at" | "ended_at" | "elapsed_seconds" | "state">;
type BackupData = {
  schema_version: 1;
  exported_at: string;
  profile: Omit<Profile, "user_id">;
  topic_progress: ProgressRow[];
  activities: ActivityRow[];
  sessions: BackupSession[];
  question_results: QuestionRow[];
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("A API retornou uma resposta inválida.", response.status);
  }
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
      ? payload.error
      : "Não foi possível concluir a solicitação.";
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

function jsonBody(value: unknown) {
  return JSON.stringify(value);
}

export const api = {
  auth: {
    me: () => request<{ user: AuthUser | null }>("/api/auth/me"),
    login: (email: string, password: string) => request<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: jsonBody({ email, password }),
    }),
    register: (name: string, email: string, password: string) => request<{ user: AuthUser }>("/api/auth/register", {
      method: "POST",
      body: jsonBody({ name, email, password }),
    }),
    logout: () => request<{ message: string }>("/api/auth/logout", { method: "POST", body: "{}" }),
    forgotPassword: (email: string) => request<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: jsonBody({ email }),
    }),
    resetPassword: (token: string, password: string) => request<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: jsonBody({ token, password }),
    }),
  },
  profile: {
    get: () => request<Profile>("/api/profile"),
    update: (profile: Omit<Profile, "user_id">) => request<Profile>("/api/profile", {
      method: "PATCH",
      body: jsonBody(profile),
    }),
  },
  activities: {
    list: (options: { from?: string; to?: string } = {}) => {
      const query = new URLSearchParams();
      if (options.from) query.set("from", options.from);
      if (options.to) query.set("to", options.to);
      const suffix = query.toString();
      return request<ActivityRow[]>(`/api/activities${suffix ? `?${suffix}` : ""}`);
    },
    create: (activity: Omit<ActivityInput, "sort_order"> & { sort_order?: number }) =>
      request<ActivityRow>("/api/activities", { method: "POST", body: jsonBody(activity) }),
    createMany: (activities: ActivityInput[]) =>
      request<{ created: number }>("/api/activities/bulk", { method: "POST", body: jsonBody(activities) }),
    update: (id: string, patch: Partial<ActivityInput>) =>
      request<{ message: string }>(`/api/activities/${encodeURIComponent(id)}`, { method: "PATCH", body: jsonBody(patch) }),
    delete: (id: string) =>
      request<{ message: string }>(`/api/activities/${encodeURIComponent(id)}`, { method: "DELETE" }),
    reorder: (items: Array<{ id: string; sort_order: number }>) =>
      request<{ message: string }>("/api/activities/reorder", { method: "PUT", body: jsonBody({ items }) }),
  },
  progress: {
    list: () => request<ProgressRow[]>("/api/progress"),
    save: (progress: ProgressRow) => request<ProgressRow>("/api/progress", { method: "PUT", body: jsonBody(progress) }),
  },
  sessions: {
    list: (state: "completed" | "open" = "completed") =>
      request<SessionRow[]>(`/api/sessions?state=${state}`),
    start: (topic_key: string) => request<SessionRow>("/api/sessions", { method: "POST", body: jsonBody({ topic_key }) }),
    act: (id: string, action: "pause" | "resume" | "finish") =>
      request<SessionRow>(`/api/sessions/${encodeURIComponent(id)}`, { method: "PATCH", body: jsonBody({ action }) }),
    discard: (id: string) =>
      request<{ message: string }>(`/api/sessions/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },
  questions: {
    list: () => request<QuestionRow[]>("/api/questions"),
    create: (question: QuestionInput) => request<QuestionRow>("/api/questions", { method: "POST", body: jsonBody(question) }),
    delete: (id: string) =>
      request<{ message: string }>(`/api/questions/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },
  backup: {
    export: () => request<BackupData>("/api/backup"),
    import: (backup: BackupData) => request<{ message: string }>("/api/backup/import", {
      method: "POST",
      body: jsonBody(backup),
    }),
  },
  account: {
    delete: () => request<{ message: string }>("/api/account", { method: "DELETE" }),
  },
};
