import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Bell, Check, Download, Moon, Sun, Upload, UserRound } from "lucide-react";
import { z } from "zod";
import { useAuth } from "../auth/AuthContext";
import { EmptyState, ErrorState, LoadingLine, PageIntro } from "../components/Primitives";
import { topics } from "../data/syllabus";
import type { Profile } from "../lib/types";
import { api } from "../lib/api";

const days = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

const backupProfileSchema = z.object({
  display_name: z.string().min(1).max(100),
  study_start_date: z.string().date(),
  study_end_date: z.string().date(),
  exam_date: z.string().date(),
  daily_goal_minutes: z.number().int().min(3).max(1440),
  weekly_goal_minutes: z.number().int().min(1).max(10080),
  study_days: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((values) => new Set(values).size === values.length),
  theme: z.enum(["light", "dark"]),
  notifications_enabled: z.boolean(),
}).strict();

const backupSchema = z.object({
  schema_version: z.literal(1),
  exported_at: z.string().datetime(),
  profile: backupProfileSchema,
  topic_progress: z.array(z.object({
    topic_key: z.string(),
    status: z.enum(["not_started", "in_progress", "completed", "review"]),
    notes: z.string().max(10000),
    difficulty: z.number().int().min(1).max(5).nullable(),
    last_review_at: z.string().date().nullable(),
    completed_at: z.string().datetime().nullable(),
  }).strict()).max(500),
  activities: z.array(z.object({
    id: z.string().uuid(),
    topic_key: z.string(),
    planned_date: z.string().date(),
    planned_minutes: z.number().int().min(1).max(1440),
    status: z.enum(["pending", "completed"]),
    sort_order: z.number().int(),
    note: z.string().max(2000),
    completed_at: z.string().datetime().nullable(),
  }).strict()).max(5000),
  sessions: z.array(z.object({
    id: z.string().uuid(),
    topic_key: z.string(),
    started_at: z.string().datetime(),
    ended_at: z.string().datetime(),
    elapsed_seconds: z.number().int().nonnegative(),
    state: z.literal("completed"),
  }).strict()).max(10000),
  question_results: z.array(z.object({
    id: z.string().uuid(),
    studied_on: z.string().date(),
    topic_key: z.string(),
    source: z.string().max(500),
    question_count: z.number().int().positive(),
    correct_count: z.number().int().nonnegative(),
    incorrect_count: z.number().int().nonnegative(),
    notes: z.string().max(5000),
  }).strict()).max(10000),
}).strict();

