import { useEffect, useMemo, useState } from "react";
import { Check, CirclePause, CirclePlay, LoaderCircle, RotateCcw, Timer } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { subjects, topics, type SubjectName } from "../data/syllabus";
import { formatDuration } from "../lib/format";
import type { SessionRow } from "../lib/types";
import { api } from "../lib/api";

type Props = { compact?: boolean };

export function StudyTimer({ compact = false }: Props) {
  const { user } = useAuth();
  const [session, setSession] = useState<SessionRow | null>(null);
  const [topicKey, setTopicKey] = useState(topics[0]?.key ?? "");
  const [subject, setSubject] = useState<SubjectName>(topics[0]?.subject ?? "Português");
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) return;
    api.sessions.list("open")
      .then((sessions) => {
        if (!active) return;
        const current = sessions[0];
        if (current) {
          setSession(current);
          setTopicKey(current.topic_key);
          setSubject(topics.find((topic) => topic.key === current.topic_key)?.subject ?? "Português");
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Não foi possível carregar a sessão.");
      });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const timerId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const elapsed = useMemo(() => {
    if (!session) return 0;
    const runningSeconds = session.state === "running" && session.resumed_at
      ? Math.max(0, Math.floor((now - new Date(session.resumed_at).getTime()) / 1000))
      : 0;
    return session.elapsed_seconds + runningSeconds;
  }, [now, session]);

  async function act(action: "start" | "pause" | "resume" | "finish" | "discard") {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    try {
      if (action === "start") {
        const created = await api.sessions.start(topicKey);
        setSession(created);
      } else if (session && action !== "discard") {
        const updated = await api.sessions.act(session.id, action);
        setSession(action === "finish" ? null : updated);
      } else if (session && action === "discard") {
        await api.sessions.discard(session.id);
        setSession(null);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível atualizar o cronômetro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`timer-card ${compact ? "timer-compact" : ""}`}>
      <div className="timer-topline"><span className="timer-icon"><Timer size={18} /></span><span>{session ? "Sessão em andamento" : "Cronômetro de estudos"}</span><span className={`timer-state ${session?.state ?? "idle"}`}>{session?.state === "running" ? "Ao vivo" : session?.state === "paused" ? "Pausado" : "Pronto"}</span></div>
      <div className="timer-value" aria-live="polite">{formatDuration(elapsed)}</div>
      <label className="field-label">Matéria
        <select value={subject} disabled={Boolean(session) || busy} onChange={(event) => {
          const next = event.target.value as SubjectName;
          setSubject(next);
          setTopicKey(topics.find((topic) => topic.subject === next)?.key ?? "");
        }}>{subjects.map((item) => <option key={item}>{item}</option>)}</select>
      </label>
      <label className="field-label">Conteúdo do edital
        <select value={topicKey} disabled={Boolean(session) || busy} onChange={(event) => setTopicKey(event.target.value)}>
          {topics.filter((topic) => topic.subject === subject).map((topic) => <option key={topic.key} value={topic.key}>{topic.category} · {topic.name}</option>)}
        </select>
      </label>
      <div className="timer-actions">
        {!session && <button className="button button-primary" disabled={busy} onClick={() => void act("start")}><CirclePlay size={17} /> Iniciar estudo</button>}
        {session?.state === "running" && <button className="button button-secondary" disabled={busy} onClick={() => void act("pause")}><CirclePause size={17} /> Pausar</button>}
        {session?.state === "paused" && <button className="button button-primary" disabled={busy} onClick={() => void act("resume")}><CirclePlay size={17} /> Continuar</button>}
        {session && <button className="button button-success" disabled={busy} onClick={() => void act("finish")}><Check size={17} /> Finalizar</button>}
        {session?.state === "paused" && <button className="button button-quiet" disabled={busy} title="Descartar sessão pausada" onClick={() => { if (window.confirm("Descartar esta sessão pausada? O tempo não será registrado.")) void act("discard"); }}><RotateCcw size={16} /></button>}
        {busy && <LoaderCircle className="spin muted-icon" size={18} />}
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {session && <p className="timer-hint">O tempo é calculado pelos horários registrados. Atualizar a página não reinicia a sessão.</p>}
    </section>
  );
}
