import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { BarChart3, BookOpen, CalendarDays, ChevronLeft, Home, LogOut, Menu, Settings, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { api } from "../lib/api";

const links = [
  { to: "/", label: "Início", icon: Home, title: "Visão geral" },
  { to: "/cronograma", label: "Cronograma", icon: CalendarDays, title: "Cronograma de estudos" },
  { to: "/conteudos", label: "Conteúdos", icon: BookOpen, title: "Conteúdos do edital" },
  { to: "/estatisticas", label: "Estatísticas", icon: BarChart3, title: "Seu desempenho" },
  { to: "/configuracoes", label: "Configurações", icon: Settings, title: "Configurações" },
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const [profileError, setProfileError] = useState("");
  const location = useLocation();
  const page = links.find((item) => item.to === location.pathname)?.title ?? "SETEC Study";
  const [profileName, setProfileName] = useState("");
  const displayName = profileName || user?.display_name || user?.email?.split("@")[0] || "Estudante";

  const loadProfileName = useCallback(async () => {
    if (!user) return;
    try {
      const profile = await api.profile.get();
      setProfileName(profile.display_name);
      document.documentElement.dataset.theme = profile.theme;
      setProfileError("");
    } catch (caught) {
      setProfileError(caught instanceof Error ? caught.message : "Não foi possível carregar seu perfil.");
    }
  }, [user]);

  useEffect(() => {
    void loadProfileName();
    window.addEventListener("setec-profile-updated", loadProfileName);
    return () => window.removeEventListener("setec-profile-updated", loadProfileName);
  }, [loadProfileName]);

  async function handleSignOut() {
    setAuthError("");
    try {
      await signOut();
    } catch (caught) {
      setAuthError(caught instanceof Error ? caught.message : "Não foi possível encerrar a sessão.");
    }
  }

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="mobile-backdrop" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-mark"><BookOpen size={20} /></span>
          {!collapsed && <span>SETEC <b>Study</b></span>}
          <button className="icon-button mobile-close" aria-label="Fechar menu" onClick={() => setMobileOpen(false)}><X size={19} /></button>
        </div>
        <div className="sidebar-section-label">{!collapsed && "MENU PRINCIPAL"}</div>
        <nav className="side-nav" aria-label="Navegação principal">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"} title={collapsed ? label : undefined} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={19} strokeWidth={1.9} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {!collapsed && <div className="sidebar-plan">
          <span className="plan-icon"><BookOpenCheckIcon /></span>
          <b>Sua jornada</b>
          <p>Pequenos avanços constroem grandes resultados.</p>
        </div>}
        <div className="sidebar-bottom">
          <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expandir menu" : "Recolher menu"}><ChevronLeft size={17} /><span>{!collapsed && "Recolher menu"}</span></button>
          <div className="user-card">
            <span className="avatar">{displayName.slice(0, 1).toUpperCase()}</span>
            {!collapsed && <span className="user-info"><b>{displayName}</b><small>Estudante</small></span>}
            <button className="icon-button logout-button" title="Sair da conta" aria-label="Sair da conta" onClick={() => void handleSignOut()}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Abrir menu" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
          <div><p className="topbar-kicker">SETEC CAMPINAS · AGENTE DE SUPORTE TÉCNICO</p><h1>{page}</h1></div>
          <div className="topbar-right"><span className="today-label">{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span><span className="avatar avatar-small">{displayName.slice(0, 1).toUpperCase()}</span></div>
        </header>
        <div className="page-content">{(authError || profileError) && <div className="inline-error" role="alert">{authError || profileError}</div>}<Outlet /></div>
      </main>
    </div>
  );
}

function BookOpenCheckIcon() {
  return <BookOpen size={17} />;
}
