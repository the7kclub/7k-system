import {AnimatedSegments} from "../components/AnimatedSegments";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z}                              from "zod";
import type {ReactNode}                 from "react";
import {Link, createFileRoute}          from "@tanstack/react-router";
import {useAuth}                        from "../lib/auth";
import {TABS, type AdminSearch, type Go, type Tab} from "../components/admin/common";
import EventsTab                        from "../components/admin/EventsTab";
import RosterTab                        from "../components/admin/RosterTab";
import OrdersTab                        from "../components/admin/OrdersTab";
import ProductsTab                      from "../components/admin/ProductsTab";
import RacesTab                         from "../components/admin/RacesTab";
import UsersTab                         from "../components/admin/UsersTab";
import HomeTab                          from "../components/admin/HomeTab";

// «Удирдлага» — the staff's tool. Every tab, filter and open row is in the address.

const text = z.preprocess((v) => (v == null || v === "" ? undefined : String(v)),
  z.string().max(200).optional()).catch(undefined);
const id   = z.coerce.number().int().positive().optional().catch(undefined);

const Search = z.object({
  tab    : z.enum(TABS).optional().catch(undefined),
  event  : id,
  status : z.enum(["new", "confirmed", "ready", "picked_up", "cancelled"]).optional().catch(undefined),
  year   : z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  q      : text,
  edit   : text,
});

export const Route = createFileRoute("/admin")({
  validateSearch : (raw: Record<string, unknown>): AdminSearch => Search.parse(raw),
  component      : AdminPage,
});

const LABELS: Record<Tab, string> = {
  get home(){return uiText("Нүүр хуудас");},
  get events(){return uiText("Эвентүүд");},
  get roster(){return uiText("Ирц");},
  get orders(){return uiText("Захиалга");},
  get products(){return uiText("Бараа");},
  get races(){return uiText("Уралдаан");},
  get users(){return uiText("Гүйгчид");},
};

function AdminPage() {
  useSiteLanguage();
  const {user, loading} = useAuth();
  const search          = Route.useSearch();
  const navigate        = Route.useNavigate();

  if (loading) {
    return <Frame><p className="skeleton">{uiText("Ачааллаж байна…")}</p></Frame>;
  }
  if (!user) {
    return (
      <Frame>
        <p className="adm-gate">{uiText("Удирдлагын хэсэгт нэвтэрч орно.")}</p>
        <Link className="btn" to="/login" search={{next: "/admin"}}>{uiText("Нэвтрэх")}</Link>
      </Frame>
    );
  }
  if (user.role === "user") {
    return <Frame><p className="adm-gate">{uiText("Энэ хэсэг зохион байгуулагч, админд нээлттэй.")}</p></Frame>;
  }

  const isAdmin = user.role === "admin";
  const allowed: readonly Tab[] = isAdmin ? TABS : ["events", "roster"];
  const tab: Tab = search.tab && allowed.includes(search.tab) ? search.tab : "events";

  const go: Go = (patch, opts) => void navigate({
    search  : (s: AdminSearch) => {
      const next: AdminSearch = {...s, ...patch};
      for (const k of Object.keys(next) as (keyof AdminSearch)[])
        if (next[k] === undefined || next[k] === "") delete next[k];
      return next;
    },
    replace : opts?.replace,
  });

  const props = {search: {...search, tab}, go, isAdmin, meId: user.id};
  return (
    <Frame role={isAdmin ? uiText("Админ") : uiText("Зохион байгуулагч")}>
      <AnimatedSegments className="seg adm-tabs" label={uiText("Удирдлагын хэсгүүд")}>
        {allowed.map((t) => (
          <Link key={t} to="/admin" search={{tab: t}}
            aria-current={t === tab ? "page" : undefined}>{LABELS[t]}</Link>
        ))}
      </AnimatedSegments>
      <div className="adm-body">
        {tab === "events"   && <EventsTab   {...props} />}
        {tab === "roster"   && <RosterTab   {...props} />}
        {tab === "orders"   && <OrdersTab   {...props} />}
        {tab === "products" && <ProductsTab {...props} />}
        {tab === "races"    && <RacesTab    {...props} />}
        {tab === "users"    && <UsersTab    {...props} />}
        {tab === "home"     && <HomeTab     {...props} />}
      </div>
    </Frame>
  );
}

function Frame({children, role}: {children: ReactNode; role?: string}) {
  useSiteLanguage();
  return (
    <main className="page adm">
      <div className="wrap">
        <header className="adm-head">
          <p className="label">{role ? uiText("Удирдлага · {0}", role) : uiText("Удирдлага")}</p>
          <h1>{uiText("Удирдлага")}</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
