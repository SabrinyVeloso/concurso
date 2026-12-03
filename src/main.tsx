import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AuthScreen } from "./components/AuthScreen";
import { AppShell } from "./components/AppShell";
import "./styles.css";

const DashboardPage = lazy(() => import("./pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const SchedulePage = lazy(() => import("./pages/SchedulePage").then((module) => ({ default: module.SchedulePage })));
const ContentPage = lazy(() => import("./pages/ContentPage").then((module) => ({ default: module.ContentPage })));
const StatisticsPage = lazy(() => import("./pages/StatisticsPage").then((module) => ({ default: module.StatisticsPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((module) => ({ default: module.SettingsPage })));

function ProtectedRoutes() {
  const { user, loading, recovery } = useAuth();
  if (loading) return <div className="loading-screen"><span className="spinner" /> Carregando sua área de estudos…</div>;
  if (recovery) return <AuthScreen resetMode />;
  if (!user) return <AuthScreen />;
  return (
    <Suspense fallback={<div className="loading-screen"><span className="spinner" /> Carregando página…</div>}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="/cronograma" element={<SchedulePage />} />
          <Route path="/conteudos" element={<ContentPage />} />
          <Route path="/estatisticas" element={<StatisticsPage />} />
          <Route path="/configuracoes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function Root() {
  return <AuthProvider><BrowserRouter><ProtectedRoutes /></BrowserRouter></AuthProvider>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><Root /></React.StrictMode>,
);
