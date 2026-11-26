import {useState, type FormEvent} from "react";
import {useAuth}                  from "../lib/auth";

// Plain markup on purpose — no styling, no layout. It is restyled in the
// app's own design along with everything else.
export default function LoginPage() {
  const {login, register} = useAuth();
  const [mode, setMode]         = useState<"login" | "register">("login");
  const [name, setName]         = useState("");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [busy, setBusy]         = useState(false);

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
    <main>
      <form onSubmit={onSubmit}>
        <h1>{mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}</h1>
        {mode === "register" && (
          <label>
            Нэр
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label>
          Имэйл
          <input
            type         = "email"
            value        = {email}
            autoComplete = "username"
            onChange     = {(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Нууц үг
          <input
            type         = "password"
            value        = {password}
            autoComplete = {mode === "login"
              ? "current-password" : "new-password"}
            onChange     = {(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy}>
          {mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}
        </button>
        <button
          type    = "button"
          onClick = {() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Бүртгэл үүсгэх" : "Бүртгэлтэй юу? Нэвтрэх"}
        </button>
      </form>
    </main>
  );
}
