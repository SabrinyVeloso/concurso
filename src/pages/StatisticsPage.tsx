import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Activity, BarChart3, CheckCheck, Clock3, Plus, Target, Trash2 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../auth/AuthContext";
import { EmptyState, ErrorState, LoadingLine, MetricCard, PageIntro } from "../components/Primitives";
import { subjects, topics, type SubjectName } from "../data/syllabus";
import { dateOnly, formatDate, formatDuration, percent } from "../lib/format";
import type { Profile, ProgressRow, QuestionRow, SessionRow } from "../lib/types";
import { api } from "../lib/api";

const questionSchema = z.object({
  studied_on: z.string().date(),
  topic_key: z.string().min(1),
  source: z.string().max(500),
  question_count: z.coerce.number().int().positive().max(100000),
  correct_count: z.coerce.number().int().min(0).max(100000),
  notes: z.string().max(5000),
}).refine((value) => value.correct_count <= value.question_count, {
  path: ["correct_count"],
  message: "Acertos não podem ser maiores que o total de questões.",
});

type StatsData = { profile: Profile; progress: ProgressRow[]; sessions: SessionRow[]; questions: QuestionRow[] };

export function StatisticsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [subject, setSubject] = useState<SubjectName>("Português");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studied_on: dateOnly(new Date()),
    topic_key: topics.find((topic) => topic.subject === "Português")?.key ?? "",
    source: "",
    question_count: "",
    correct_count: "",
    notes: "",
  });

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [profile, progress, sessions, questions] = await Promise.all([
        api.profile.get(),
        api.progress.list(),
        api.sessions.list("completed"),
        api.questions.list(),
      ]);
      setData({ profile, progress, sessions, questions });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar as estatísticas.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const computed = useMemo(() => {
    if (!data) return null;
    const totalSeconds = data.sessions.reduce((sum, item) => sum + item.elapsed_seconds, 0);
    const daysStudied = new Set(data.sessions.map((item) => item.started_at.slice(0, 10))).size;
    const now = new Date();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const weekStartKey = dateOnly(weekStart);
    const weeklySeconds = data.sessions.filter((item) => item.started_at.slice(0, 10) >= weekStartKey && item.started_at.slice(0, 10) <= dateOnly(now)).reduce((sum, item) => sum + item.elapsed_seconds, 0);
    const questionCount = data.questions.reduce((sum, item) => sum + item.question_count, 0);
    const correctCount = data.questions.reduce((sum, item) => sum + item.correct_count, 0);
    const completedTopics = data.progress.filter((item) => item.status === "completed").length;
    const bySubject = subjects.map((subjectName, index) => {
      const keys = new Set(topics.filter((topic) => topic.subject === subjectName).map((topic) => topic.key));
      const seconds = data.sessions.filter((session) => keys.has(session.topic_key)).reduce((sum, session) => sum + session.elapsed_seconds, 0);
      const total = data.questions.filter((result) => keys.has(result.topic_key)).reduce((sum, result) => sum + result.question_count, 0);
      const hits = data.questions.filter((result) => keys.has(result.topic_key)).reduce((sum, result) => sum + result.correct_count, 0);
      const totalTopics = topics.filter((topic) => topic.subject === subjectName).length;
      const done = data.progress.filter((progress) => keys.has(progress.topic_key) && progress.status === "completed").length;
      return { subject: subjectName, seconds, hours: Number((seconds / 3600).toFixed(1)), questionCount: total, accuracy: total ? Math.round((hits / total) * 100) : null, completed: done, topicCount: totalTopics, tone: index };
    });
    const resultByDate = new Map<string, { date: string; label: string; correct: number; total: number }>();
    data.questions.forEach((row) => {
      const label = formatDate(row.studied_on, { day: "2-digit", month: "short" });
      const entry = resultByDate.get(row.studied_on) ?? { date: row.studied_on, label, correct: 0, total: 0 };
      entry.correct += row.correct_count;
      entry.total += row.question_count;
      resultByDate.set(row.studied_on, entry);
    });
    const performance = Array.from(resultByDate.values()).sort((a, b) => a.date.localeCompare(b.date)).map((item) => ({ ...item, accuracy: item.total ? Math.round((item.correct / item.total) * 100) : 0 }));
    const weekMap = new Map<string, number>();
    data.sessions.forEach((session) => {
      const date = new Date(session.started_at);
      date.setDate(date.getDate() - date.getDay());
      const key = dateOnly(date);
      weekMap.set(key, (weekMap.get(key) ?? 0) + session.elapsed_seconds);
    });
    const weeklyHours = Array.from(weekMap.entries()).sort(([a], [b]) => a.localeCompare(b)).slice(-8).map(([week, seconds]) => ({
      week: formatDate(week, { day: "numeric", month: "short" }),
      hours: Number((seconds / 3600).toFixed(1)),
    }));
    return { totalSeconds, daysStudied, averageDaily: daysStudied ? totalSeconds / daysStudied : 0, weeklySeconds, questionCount, correctCount, completedTopics, bySubject, performance, weeklyHours };
  }, [data]);

  async function submitResult(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    setFormError("");
    setSuccess("");
    const parsed = questionSchema.safeParse({
      ...form,
      question_count: form.question_count,
      correct_count: form.correct_count,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Revise os dados informados.");
      return;
    }
    const topic = topics.find((item) => item.key === parsed.data.topic_key);
    if (!topic || topic.subject !== subject) {
      setFormError("Selecione um conteúdo válido para a matéria.");
      return;
    }
    setSaving(true);
    try {
      await api.questions.create({
        ...parsed.data,
        incorrect_count: parsed.data.question_count - parsed.data.correct_count,
      });
      setForm({ studied_on: dateOnly(new Date()), topic_key: topics.find((topicItem) => topicItem.subject === subject)?.key ?? "", source: "", question_count: "", correct_count: "", notes: "" });
      setSuccess("Resultado registrado.");
      await load();
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Não foi possível registrar o resultado.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteResult(row: QuestionRow) {
    if (!user || !window.confirm("Excluir este registro de questões?")) return;
    try {
      await api.questions.delete(row.id);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível excluir o resultado.");
    }
  }

  if (loading) return <LoadingLine />;
  if (error && !data) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!data || !computed) return <EmptyState title="Dados estatísticos indisponíveis" text="Não foi possível carregar seus registros." />;

  const statusCounts = [
    { name: "Concluídos", value: computed.completedTopics, color: "#7c3aed" },
    { name: "Pendentes", value: Math.max(0, topics.length - computed.completedTopics), color: "#ede9fe" },
  ];

  return (
    <div className="page-stack">
      <PageIntro eyebrow="DADOS REAIS" title="Sua evolução em números" description="Estatísticas calculadas a partir das sessões, conteúdos e resultados que você registrou." />
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="metric-grid stats-metric-grid">
        <MetricCard label="Tempo estudado" value={`${(computed.totalSeconds / 3600).toFixed(1)}h`} note={`${formatDuration(computed.totalSeconds)} registrados`} icon={<Clock3 size={18} />} />
        <MetricCard label="Média por dia ativo" value={`${(computed.averageDaily / 3600).toFixed(1)}h`} note={`${computed.daysStudied} dias com estudo registrado`} tone="blue" icon={<Activity size={18} />} />
        <MetricCard label="Questões respondidas" value={String(computed.questionCount)} note={computed.questionCount ? `${percent(computed.correctCount, computed.questionCount)}% de acertos` : "Registre resultados de sites externos"} tone="green" icon={<CheckCheck size={18} />} />
        <MetricCard label="Edital concluído" value={`${percent(computed.completedTopics, topics.length)}%`} note={`${computed.completedTopics} de ${topics.length} tópicos`} tone="orange" icon={<Target size={18} />} />
        <MetricCard label="Meta semanal" value={`${percent(computed.weeklySeconds, data.profile.weekly_goal_minutes * 60)}%`} note={`${(computed.weeklySeconds / 3600).toFixed(1)}h de ${(data.profile.weekly_goal_minutes / 60).toFixed(0)}h`} icon={<Activity size={18} />} />
      </div>
      <div className="stats-chart-grid">
        <section className="surface-card chart-card"><div className="card-heading"><div><p className="eyebrow">ROTINA</p><h3>Horas estudadas por semana</h3></div><BarChart3 size={18} className="muted-icon" /></div>
          {computed.weeklyHours.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={computed.weeklyHours}><CartesianGrid stroke="#f0edf5" vertical={false} /><XAxis dataKey="week" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={34} /><Tooltip formatter={(value) => [`${value} h`, "Estudo"]} /><Bar dataKey="hours" fill="#8b5cf6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="Ainda não há sessões finalizadas" text="Finalize uma sessão no cronômetro para começar seu histórico." />}
        </section>
        <section className="surface-card chart-card"><div className="card-heading"><div><p className="eyebrow">CONTEÚDOS</p><h3>Progresso do edital</h3></div><Target size={18} className="muted-icon" /></div>
          {computed.completedTopics ? <div className="donut-wrap"><div className="donut-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusCounts} dataKey="value" innerRadius={68} outerRadius={88} paddingAngle={3} stroke="none">{statusCounts.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><span><b>{percent(computed.completedTopics, topics.length)}%</b><small>concluído</small></span></div><div className="donut-legend"><span><i className="legend-purple" />Concluídos <b>{computed.completedTopics}</b></span><span><i className="legend-lilac" />Pendentes <b>{topics.length - computed.completedTopics}</b></span></div></div> : <EmptyState title="Nenhum conteúdo concluído" text="Marque tópicos como concluídos na página Conteúdos." />}
        </section>
      </div>
      <div className="stats-chart-grid">
        <section className="surface-card chart-card"><div className="card-heading"><div><p className="eyebrow">RESULTADOS EXTERNOS</p><h3>Evolução de acertos</h3></div><Activity size={18} className="muted-icon" /></div>
          {computed.performance.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={computed.performance}><CartesianGrid stroke="#f0edf5" vertical={false} /><XAxis dataKey="label" tickLine={false} axisLine={false} /><YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} width={42} /><Tooltip formatter={(value, name) => [name === "accuracy" ? `${value}%` : value, name === "accuracy" ? "Acertos" : "Questões"]} /><Line type="monotone" dataKey="accuracy" stroke="#7c3aed" strokeWidth={3} dot={{ r: 4, fill: "#7c3aed" }} /></LineChart></ResponsiveContainer></div> : <EmptyState title="Sem resultados registrados" text="Registre questões resolvidas em plataformas externas para ver sua evolução." />}
        </section>
        <section className="surface-card chart-card subject-chart-card"><div className="card-heading"><div><p className="eyebrow">POR MATÉRIA</p><h3>Horas e aproveitamento</h3></div></div>
          <div className="subject-stats-list">{computed.bySubject.map((item, index) => <div className="subject-stats-row" key={item.subject}><span className="subject-dot" data-tone={index} /><div><b>{item.subject}</b><small>{item.completed}/{item.topicCount} conteúdos concluídos</small></div><span className="subject-hours">{item.hours}h</span><span className="subject-accuracy">{item.accuracy === null ? "—" : `${item.accuracy}%`}</span></div>)}</div>
        </section>
      </div>
      <section className="surface-card session-history"><div className="card-heading"><div><p className="eyebrow">SESSÕES REGISTRADAS</p><h3>Histórico de estudos</h3></div><Clock3 size={18} className="muted-icon" /></div>
        {data.sessions.length === 0 ? <EmptyState title="Nenhuma sessão finalizada" text="Quando você finalizar uma sessão, ela ficará disponível neste histórico." /> : <div className="result-list">{data.sessions.map((session) => {
          const topic = topics.find((item) => item.key === session.topic_key);
          return <article className="result-row" key={session.id}><div className="result-date">{formatDate(session.started_at, { day: "2-digit", month: "short" })}</div><div className="result-copy"><b>{topic?.name ?? "Conteúdo"}</b><small>{topic?.subject ?? "Conteúdo"} · {new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(session.started_at))}</small></div><div className="result-score"><b>{formatDuration(session.elapsed_seconds)}</b><small>estudados</small></div></article>;
        })}</div>}
      </section>
      <section className="question-workspace">
        <form className="surface-card question-form" onSubmit={(event) => void submitResult(event)}><div className="card-heading"><div><p className="eyebrow">REGISTRO MANUAL</p><h3>Adicionar resultado de questões</h3></div><Plus size={19} className="muted-icon" /></div><p className="muted">Registre resultados feitos fora da plataforma. Nenhuma questão ou simulado é criado aqui.</p>
          <label className="field-label">Matéria<select value={subject} onChange={(event) => { const next = event.target.value as SubjectName; setSubject(next); setForm({ ...form, topic_key: topics.find((topic) => topic.subject === next)?.key ?? "" }); }}>{subjects.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Conteúdo<select required value={form.topic_key} onChange={(event) => setForm({ ...form, topic_key: event.target.value })}>{topics.filter((topic) => topic.subject === subject).map((topic) => <option value={topic.key} key={topic.key}>{topic.category} · {topic.name}</option>)}</select></label>
          <div className="form-grid-two"><label className="field-label">Data<input type="date" required value={form.studied_on} onChange={(event) => setForm({ ...form, studied_on: event.target.value })} /></label><label className="field-label">Site (opcional)<input maxLength={500} value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} placeholder="Ex.: nome da plataforma" /></label></div>
          <div className="form-grid-two"><label className="field-label">Questões respondidas<input type="number" min={1} required value={form.question_count} onChange={(event) => setForm({ ...form, question_count: event.target.value })} /></label><label className="field-label">Acertos<input type="number" min={0} required value={form.correct_count} onChange={(event) => setForm({ ...form, correct_count: event.target.value })} /></label></div>
          {Number(form.question_count) > 0 && Number(form.correct_count) >= 0 && Number(form.correct_count) <= Number(form.question_count) && <div className="calculation-preview"><span>{Number(form.question_count) - Number(form.correct_count)} erros</span><b>{percent(Number(form.correct_count), Number(form.question_count))}% de acertos</b></div>}
          <label className="field-label">Observações<textarea rows={2} maxLength={5000} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
          {formError && <p className="inline-error" role="alert">{formError}</p>}{success && <p className="inline-notice" role="status">{success}</p>}
          <button className="button button-primary full-width" disabled={saving}>{saving ? "Salvando…" : "Salvar resultado"}</button>
        </form>
        <section className="surface-card result-history"><div className="card-heading"><div><p className="eyebrow">HISTÓRICO</p><h3>Registros recentes</h3></div></div>
          {data.questions.length === 0 ? <EmptyState title="Nenhum resultado cadastrado" text="Seu histórico aparecerá aqui após registrar questões externas." /> : <div className="result-list">{data.questions.slice(0, 12).map((row) => {
            const topic = topics.find((item) => item.key === row.topic_key);
            return <article className="result-row" key={row.id}><div className="result-date">{formatDate(row.studied_on, { day: "2-digit", month: "short" })}</div><div className="result-copy"><b>{topic?.name ?? "Conteúdo"}</b><small>{topic?.subject}{row.source ? ` · ${row.source}` : ""}</small></div><div className="result-score"><b>{row.correct_count}/{row.question_count}</b><small>{percent(row.correct_count, row.question_count)}% acertos · {percent(row.incorrect_count, row.question_count)}% erros</small></div><button className="icon-button danger-icon" aria-label="Excluir registro" onClick={() => void deleteResult(row)}><Trash2 size={16} /></button></article>;
          })}</div>}
        </section>
      </section>
    </div>
  );
}
