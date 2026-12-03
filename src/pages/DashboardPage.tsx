import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, BookOpen, CalendarCheck2, CheckCircle2, Clock3, Flame, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { StudyTimer } from "../components/StudyTimer";
import { EmptyState, ErrorState, LoadingLine, MetricCard } from "../components/Primitives";
import { topics, subjects } from "../data/syllabus";
import { dateOnly, formatDate, greeting, percent } from "../lib/format";
import type { ActivityRow, Profile, ProgressRow, QuestionRow, SessionRow } from "../lib/types";
import { api } from "../lib/api";

type DashboardData = {
  profile: Profile;
  activities: ActivityRow[];
  upcoming: ActivityRow | null;
  progress: ProgressRow[];
  sessions: SessionRow[];
  questions: QuestionRow[];
};

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const today = dateOnly(new Date());

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [profile, futureActivities, progress, sessions, questions] = await Promise.all([
        api.profile.get(),
        api.activities.list({ from: today }),
        api.progress.list(),
        api.sessions.list("completed"),
        api.questions.list(),
      ]);
      setData({
        profile,
        activities: futureActivities.filter((activity) => activity.planned_date === today),
        upcoming: futureActivities.find((activity) => activity.status === "pending") ?? null,
        progress,
        sessions,
        questions,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar o painel.");
    } finally {
      setLoading(false);
    }
  }, [today, user]);

  useEffect(() => { void load(); }, [load]);

  const stats = useMemo(() => {
    if (!data) return null;
    const totalSeconds = data.sessions.reduce((sum, session) => sum + session.elapsed_seconds, 0);
    const totalQuestions = data.questions.reduce((sum, row) => sum + row.question_count, 0);
    const correct = data.questions.reduce((sum, row) => sum + row.correct_count, 0);
    const completed = data.progress.filter((row) => row.status === "completed").length;
    const todaySeconds = data.sessions.filter((row) => row.started_at.slice(0, 10) === today).reduce((sum, row) => sum + row.elapsed_seconds, 0);
    const sevenDays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = dateOnly(date);
      const seconds = data.sessions.filter((row) => row.started_at.slice(0, 10) === key).reduce((sum, row) => sum + row.elapsed_seconds, 0);
      return { date: key, label: new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", ""), hours: seconds / 3600 };
    });
    const todayDate = new Date(`${today}T12:00:00`);
    const currentWeekStart = new Date(todayDate);
    currentWeekStart.setDate(currentWeekStart.getDate() - currentWeekStart.getDay());
    const currentWeekKey = dateOnly(currentWeekStart);
    const weeklySeconds = data.sessions
      .filter((row) => row.started_at.slice(0, 10) >= currentWeekKey && row.started_at.slice(0, 10) <= today)
      .reduce((sum, row) => sum + row.elapsed_seconds, 0);
    const bySubject = subjects.map((subject) => {
      const keys = new Set(topics.filter((topic) => topic.subject === subject).map((topic) => topic.key));
      const rows = data.questions.filter((row) => keys.has(row.topic_key));
      const total = rows.reduce((sum, row) => sum + row.question_count, 0);
      const hits = rows.reduce((sum, row) => sum + row.correct_count, 0);
      return { subject, total, accuracy: total ? Math.round((hits / total) * 100) : null };
    });
    return {
      totalSeconds, totalQuestions, correct, completed, todaySeconds, weeklySeconds, sevenDays, bySubject,
      overallProgress: percent(completed, topics.length),
      examDays: Math.max(0, Math.ceil((new Date(`${data.profile.exam_date}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000)),
    };
  }, [data, today]);

  async function toggleActivity(activity: ActivityRow) {
    if (!user) return;
    const completed = activity.status !== "completed";
    try {
      await api.activities.update(activity.id, {
      status: completed ? "completed" : "pending",
      completed_at: completed ? new Date().toISOString() : null,
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível atualizar a atividade.");
    }
  }

  const name = data?.profile.display_name || user?.display_name || user?.email?.split("@")[0] || "estudante";
  if (loading) return <LoadingLine />;
  if (error) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!data || !stats) return <EmptyState title="Seu perfil ainda não está pronto" text="Saia e entre novamente. Se o problema continuar, aplique a migração inicial do banco." />;

  return (
    <div className="page-stack">
      <section className="welcome-banner">
        <div><p>{greeting()}, {name} <span className="wave">✦</span></p><h2>Um bom estudo começa com um plano.</h2><span>{formatDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span></div>
        <div className="exam-countdown"><span>CONTAGEM PARA A PROVA</span><strong>{stats.examDays}</strong><small>dias · {formatDate(data.profile.exam_date, { day: "numeric", month: "long", year: "numeric" })}</small></div>
      </section>

      <div className="metric-grid">
        <MetricCard label="Progresso do edital" value={`${stats.overallProgress}%`} note={`${stats.completed} de ${topics.length} conteúdos concluídos`} icon={<BookOpen size={18} />} />
        <MetricCard label="Horas estudadas" value={`${(stats.totalSeconds / 3600).toFixed(1)}h`} note="Total registrado em sessões finalizadas" tone="blue" icon={<Clock3 size={18} />} />
        <MetricCard label="Conteúdos concluídos" value={String(stats.completed)} note={`${topics.length - stats.completed} ainda não concluídos`} tone="green" icon={<CheckCircle2 size={18} />} />
        <MetricCard label="Meta semanal" value={`${(stats.weeklySeconds / 3600).toFixed(1)}h`} note={`de ${(data.profile.weekly_goal_minutes / 60).toFixed(0)}h configuradas`} tone="orange" icon={<Target size={18} />} />
        <MetricCard label="Dias até a prova" value={String(stats.examDays)} note={formatDate(data.profile.exam_date, { day: "numeric", month: "long", year: "numeric" })} icon={<Flame size={18} />} />
      </div>

      <div className="dashboard-grid">
        <section className="surface-card today-card">
          <div className="card-heading"><div><p className="eyebrow">SEU DIA</p><h3>Cronograma de hoje</h3></div><Link className="subtle-link" to="/cronograma">Ver cronograma <ArrowRight size={15} /></Link></div>
          {data.activities.length === 0 ? <EmptyState title="Nenhuma atividade planejada para hoje" text="Adicione conteúdos ao seu cronograma para organizar sua rotina." action={<Link className="button button-secondary" to="/cronograma">Abrir cronograma</Link>} /> :
            <div className="activity-list">{data.activities.map((activity) => {
              const topic = topics.find((item) => item.key === activity.topic_key);
              return <div key={activity.id} className={`activity-row ${activity.status === "completed" ? "activity-done" : ""}`}>
                <button className={`check-button ${activity.status === "completed" ? "checked" : ""}`} onClick={() => void toggleActivity(activity)} aria-label={activity.status === "completed" ? "Reabrir atividade" : "Concluir atividade"}><CheckCircle2 size={19} /></button>
                <div className="activity-copy"><b>{topic?.name ?? "Conteúdo removido"}</b><small>{topic?.subject ?? "Conteúdo"} · {activity.note || "Atividade de estudo"}</small></div>
                <span className="activity-duration">{activity.planned_minutes} min</span>
                <span className={`status-pill ${activity.status}`}>{activity.status === "completed" ? "Concluído" : "Pendente"}</span>
              </div>;
            })}</div>}
        </section>

        <StudyTimer compact />

        <section className="surface-card evolution-card">
          <div className="card-heading"><div><p className="eyebrow">CONSISTÊNCIA</p><h3>Horas nos últimos 7 dias</h3></div><Activity size={19} className="muted-icon" /></div>
          <div className="bar-chart" aria-label="Horas estudadas por dia nos últimos sete dias">
            {stats.sevenDays.map((day) => <div className="bar-column" key={day.date} title={`${day.label}: ${day.hours.toFixed(1)}h`}><div className="bar-track"><span style={{ height: `${Math.min(100, day.hours / Math.max(data.profile.daily_goal_minutes / 60, 1) * 100)}%` }} /></div><small>{day.label}</small></div>)}
          </div>
          {!stats.sevenDays.some((day) => day.hours > 0) && <p className="chart-empty">Suas sessões finalizadas aparecerão aqui.</p>}
        </section>

        <section className="surface-card subject-card">
          <div className="card-heading"><div><p className="eyebrow">ACOMPANHAMENTO</p><h3>Desempenho por matéria</h3></div><Link className="subtle-link" to="/estatisticas">Detalhes <ArrowRight size={15} /></Link></div>
          <div className="subject-performance">{stats.bySubject.map((item, index) => <div className="subject-performance-row" key={item.subject}><div className="subject-dot" data-tone={index} /><div className="subject-performance-copy"><b>{item.subject}</b><small>{item.total ? `${item.total} questões` : "Sem resultados registrados"}</small></div><div className="subject-progress"><span style={{ width: `${item.accuracy ?? 0}%` }} /></div><strong>{item.accuracy === null ? "—" : `${item.accuracy}%`}</strong></div>)}</div>
          {stats.totalQuestions === 0 && <p className="chart-empty">Adicione resultados externos para acompanhar seu desempenho.</p>}
        </section>
      </div>
      <section className="next-step-banner"><span className="next-step-icon"><CalendarCheck2 size={20} /></span><div><b>Sua próxima atividade</b><p>{data.upcoming ? `${topics.find((topic) => topic.key === data.upcoming?.topic_key)?.name ?? "Conteúdo"} · ${formatDate(data.upcoming.planned_date, { weekday: "short", day: "numeric", month: "short" })} · ${data.upcoming.planned_minutes} min` : "Não há atividades pendentes programadas. Você pode organizar o cronograma a qualquer momento."}</p></div><Link to={data.upcoming ? "/cronograma" : "/cronograma"} className="button button-primary">{data.upcoming ? "Abrir cronograma" : "Planejar estudos"} <ArrowRight size={16} /></Link></section>
    </div>
  );
}
