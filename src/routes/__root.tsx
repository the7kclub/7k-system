import type {ReactNode}   from "react";
import type {QueryClient} from "@tanstack/react-query";
import css                from "../styles/app.css?url";
import LoginPage          from "../pages/LoginPage";
import {AuthProvider, useAuth} from "../lib/auth";
import {
  HeadContent, Link, Outlet, Scripts, createRootRouteWithContext,
} from "@tanstack/react-router";

// ssr: false — the page is drawn in the browser. The server only answers
// server functions, so production stays light and nothing renders twice.
export const Route = createRootRouteWithContext<{queryClient: QueryClient}>()({
  ssr               : false,
  head              : () => ({
    meta  : [
      {charSet: "utf-8"},
      {name: "viewport", content: "width=device-width, initial-scale=1"},
      {title: "App"},
    ],
    links : [{rel: "stylesheet", href: css}],
  }),
  shellComponent    : Document,
  component         : () => <AuthProvider><Shell /></AuthProvider>,
  notFoundComponent : () => (
    <main>
      <p>Хуудас олдсонгүй</p>
      <Link to="/">Нүүр</Link>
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

function Shell() {
  const {user, loading, logout} = useAuth();
  if (loading) return <p>Ачааллаж байна…</p>;
  if (!user) return <LoginPage />;
  return (
    <>
      <header>
        <Link to="/">App</Link>
        <span>{user.name || user.email}</span>
        <button onClick={() => void logout()}>Гарах</button>
      </header>
      <Outlet />
    </>
  );
}