export function SettingsPage() {
  const { user, sendPasswordReset, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [form, setForm] = useState({
    display_name: "",
    study_start_date: "",
    study_end_date: "",
    exam_date: "",
    daily_goal_minutes: 180,
    weekly_goal_minutes: 900,
    study_days: [0, 1, 2, 3, 4],
    theme: "light" as "light" | "dark",
    notifications_enabled: true,
  });

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const saved = await api.profile.get();
      setProfile(saved);
      setForm({
        display_name: saved.display_name,
        study_start_date: saved.study_start_date,
        study_end_date: saved.study_end_date,
        exam_date: saved.exam_date,
        daily_goal_minutes: saved.daily_goal_minutes,
        weekly_goal_minutes: saved.weekly_goal_minutes,
        study_days: saved.study_days,
        theme: saved.theme,
        notifications_enabled: saved.notifications_enabled,
      });
      document.documentElement.dataset.theme = saved.theme;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar suas configurações.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    setError("");
    setNotice("");
    if (form.study_days.length === 0) {
      setError("Selecione ao menos um dia de estudo.");
      return;
    }
    if (form.study_start_date > form.study_end_date || form.study_end_date > form.exam_date) {
      setError("Confira a ordem das datas: início, fim do planejamento e prova.");
      return;
    }
    setSaving(true);
    try {
      await api.profile.update({
        display_name: form.display_name.trim(),
        study_start_date: form.study_start_date,
        study_end_date: form.study_end_date,
        exam_date: form.exam_date,
        daily_goal_minutes: form.daily_goal_minutes,
        weekly_goal_minutes: form.weekly_goal_minutes,
        study_days: form.study_days,
        theme: form.theme,
        notifications_enabled: form.notifications_enabled,
      });
      document.documentElement.dataset.theme = form.theme;
      window.dispatchEvent(new Event("setec-profile-updated"));
      setNotice("Configurações salvas.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar as configurações.");
    } finally {
      setSaving(false);
    }
  }

  async function exportBackup() {
    if (!user || !profile) return;
    setError("");
    let backup: Awaited<ReturnType<typeof api.backup.export>>;
    try {
      backup = await api.backup.export();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível exportar o backup.");
      return;
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `setec-study-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Backup exportado. Sessões ainda em andamento não são incluídas.");
  }

  async function importBackup(file: File | undefined) {
    if (!file) return;
    setError("");
    setNotice("");
    if (file.size > 4 * 1024 * 1024) {
      setError("O arquivo excede o limite de 4 MB.");
      return;
    }
    setImportBusy(true);
    try {
      const parsedJson: unknown = JSON.parse(await file.text());
      const parsed = backupSchema.safeParse(parsedJson);
      if (!parsed.success) throw new Error(`Backup inválido: ${parsed.error.issues[0]?.message ?? "formato incompatível"}.`);
      const knownTopics = new Set(topics.map((topic) => topic.key));
      const allKeys = [
        ...parsed.data.topic_progress.map((item) => item.topic_key),
        ...parsed.data.activities.map((item) => item.topic_key),
        ...parsed.data.sessions.map((item) => item.topic_key),
        ...parsed.data.question_results.map((item) => item.topic_key),
      ];
      if (allKeys.some((key) => !knownTopics.has(key))) {
        throw new Error("O backup contém conteúdos que não pertencem ao edital desta versão.");
      }
      if (!window.confirm("Importar este backup? Os registros serão mesclados com seus dados atuais; registros com o mesmo identificador serão atualizados.")) return;
      await api.backup.import(parsed.data);
      window.dispatchEvent(new Event("setec-profile-updated"));
      setNotice("Backup validado e importado com sucesso.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível importar o backup.");
    } finally {
      setImportBusy(false);
    }
  }

  async function deleteAccount() {
    if (!user) return;
    const confirmed = window.confirm("Excluir sua conta e todos os dados associados? Esta ação é permanente.");
    if (!confirmed) return;
    const phrase = window.prompt('Para confirmar, digite "EXCLUIR".');
    if (phrase !== "EXCLUIR") return;
    setError("");
    try {
      await api.account.delete();
      await signOut();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível excluir a conta.");
    }
  }

  async function requestPasswordReset() {
    if (!user?.email) return;
    try {
      await sendPasswordReset(user.email);
      setNotice("Se o e-mail estiver habilitado, você receberá as instruções de recuperação.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível enviar o e-mail.");
    }
  }

  if (loading) return <LoadingLine />;
  if (error && !profile) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!profile) return <EmptyState title="Configurações indisponíveis" text="Não foi possível carregar seu perfil." />;

  return (
    <div className="page-stack">
      <PageIntro eyebrow="PREFERÊNCIAS" title="Configurações" description="Personalize seu planejamento e gerencie seus dados." />
      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="inline-notice" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")}>Fechar</button></div>}
      <form className="settings-form" onSubmit={(event) => void saveSettings(event)}>
        <section className="surface-card settings-section"><div className="settings-section-head"><span className="settings-icon"><UserRound size={18} /></span><div><h3>Perfil e planejamento</h3><p>Defina seus dados e metas de estudo.</p></div></div>
          <div className="form-grid-two"><label className="field-label">Nome de exibição<input required maxLength={100} value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} /></label><label className="field-label">E-mail da conta<input value={user?.email ?? ""} readOnly /></label></div>
          <div className="form-grid-three"><label className="field-label">Início dos estudos<input type="date" required value={form.study_start_date} onChange={(event) => setForm({ ...form, study_start_date: event.target.value })} /></label><label className="field-label">Fim do planejamento<input type="date" required value={form.study_end_date} onChange={(event) => setForm({ ...form, study_end_date: event.target.value })} /></label><label className="field-label">Data da prova<input type="date" required value={form.exam_date} onChange={(event) => setForm({ ...form, exam_date: event.target.value })} /></label></div>
          <div className="form-grid-two"><label className="field-label">Meta diária (minutos)<input type="number" min={3} max={1440} required value={form.daily_goal_minutes} onChange={(event) => setForm({ ...form, daily_goal_minutes: Number(event.target.value) })} /></label><label className="field-label">Meta semanal (minutos)<input type="number" min={1} max={10080} required value={form.weekly_goal_minutes} onChange={(event) => setForm({ ...form, weekly_goal_minutes: Number(event.target.value) })} /></label></div>
          <fieldset className="day-picker"><legend>Dias de estudo</legend><div>{days.map((day) => <label key={day.value} className={form.study_days.includes(day.value) ? "day-chip active" : "day-chip"}><input type="checkbox" checked={form.study_days.includes(day.value)} onChange={(event) => setForm({ ...form, study_days: event.target.checked ? [...form.study_days, day.value].sort() : form.study_days.filter((value) => value !== day.value) })} />{day.label}</label>)}</div><small>Padrão inicial: domingo a quinta-feira.</small></fieldset>
        </section>
        <section className="surface-card settings-section"><div className="settings-section-head"><span className="settings-icon"><Sun size={18} /></span><div><h3>Aparência e notificações</h3><p>Escolha como prefere acompanhar sua rotina.</p></div></div>
          <div className="preference-row"><div className="preference-label"><span>{form.theme === "light" ? <Sun size={17} /> : <Moon size={17} />}</span><div><b>Tema</b><small>Escolha a aparência da plataforma.</small></div></div><div className="view-switch"><button type="button" className={form.theme === "light" ? "selected" : ""} onClick={() => setForm({ ...form, theme: "light" })}>Claro</button><button type="button" className={form.theme === "dark" ? "selected" : ""} onClick={() => setForm({ ...form, theme: "dark" })}>Escuro</button></div></div>
          <label className="preference-row preference-toggle"><span className="preference-label"><span><Bell size={17} /></span><span><b>Notificações visuais</b><small>Permite avisos dentro da plataforma.</small></span></span><input type="checkbox" checked={form.notifications_enabled} onChange={(event) => setForm({ ...form, notifications_enabled: event.target.checked })} /></label>
        </section>
        <section className="surface-card settings-section"><div className="settings-section-head"><span className="settings-icon"><Download size={18} /></span><div><h3>Backup dos seus dados</h3><p>Exporte ou importe seus dados em formato JSON.</p></div></div>
          <div className="backup-actions"><button type="button" className="button button-secondary" onClick={() => void exportBackup()}><Download size={17} /> Exportar backup</button><label className={`button button-secondary ${importBusy ? "disabled-button" : ""}`}><Upload size={17} />{importBusy ? "Validando arquivo…" : "Importar backup"}<input type="file" accept="application/json,.json" disabled={importBusy} onChange={(event) => { void importBackup(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div>
          <p className="settings-hint">O backup inclui perfil, progresso, cronograma, resultados e sessões finalizadas. A importação valida o arquivo e é aplicada em uma transação no banco.</p>
        </section>
        <div className="settings-save-row"><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Salvando…" : "Salvar configurações"}</button></div>
      </form>
      <section className="surface-card settings-section security-settings"><div className="settings-section-head"><span className="settings-icon"><Bell size={18} /></span><div><h3>Conta e segurança</h3><p>Gerencie acesso e ações permanentes.</p></div></div><div className="account-actions"><button className="button button-secondary" onClick={() => void requestPasswordReset()}>Enviar link para redefinir senha</button><button className="button button-danger" onClick={() => void deleteAccount()}><AlertTriangle size={16} /> Excluir minha conta</button></div><p className="settings-hint">A exclusão remove seus dados associados e requer confirmação. Para redefinição de senha, configure as variáveis SMTP apenas no servidor.</p></section>
    </div>
  );
}
