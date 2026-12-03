import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Plus, WandSparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { EmptyState, ErrorState, LoadingLine, PageIntro } from "../components/Primitives";
import { StudyTimer } from "../components/StudyTimer";
import { topics, subjects } from "../data/syllabus";
import { dateOnly, formatDate } from "../lib/format";
import { buildSuggestedPlan, getStudyDates } from "../lib/planning";
import type { ActivityRow, Profile } from "../lib/types";
import { api } from "../lib/api";

type ViewMode = "week" | "month";

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return dateOnly(date);
}

function weekStart(value: string) {
  const day = new Date(`${value}T12:00:00`).getDay();
  return shiftDate(value, -day);
}

export function SchedulePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [selectedDate, setSelectedDate] = useState(dateOnly(new Date()));
  const [view, setView] = useState<ViewMode>("week");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityRow | null>(null);
  const [topicKey, setTopicKey] = useState(topics[0]?.key ?? "");
  const [plannedDate, setPlannedDate] = useState(selectedDate);
  const [minutes, setMinutes] = useState(45);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [nextProfile, nextActivities] = await Promise.all([
        api.profile.get(),
        api.activities.list(),
      ]);
      setProfile(nextProfile);
      setActivities(nextActivities);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar o cronograma.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const visibleDates = useMemo(() => {
    if (view === "week") return Array.from({ length: 7 }, (_, index) => shiftDate(weekStart(selectedDate), index));
    const first = new Date(`${selectedDate.slice(0, 7)}-01T12:00:00`);
    const start = shiftDate(dateOnly(first), -first.getDay());
    return Array.from({ length: 42 }, (_, index) => shiftDate(start, index));
  }, [selectedDate, view]);

  const selectedActivities = useMemo(
    () => activities.filter((activity) => activity.planned_date === selectedDate).sort((a, b) => a.sort_order - b.sort_order),
    [activities, selectedDate],
  );
  const plannedMinutes = selectedActivities.reduce((sum, item) => sum + item.planned_minutes, 0);

  function openCreate(date = selectedDate) {
    setEditing(null);
    setTopicKey(topics[0]?.key ?? "");
    setPlannedDate(date);
    setMinutes(45);
    setNote("");
    setFormOpen(true);
  }

  function openEdit(activity: ActivityRow) {
    setEditing(activity);
    setTopicKey(activity.topic_key);
    setPlannedDate(activity.planned_date);
    setMinutes(activity.planned_minutes);
    setNote(activity.note);
    setFormOpen(true);
  }

  async function saveActivity(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !profile) return;
    if (!profile.study_days.includes(new Date(`${plannedDate}T12:00:00`).getDay())) {
      setError("Esta data está configurada como dia de descanso. Altere os dias de estudo nas configurações antes de programar atividades.");
      return;
    }
    setBusy(true);
    setError("");
    const selectedTopic = topics.find((topic) => topic.key === topicKey);
    if (!selectedTopic) {
      setError("Selecione um conteúdo válido do edital.");
      setBusy(false);
      return;
    }
    const payload = {
      topic_key: topicKey,
      planned_date: plannedDate,
      planned_minutes: minutes,
      status: "pending" as const,
      note: note.trim(),
    };
    const result = editing
      ? api.activities.update(editing.id, payload)
      : api.activities.create({ ...payload, sort_order: activities.filter((item) => item.planned_date === plannedDate).length });
    try {
      await result;
      setFormOpen(false);
      setNotice(editing ? "Atividade atualizada." : "Atividade adicionada ao cronograma.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar a atividade.");
    }
    setBusy(false);
  }

  async function toggleActivity(activity: ActivityRow) {
    if (!user) return;
    const next = activity.status === "completed" ? "pending" : "completed";
    try {
      await api.activities.update(activity.id, {
      status: next,
      completed_at: next === "completed" ? new Date().toISOString() : null,
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível atualizar a atividade.");
    }
  }

  async function deleteActivity(activity: ActivityRow) {
    if (!user || !window.confirm("Excluir esta atividade? O histórico de sessões será preservado.")) return;
    try {
      await api.activities.delete(activity.id);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível excluir a atividade.");
    }
  }

  async function reorder(activity: ActivityRow, direction: -1 | 1) {
    const daily = selectedActivities;
    const index = daily.findIndex((item) => item.id === activity.id);
    const neighbor = daily[index + direction];
    if (!neighbor || !user) return;
    try {
      await api.activities.reorder([
        { id: activity.id, sort_order: neighbor.sort_order },
        { id: neighbor.id, sort_order: activity.sort_order },
      ]);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível reordenar as atividades.");
    }
  }

  async function createPlan() {
    if (!user || !profile) return;
    const dates = getStudyDates(profile);
    if (!dates.length) {
      setError("Não há datas de estudo disponíveis dentro do período configurado.");
      return;
    }
    const missing = topics.filter((topic) => !activities.some((activity) => activity.topic_key === topic.key));
    if (!missing.length) {
      setNotice("Todos os conteúdos do edital já aparecem no cronograma.");
      return;
    }
    const plan = buildSuggestedPlan(missing, topics, profile);
    if (!plan.length) {
      setError("Não foi possível gerar atividades com as metas e datas atuais. Verifique suas configurações.");
      return;
    }
    const nextOrder = new Map<string, number>();
    plan.forEach((item) => {
      if (!nextOrder.has(item.planned_date)) {
        const existingOrder = activities.filter((activity) => activity.planned_date === item.planned_date).map((activity) => activity.sort_order);
        nextOrder.set(item.planned_date, existingOrder.length ? Math.max(...existingOrder) + 1 : 0);
      }
    });
    const inserts = plan.map((item) => {
      const sortOrder = nextOrder.get(item.planned_date) ?? 0;
      nextOrder.set(item.planned_date, sortOrder + 1);
      return { ...item, sort_order: sortOrder };
    });
    setBusy(true);
    setError("");
    try {
      await api.activities.createMany(inserts);
      setNotice(`${inserts.length} atividades distribuídas com as metas diárias configuradas. Nenhuma foi concluída automaticamente.`);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível criar o plano.");
    }
    setBusy(false);
  }

  function movePeriod(direction: -1 | 1) {
    if (view === "week") setSelectedDate(shiftDate(selectedDate, 7 * direction));
    else {
      const first = new Date(`${selectedDate.slice(0, 7)}-01T12:00:00`);
      first.setMonth(first.getMonth() + direction);
      setSelectedDate(dateOnly(first));
    }
  }

  if (loading) return <LoadingLine />;
  if (error && !profile) return <ErrorState error={error} onRetry={() => void load()} />;
  if (!profile) return <EmptyState title="Configuração de estudo indisponível" text="Verifique se o perfil foi criado no banco." />;

  const selectedTopic = (key: string) => topics.find((topic) => topic.key === key);
  const formatRange = view === "week"
    ? `${formatDate(visibleDates[0], { day: "numeric", month: "short" })} – ${formatDate(visibleDates[6], { day: "numeric", month: "short", year: "numeric" })}`
    : new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(`${selectedDate}T12:00:00`));

  return (
    <div className="page-stack">
      <PageIntro eyebrow="PLANEJAMENTO" title="Organize sua semana de estudos" description="Acompanhe atividades previstas, descanso e o tempo dedicado a cada conteúdo." action={<button className="button button-primary" onClick={() => openCreate()}><Plus size={17} /> Nova atividade</button>} />
      {notice && <div className="inline-notice" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")}>Fechar</button></div>}
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="schedule-tools surface-card">
        <div className="period-control"><button className="icon-button" aria-label="Período anterior" onClick={() => movePeriod(-1)}><ChevronLeft size={18} /></button><strong>{formatRange}</strong><button className="icon-button" aria-label="Próximo período" onClick={() => movePeriod(1)}><ChevronRight size={18} /></button><button className="button button-quiet" onClick={() => setSelectedDate(dateOnly(new Date()))}>Hoje</button></div>
        <div className="view-switch"><button className={view === "week" ? "selected" : ""} onClick={() => setView("week")}>Semana</button><button className={view === "month" ? "selected" : ""} onClick={() => setView("month")}>Mês</button></div>
      </div>
      <section className={`calendar-grid ${view === "month" ? "calendar-month" : ""}`}>
        {view === "month" && ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
        {visibleDates.map((date) => {
          const dateObj = new Date(`${date}T12:00:00`);
          const isStudyDay = profile.study_days.includes(dateObj.getDay());
          const count = activities.filter((activity) => activity.planned_date === date).length;
          const completedCount = activities.filter((activity) => activity.planned_date === date && activity.status === "completed").length;
          const isOutsideMonth = date.slice(0, 7) !== selectedDate.slice(0, 7);
          return <button key={date} className={`calendar-day ${date === selectedDate ? "selected" : ""} ${date === dateOnly(new Date()) ? "today" : ""} ${!isStudyDay ? "rest-day" : ""} ${isOutsideMonth ? "outside-month" : ""}`} onClick={() => setSelectedDate(date)}>
            <span className="calendar-number">{dateObj.getDate()}</span><small>{isStudyDay ? "Estudo" : "Descanso"}</small>{count > 0 && <span className="day-activity-count">{completedCount}/{count}</span>}
          </button>;
        })}
      </section>

      <div className="schedule-detail-grid">
        <section className="surface-card selected-day-card">
          <div className="card-heading"><div><p className="eyebrow">{profile.study_days.includes(new Date(`${selectedDate}T12:00:00`).getDay()) ? "DIA DE ESTUDO" : "DIA DE DESCANSO"}</p><h3>{formatDate(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h3></div><CalendarDays size={20} className="muted-icon" /></div>
          <div className="day-summary"><span><Clock3 size={15} />{Math.floor(plannedMinutes / 60)}h {plannedMinutes % 60}min planejados</span><span><Check size={15} />{selectedActivities.filter((item) => item.status === "completed").length}/{selectedActivities.length} concluídas</span></div>
          {selectedActivities.length === 0 ? <EmptyState title="Sem atividades neste dia" text={profile.study_days.includes(new Date(`${selectedDate}T12:00:00`).getDay()) ? "Adicione uma atividade ou gere um plano inicial com os conteúdos do edital." : "Este dia está configurado como descanso."} action={profile.study_days.includes(new Date(`${selectedDate}T12:00:00`).getDay()) && <button className="button button-secondary" onClick={() => openCreate()}>Adicionar atividade</button>} /> :
            <div className="schedule-task-list">{selectedActivities.map((activity, index) => {
              const topic = selectedTopic(activity.topic_key);
              return <article className={`schedule-task ${activity.status === "completed" ? "task-completed" : ""}`} key={activity.id}>
                <button className={`check-button ${activity.status === "completed" ? "checked" : ""}`} aria-label={activity.status === "completed" ? "Reabrir atividade" : "Concluir atividade"} onClick={() => void toggleActivity(activity)}><Check size={15} /></button>
                <div className="schedule-task-copy"><span className="subject-label">{topic?.subject ?? "Conteúdo"}</span><b>{topic?.name ?? "Conteúdo não encontrado"}</b><small>{activity.note || "Estudo programado"} · {activity.planned_minutes} min</small></div>
                <div className="task-controls"><button className="icon-button tiny" disabled={index === 0} title="Mover para cima" onClick={() => void reorder(activity, -1)}><ArrowUp size={15} /></button><button className="icon-button tiny" disabled={index === selectedActivities.length - 1} title="Mover para baixo" onClick={() => void reorder(activity, 1)}><ArrowDown size={15} /></button><button className="icon-button tiny" title="Editar atividade" onClick={() => openEdit(activity)}><span className="edit-glyph">✎</span></button><button className="icon-button tiny danger-icon" title="Excluir atividade" onClick={() => void deleteActivity(activity)}><span>×</span></button></div>
              </article>;
            })}</div>}
        </section>
        <div className="schedule-side-column">
          <StudyTimer compact />
          <section className="surface-card coverage-card"><div className="card-heading"><div><p className="eyebrow">COBERTURA DO EDITAL</p><h3>Conteúdos no cronograma</h3></div><WandSparkles size={18} className="muted-icon" /></div>
            {(() => {
              const assigned = new Set(activities.map((activity) => activity.topic_key));
              const missing = topics.filter((topic) => !assigned.has(topic.key));
              return <><div className="coverage-value"><strong>{topics.length - missing.length}</strong><span>de {topics.length} tópicos contemplados</span></div><div className="progress-track"><span style={{ width: `${Math.round(((topics.length - missing.length) / topics.length) * 100)}%` }} /></div>{missing.length > 0 ? <p className="coverage-missing">{missing.length} tópicos ainda sem atividade programada.</p> : <p className="coverage-complete">Todos os conteúdos estão contemplados. Você pode adicionar revisões extras.</p>}
                <button className="button button-secondary full-width" disabled={busy || missing.length === 0} onClick={() => { if (window.confirm(`Distribuir ${missing.length} conteúdos pendentes ao longo dos dias de estudo? Nenhuma atividade será concluída automaticamente.`)) void createPlan(); }}>{busy ? "Salvando…" : missing.length ? `Programar ${missing.length} conteúdos` : "Edital completo no plano"}</button></>;
            })()}
          </section>
          <div className="rest-reminder"><span>⟡</span><p><b>Equilíbrio também faz parte.</b><br />Sua rotina reserva sexta e sábado para descanso. Ajuste os dias nas configurações.</p><Link to="/configuracoes">Ajustar dias <ArrowRight size={14} /></Link></div>
        </div>
      </div>
      {formOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><form className="modal-card" onSubmit={(event) => void saveActivity(event)}><div className="modal-heading"><div><p className="eyebrow">{editing ? "EDITAR" : "PLANEJAR"}</p><h3>{editing ? "Editar atividade" : "Nova atividade"}</h3></div><button type="button" className="icon-button" aria-label="Fechar" onClick={() => setFormOpen(false)}>×</button></div>
        <label className="field-label">Conteúdo do edital<select required value={topicKey} onChange={(event) => setTopicKey(event.target.value)}>{subjects.map((subject) => <optgroup key={subject} label={subject}>{topics.filter((topic) => topic.subject === subject).map((topic) => <option value={topic.key} key={topic.key}>{topic.category} · {topic.name}</option>)}</optgroup>)}</select></label>
        <div className="form-grid-two"><label className="field-label">Data<input type="date" required value={plannedDate} onChange={(event) => setPlannedDate(event.target.value)} /></label><label className="field-label">Duração (minutos)<input type="number" min={1} max={1440} required value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></label></div>
        <label className="field-label">Observação (opcional)<input maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ex.: leitura, revisão ou prática" /></label>
        <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setFormOpen(false)}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Adicionar atividade"}</button></div>
      </form></div>}
    </div>
  );
}
