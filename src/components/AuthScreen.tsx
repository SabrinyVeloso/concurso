import { useState } from "react";
import { ArrowRight, BookOpenCheck, LoaderCircle, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

export function AuthScreen({ resetMode = false }: { resetMode?: boolean }) {
  const { signIn, signUp, sendPasswordReset, updatePassword, error } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "recovery" | "reset">(resetMode ? "reset" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const signedIn = await signUp(name.trim(), email.trim(), password);
        setMessage(signedIn ? "Conta criada. Seu espaço de estudos está pronto." : "Cadastro realizado. Entre para continuar.");
      }
      else if (mode === "recovery") {
        await sendPasswordReset(email.trim());
        setMessage("Se houver uma conta para este e-mail, enviaremos as instruções de recuperação.");
      } else if (mode === "reset") await updatePassword(password);
      else await signIn(email.trim(), password);
    } catch {
      // The authentication provider exposes the actionable error.
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signup" ? "Crie sua conta" : mode === "recovery" ? "Recuperar senha" : mode === "reset" ? "Defina sua nova senha" : "Boas-vindas de volta";
  return (
    <main className="auth-page min-h-screen">
      <section className="auth-showcase">
        <div className="auth-brand"><span className="brand-mark"><BookOpenCheck size={23} /></span><span>SETEC <b>Study</b></span></div>
        <div className="showcase-copy">
          <span className="eyebrow"><Sparkles size={14} /> SUA ROTINA, SEU PROGRESSO</span>
          <h1>Um passo de cada vez.<br /><em>Até a sua aprovação.</em></h1>
          <p>Planeje sua preparação para a SETEC Campinas e acompanhe cada conquista com clareza.</p>
        </div>
        <div className="showcase-note"><span className="note-dot" /> Seu espaço pessoal de estudos</div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <span className="mobile-brand"><BookOpenCheck size={22} /> SETEC Study</span>
          <p className="eyebrow">PLATAFORMA DE ESTUDOS</p>
          <h2>{title}</h2>
          <p className="muted">{mode === "signup" ? "Comece a organizar sua jornada de estudos." : mode === "recovery" ? "Informe seu e-mail para receber um link seguro." : mode === "reset" ? "Escolha uma senha com pelo menos oito caracteres." : "Entre para continuar sua preparação."}</p>
          <form onSubmit={submit} className="auth-form">
            {mode === "signup" && <label>Nome de exibição<input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Como podemos chamar você?" /></label>}
            {(mode === "login" || mode === "signup" || mode === "recovery") && <label>E-mail<span className="input-icon"><Mail size={17} /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" /></span></label>}
            {mode !== "recovery" && <label>{mode === "reset" ? "Nova senha" : "Senha"}<span className="input-icon"><LockKeyhole size={17} /><input type="password" autoComplete={mode === "signup" || mode === "reset" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo de 8 caracteres" /></span></label>}
            {error && <div role="alert" className="form-alert">{error}</div>}
            {message && <div role="status" className="form-success">{message}</div>}
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <>{mode === "login" ? "Entrar na plataforma" : mode === "signup" ? "Criar minha conta" : mode === "reset" ? "Salvar nova senha" : "Enviar instruções"} <ArrowRight size={17} /></>}</button>
          </form>
          <div className="auth-links">
            {mode === "login" && <button className="text-button" onClick={() => setMode("recovery")}>Esqueci minha senha</button>}
            {mode !== "recovery" && <p>{mode === "signup" ? "Já tem uma conta?" : "Ainda não tem uma conta?"} <button className="text-button" onClick={() => setMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Entrar" : "Cadastre-se"}</button></p>}
            {mode === "recovery" && <button className="text-button" onClick={() => setMode("login")}>Voltar para o login</button>}
            {mode === "reset" && <span className="muted">Após salvar, sua conta será aberta.</span>}
          </div>
          <p className="auth-privacy">Seus dados de estudo são privados e protegidos por conta.</p>
        </div>
      </section>
    </main>
  );
}
