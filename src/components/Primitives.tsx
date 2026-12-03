import type { ReactNode } from "react";
import { ArrowUpRight, CircleAlert } from "lucide-react";

export function PageIntro({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-intro"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2>{description && <p className="muted">{description}</p>}</div>{action}</div>;
}

export function MetricCard({ label, value, note, icon, tone = "purple" }: { label: string; value: string; note: string; icon: ReactNode; tone?: string }) {
  return <article className="metric-card"><div className="metric-head"><span className={`metric-icon ${tone}`}>{icon}</span><ArrowUpRight size={16} className="muted-icon" /></div><p>{label}</p><strong>{value}</strong><small>{note}</small></article>;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><CircleAlert size={20} /></span><h3>{title}</h3><p>{text}</p>{action}</div>;
}

export function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return <div className="error-state" role="alert"><b>Não foi possível carregar os dados.</b><p>{error}</p>{onRetry && <button className="button button-secondary" onClick={onRetry}>Tentar novamente</button>}</div>;
}

export function LoadingLine() {
  return <div className="loading-inline"><span className="spinner" /> Carregando dados salvos…</div>;
}
