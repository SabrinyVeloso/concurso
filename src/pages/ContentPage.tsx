import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Search, SlidersHorizontal } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { EmptyState, ErrorState, LoadingLine, PageIntro } from "../components/Primitives";
import { subjects, topics, type SubjectName, type Topic } from "../data/syllabus";
import { formatDate, formatDuration, percent } from "../lib/format";
import type { ProgressRow, SessionRow } from "../lib/types";
import { api } from "../lib/api";

const statuses = [
  { value: "not_started", label: "Não iniciado" },
  { value: "in_progress", label: "Em andamento" },
  { value: "completed", label: "Concluído" },
  { value: "review", label: "Precisa revisar" },
] as const;

export function ContentPage() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<SubjectName | "Todas">("Todas");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [openDetails, setOpenDetails] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [nextProgress, nextSessions] = await Promise.all([
        api.progress.list(),
        api.sessions.list("completed"),
      ]);
      setProgress(nextProgress);
      setSessions(nextSessions);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar o progresso.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const progressByKey = useMemo(() => new Map(progress.map((row) => [row.topic_key, row])), [progress]);
  const secondsByKey = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((session) => map.set(session.topic_key, (map.get(session.topic_key) ?? 0) + session.elapsed_seconds));
    return map;
  }, [sessions]);

  const filteredTopics = useMemo(() => topics.filter((topic) => {
    const row = progressByKey.get(topic.key);
    const matchesSubject = subjectFilter === "Todas" || topic.subject === subjectFilter;
    const matchesStatus = statusFilter === "all" || (row?.status ?? "not_started") === statusFilter;
    const query = search.trim().toLocaleLowerCase("pt-BR");
    const matchesQuery = !query || `${topic.name} ${topic.subject} ${topic.category}`.toLocaleLowerCase("pt-BR").includes(query);
    return matchesSubject && matchesStatus && matchesQuery;
  }), [progressByKey, search, statusFilter, subjectFilter]);

  const groups = useMemo(() => {
    const map = new Map<string, Topic[]>();
    filteredTopics.forEach((topic) => map.set(topic.category, [...(map.get(topic.category) ?? []), topic]));
    return Array.from(map.entries());
  }, [filteredTopics]);

  async function saveProgress(topic: Topic, patch: Partial<ProgressRow>) {
    if (!user) return;
    setBusyKey(topic.key);
    setError("");
    const existing = progressByKey.get(topic.key);
    const status = patch.status ?? existing?.status ?? "not_started";
    const payload = {
      topic_key: topic.key,
      status,
      notes: patch.notes ?? existing?.notes ?? "",
      difficulty: patch.difficulty === undefined ? existing?.difficulty ?? null : patch.difficulty,
      last_review_at: patch.last_review_at === undefined ? existing?.last_review_at ?? null : patch.last_review_at,
      completed_at: patch.completed_at === undefined ? existing?.completed_at ?? null : patch.completed_at,
    };
    try {
      await api.progress.save(payload);
      setSavedMessage("Alterações salvas.");
      window.setTimeout(() => setSavedMessage(""), 2200);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar o progresso.");
    }
    setBusyKey("");
  }

  const subjectStats = subjects.map((subject) => {
    const list = topics.filter((topic) => topic.subject === subject);
    const complete = list.filter((topic) => progressByKey.get(topic.key)?.status === "completed").length;
    return { subject, total: list.length, complete, pct: percent(complete, list.length) };
  });

  if (loading) return <LoadingLine />;
  if (error && !progress.length && !sessions.length) return <ErrorState error={error} onRetry={() => void load()} />;

  return (
    <div className="page-stack">
      <PageIntro eyebrow="EDITAL" title="Conteúdos programáticos" description="Acompanhe cada tópico do edital e registre suas anotações e dificuldades." action={<span className="topic-total"><BookOpen size={16} />{topics.length} tópicos</span>} />
      {error && <div className="inline-error" role="alert">{error}</div>}
      {savedMessage && <div className="inline-notice" role="status">{savedMessage}</div>}
      <div className="subject-summary-grid">{subjectStats.map((item, index) => <article className="subject-summary surface-card" key={item.subject}><div className="subject-summary-top"><span className={`subject-symbol subject-symbol-${index}`}><BookOpen size={18} /></span><span>{item.pct}%</span></div><b>{item.subject}</b><div className="progress-track"><span style={{ width: `${item.pct}%` }} /></div><small>{item.complete} de {item.total} concluídos</small></article>)}</div>
      <section className="surface-card content-browser">
        <div className="content-filter-row"><label className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar assunto ou subtópico" /></label><label className="select-with-icon"><SlidersHorizontal size={16} /><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value as SubjectName | "Todas")}><option value="Todas">Todas as matérias</option>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label><select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Todos os status</option>{statuses.map((status) => <option value={status.value} key={status.value}>{status.label}</option>)}</select></div>
        {groups.length === 0 ? <EmptyState title="Nenhum conteúdo encontrado" text="Tente mudar os filtros ou a busca." /> : <div className="content-groups">{groups.map(([category, items]) => {
          const opened = expanded.includes(category) || search.length > 0;
          const categoryDone = items.filter((topic) => progressByKey.get(topic.key)?.status === "completed").length;
          return <section className="content-group" key={category}><button className="content-group-heading" onClick={() => setExpanded(opened ? expanded.filter((item) => item !== category) : [...expanded, category])}><span><b>{category}</b><small>{categoryDone} de {items.length} concluídos</small></span><span className="group-heading-right"><span className="mini-progress"><i style={{ width: `${percent(categoryDone, items.length)}%` }} /></span>{opened ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span></button>
            {opened && <div className="topic-list">{items.map((topic) => {
              const row = progressByKey.get(topic.key);
              const status = row?.status ?? "not_started";
              const detailsOpen = openDetails === topic.key;
              return <article className="topic-row" key={topic.key}>
                <div className="topic-main"><span className={`topic-status-dot status-${status}`} /><div className="topic-text"><b>{topic.name}</b><small>{topic.subject} · {formatDuration(secondsByKey.get(topic.key) ?? 0)} estudados{row?.completed_at ? ` · concluído em ${formatDate(row.completed_at)}` : ""}</small></div>
                  <select className={`status-select status-${status}`} value={status} disabled={busyKey === topic.key} aria-label={`Status de ${topic.name}`} onChange={(event) => {
                    const next = event.target.value as ProgressRow["status"];
                    void saveProgress(topic, { status: next, completed_at: next === "completed" ? new Date().toISOString() : null, ...(next === "review" ? { last_review_at: new Date().toISOString().slice(0, 10) } : {}) });
                  }}>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  <button className="button button-quiet topic-detail-toggle" onClick={() => setOpenDetails(detailsOpen ? null : topic.key)}>{detailsOpen ? "Fechar" : "Detalhes"}</button>
                </div>
                {detailsOpen && <div className="topic-details"><p className="topic-description">{topic.description}</p><label className="field-label">Anotações pessoais<textarea maxLength={10000} rows={3} defaultValue={row?.notes ?? ""} placeholder="Registre observações para sua próxima revisão." onBlur={(event) => void saveProgress(topic, { notes: event.target.value })} /></label><div className="form-grid-two"><label className="field-label">Dificuldade<select value={row?.difficulty ?? ""} onChange={(event) => void saveProgress(topic, { difficulty: event.target.value ? Number(event.target.value) : null })}><option value="">Não avaliada</option>{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} · {level < 3 ? "Fácil" : level === 3 ? "Média" : "Difícil"}</option>)}</select></label><label className="field-label">Última revisão<input type="date" value={row?.last_review_at ?? ""} onChange={(event) => void saveProgress(topic, { last_review_at: event.target.value || null })} /></label></div><div className="topic-session-history"><b>Histórico de sessões</b>{sessions.filter((session) => session.topic_key === topic.key).length ? sessions.filter((session) => session.topic_key === topic.key).map((session) => <span key={session.id}>{formatDate(session.started_at)} · {formatDuration(session.elapsed_seconds)}</span>) : <span>Sem sessões finalizadas neste conteúdo.</span>}</div><p className="topic-save-hint">Anotações são salvas ao sair do campo. Conteúdos só são concluídos quando você altera o status.</p></div>}
              </article>;
            })}</div>}
          </section>;
        })}</div>}
      </section>
      <p className="content-footnote"><CheckCircle2 size={15} /> O progresso considera apenas os tópicos que você marcou como concluídos. Nenhum conteúdo é concluído automaticamente.</p>
    </div>
  );
}
