import type {ReactNode}   from "react";
import type {QueryClient} from "@tanstack/react-query";
import css                from "../styles/app.css?url";
import {AuthProvider, useAuth} from "../lib/auth";
import {Toaster}          from "../components/ui";
import {SHOP_URL}         from "../lib/links";
import {
  HeadContent, Link, Outlet, Scripts, createRootRouteWithContext,
} from "@tanstack/react-router";

const FONTS = "https://fonts.googleapis.com/css2?family=Commissioner:wght@400;500;600&family=Geologica:wght@200;300;400&family=JetBrains+Mono:wght@400;500&family=Literata:ital,opsz,wght@1,7..72,300;1,7..72,400&display=swap";

// ssr: false — the page is drawn in the browser. The server only answers
// server functions, so production stays light and nothing renders twice.
export const Route = createRootRouteWithContext<{queryClient: QueryClient}>()({
  ssr               : false,
  head              : () => ({
    meta  : [
      {charSet: "utf-8"},
      {name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover"},
      {name: "theme-color", content: "#101415"},
      {title: "7K — Улаанбаатарын гүйгчдийн хамт олон"},
      {name: "description", content: "7K — Улаанбаатарын гүйгчдийн хамт олон, гүйлтийн хувцасны брэнд. Бямба гараг бүр 09:00-д хамтдаа 7 км."},
    ],
    links : [
      {rel: "preconnect", href: "https://fonts.googleapis.com"},
      {rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous"},
      {rel: "stylesheet", href: FONTS},
      {rel: "stylesheet", href: css},
    ],
  }),
  shellComponent    : Document,
  component         : () => <AuthProvider><Shell /></AuthProvider>,
  notFoundComponent : () => (
    <main className="page">
      <div className="wrap page-head">
        <p className="label">404</p>
        <h1>Хуудас олдсонгүй</h1>
        <p className="lead"><Link className="link" to="/">Нүүр хуудас руу буцах</Link></p>
      </div>
    </main>
  ),
});

function Document({children}: {children: ReactNode}) {
  return (
    <html lang="mn">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// The six sections — the same words in the top nav and the phone tab bar.
const SECTIONS = [
  {to: "/", label: "Нүүр", icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />},
  {to: "/calendar", label: "Календарь", icon: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>},
  {to: "/community", label: "Хамт олон", icon: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>},
  {to: "/events", label: "Арга хэмжээ", icon: <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />},
  {to: "/shop", label: "Дэлгүүр", icon: <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />},
  {to: "/profile", label: "Профайл", icon: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>},
] as const;

function SectionLink({section, children}: {section: typeof SECTIONS[number]; children?: ReactNode}) {
  if (section.to === "/shop") {
    return <a href={SHOP_URL} aria-label={section.label}>{children ?? section.label}</a>;
  }
  return (
    <Link to={section.to} aria-label={section.label} activeOptions={{exact: section.to === "/"}}
      activeProps={{"aria-current": "page"}}>{children ?? section.label}</Link>
  );
}

function Shell() {
  const {user, loading} = useAuth();
  return (
    <>
      {/* --nav-ink: a page on a light ground may set it on <html> */}
      <header className="nav" style={{color: "var(--nav-ink, var(--ink))"}}>
        <div className="wrap">
          <Link className="brand" to="/" aria-label="7K нүүр"><b>7K</b><i>Running Club</i></Link>
          <ul>
            {SECTIONS.map((s) => (
              <li key={s.to}>
                <SectionLink section={s} />
              </li>
            ))}
          </ul>
          <div className="who">
            {user && user.role !== "user" && <Link to="/admin">Удирдлага</Link>}
            {user
              ? <Link to="/profile">{user.clubId}</Link>
              : !loading && <Link to="/login">Нэвтрэх</Link>}
          </div>
        </div>
      </header>
      <Outlet />
      <footer className="foot">
        <div className="wrap">
          <div className="cols">
            <div>
              <div className="seven">7K</div>
              <p style={{marginTop: "var(--s3)", maxWidth: "34ch"}}>Улаанбаатарын гүйгчдийн хамт олон, гүйлтийн хувцасны брэнд. Бямба бүр 09:00-д хамтдаа 7 км.</p>
            </div>
            <div>
              <h4>Хэсгүүд</h4>
              <ul>{SECTIONS.map((s) => <li key={s.to}><SectionLink section={s} /></li>)}</ul>
            </div>
            <div>
              <h4>Авах цэг</h4>
              <ul>
                <li>Хан-Уул дүүрэг, 11-р хороо</li>
                <li>Зайсангийн гудамж</li>
                <li>Даваа–Бямба 11:00–20:00</li>
                <li><a href="tel:77072026">7707-2026</a></li>
              </ul>
            </div>
            <div>
              <h4>Брэнд</h4>
              <ul>
                <li><a href="https://the7k.club/" target="_blank" rel="noopener">the7k.club</a></li>
                <li><a href="https://www.instagram.com/the.7k.club/" target="_blank" rel="noopener">Instagram</a></li>
                <li><a href={SHOP_URL}>7K хувцас</a></li>
              </ul>
            </div>
          </div>
          <div className="base">
            <span>N47°53'32.233' E106°56'15.95''</span>
            <span>2026 © 7K Running Club</span>
          </div>
        </div>
      </footer>
      <nav className="tabs" aria-label="Хэсгүүд">
        {SECTIONS.map((s) => (
          <SectionLink key={s.to} section={s}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{s.icon}</svg><span>{s.label}</span>
          </SectionLink>
        ))}
      </nav>
      <Toaster />
    </>
  );
}
