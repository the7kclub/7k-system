import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import type {ReactNode}   from "react";
import type {QueryClient} from "@tanstack/react-query";
import css                from "../styles/app.css?url";
import {LanguageSwitch} from "../lib/i18n";
import {RaceLanguage} from "../lib/races/i18n";
import {AuthProvider} from "../lib/auth";
import {Toaster}          from "../components/ui";
import {ClubNavigation, ClubFooter} from "../components/ClubNavigation";
import {
  HeadContent, Link, Outlet, Scripts, createRootRouteWithContext, useLocation,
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
      {name: "theme-color", content: "#050506"},
      {title: uiText("7K — Улаанбаатарын гүйгчдийн хамт олон")},
      {name: "description", content: uiText("7K — Улаанбаатарын гүйгчдийн хамт олон, гүйлтийн хувцасны брэнд. Бямба гараг бүр 09:00-д хамтдаа 7 км.")},
    ],
    links : [
      {rel: "preconnect", href: "https://fonts.googleapis.com"},
      {rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous"},
      {rel: "stylesheet", href: FONTS},
      {rel: "stylesheet", href: css},
    ],
  }),
  shellComponent    : Document,
  component         : () => (() => { useSiteLanguage(); return <RaceLanguage><AuthProvider><Shell /></AuthProvider></RaceLanguage>; })(),
  notFoundComponent : () => (
    <main className="page">
      <div className="wrap page-head">
        <p className="label">404</p>
        <h1>{uiText("Хуудас олдсонгүй")}</h1>
        <p className="lead"><Link className="link" to="/">{uiText("Нүүр хуудас руу буцах")}</Link></p>
      </div>
    </main>
  ),
});

function Document({children}: {children: ReactNode}) {
  useSiteLanguage();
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
  useSiteLanguage();
  const home = useLocation({select: location => location.pathname === "/"});
  const compact = useLocation({select: location => location.pathname === "/login" || (location.pathname.startsWith("/auth/strava/") || location.pathname.startsWith("/auth/google/") || location.pathname.startsWith("/auth/apple/"))});
  return (
    <>
      {!compact && <ClubNavigation />}
      <div id="club-content" tabIndex={-1}><Outlet /></div>
      {!compact && !home && <ClubFooter />}
      {compact&&<footer className="club-language-footer"><LanguageSwitch/></footer>}
      <Toaster />
    </>
  );
}
