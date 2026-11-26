import {useEffect, useState, type FormEvent} from "react";
import {useNavigate, useSearch} from "@tanstack/react-router";
import {useAuth}                from "../lib/auth";

// Sign-in and sign-up on one page; a guest sent here comes back to `next`.
export default function LoginPage() {
  const {user, login, register} = useAuth();
  const {next}   = useSearch({from: "/login"});
  const navigate = useNavigate();
  const [mode, setMode]         = useState<"login" | "register">("login");
  const [name, setName]         = useState("");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [busy, setBusy]         = useState(false);

  const back = next && next.startsWith("/") && !next.startsWith("//") ? next : "/profile";
  useEffect(() => {
    if (user) void navigate({href: back, replace: true});
  }, [user, back, navigate]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await login(email, password);
      else await register(email, password, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="signin">
      <figure>
        <img src="/img/2-laces.png" alt="Цантсан асфальтан дээр гүйлтийн гутлынхаа үдээсийг боож буй гар" />
      </figure>
      <div className="side">
        <p className="label">{mode === "login" ? "7K ID-гаараа" : "Шинэ гүйгч"}</p>
        <h1>{mode === "login" ? "Нэвтрэх" : <>7K ID <span className="serif">авах</span></>}</h1>
        <form className="form" onSubmit={onSubmit}>
          {mode === "register" && (
            <label className="field">
              <span>Нэр</span>
              <input className="input" value={name} autoComplete="name"
                placeholder="Номин Б." onChange={(e) => setName(e.target.value)} required />
            </label>
          )}
          <label className="field">
            <span>Имэйл</span>
            <input className="input" type="email" value={email} autoComplete="username"
              onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="field">
            <span>Нууц үг{mode === "register" ? " (8-аас дээш тэмдэгт)" : ""}</span>
            <input className="input" type="password" value={password}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={busy}>
            {mode === "login" ? "Нэвтрэх" : "7K ID авах"}
          </button>
        </form>
        <p className="swap">
          {mode === "login" ? "Анх удаа юу? " : "Бүртгэлтэй юу? "}
          <button type="button" className="link"
            onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }}>
            {mode === "login" ? "7K ID авах" : "Нэвтрэх"}
          </button>
        </p>
      </div>
    </main>
  );
}
