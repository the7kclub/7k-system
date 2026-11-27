import {AnimatedSegments} from "../components/AnimatedSegments";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z}                                       from "zod";
import {useEffect, useRef, useState}           from "react";
import {useMutation, useQuery, useQueryClient}   from "@tanstack/react-query";
import {Link, createFileRoute}                   from "@tanstack/react-router";
import {joinChallenge, leaderboard, leaveChallenge, listChallenges} from "../server/community";
import type {Challenge, LeaderRow}               from "../server/types";
import {Confirm, DemoChip, toast, toastError}    from "../components/ui";
import {useAuth, useLoginGate}                   from "../lib/auth";
import {initials, parts}                         from "../lib/format";
import {ClubAbout} from "../components/ClubAbout";
import {MemberDirectory} from "../components/MemberDirectory";
import {ClubMemories} from "../components/ClubMemories";
import {MemberLink,MemberAvatar} from "../components/MemberBasics";

export const Route = createFileRoute("/community")({
  validateSearch : z.object({
    tab    : z.enum(["challenges", "leaders", "about", "members", "memories"]).optional().catch(undefined),
    q:z.string().max(120).optional().catch(undefined),
    page:z.coerce.number().int().min(1).max(10000).optional().catch(undefined),
    year:z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
    album:z.coerce.number().int().positive().optional().catch(undefined),
    photo:z.coerce.number().int().positive().optional().catch(undefined),
    period : z.enum(["month", "all"]).optional().catch(undefined),
  }),
  component      : CommunityPage,
});

function CommunityPage() {
  useSiteLanguage();
  const search = Route.useSearch();
  const tab    = search.tab ?? "challenges";
  const period = search.period ?? "month";
  const go=Route.useNavigate();

  return (
    <main className="page com">
      <div className="wrap page-head">
        <p className="label">{uiText("Хамт олон")}</p>
        <h1>{uiText("Хамтдаа гүйхэд ")}<span className="serif">{uiText("илүү")}</span> {uiText(" дулаан")}</h1>
        <p className="lead">{tab==="members"?uiText("Клубын гүйгчидтэй танилцаарай."):tab==="memories"?uiText("Хамтдаа гүйсэн өдрүүд, нэг цомогт."):tab==="about"?uiText("Бидний түүх, биднийг нэгтгэсэн гүйлт, 7K-ийн ард буй хүмүүс."):uiText("Сарын сорилтод нэгдээрэй. Барианы ширээн дээр ирцээ бүртгүүлэх бүрд километр тань өөрөө нэмэгдэнэ.")}</p>
        <AnimatedSegments className="seg com-tabs" label={uiText("Хэсэг")}>
          <Link to="/community" search={{tab: "challenges", period}}
            activeOptions={{exact:true,explicitUndefined:true}}
            aria-current={tab === "challenges" ? "page" : undefined}>{uiText("Сорилтууд")}</Link>
          <Link to="/community" search={{tab: "leaders", period}}
            activeOptions={{exact:true,explicitUndefined:true}}
            aria-current={tab === "leaders" ? "page" : undefined}>{uiText("Тэргүүлэгчид")}</Link>
          <Link to="/community" search={{tab:"about",period}}
            activeOptions={{exact:true,explicitUndefined:true}}
            aria-current={tab==="about"?"page":undefined}>{uiText("Бидний тухай")}</Link>
          <Link to="/community" search={{tab:"members"}} activeOptions={{exact:true,explicitUndefined:true}} aria-current={tab==="members"?"page":undefined}>{uiText("Гишүүд")}</Link>
          <Link to="/community" search={{tab:"memories"}} activeOptions={{exact:true,explicitUndefined:true}} aria-current={tab==="memories"?"page":undefined}>{uiText("Дурсамж")}</Link>
        </AnimatedSegments>
      </div>
      {tab==="members"?<MemberDirectory q={search.q??""} page={search.page??1} onQuery={q=>void go({search:p=>({...p,q:q||undefined,page:undefined}),replace:true,resetScroll:false})}/>:tab==="memories"?<ClubMemories search={search} onChange={change=>void go({search:p=>({...p,album:change.album,photo:change.photo,year:change.year}),resetScroll:false})}/>:tab === "about" ? <ClubAbout/> : tab === "challenges" ? <Challenges /> : <Leaders period={period} />}
    </main>
  );
}

// ── challenges ───────────────────────────────────────────────────────
const THEMES = ["snow", "dawn", "ember"] as const;

function Challenges() {
  useSiteLanguage();
  const query = useQuery({queryKey: ["challenges"], queryFn: () => listChallenges()});
  useEffect(() => { if (query.error) toastError(query.error); }, [query.error]);
  const list = query.data ?? [];

  return (
    <section className="com-section" aria-label={uiText("Сорилтууд")}>
      <div className="wrap">
        {list.some((c) => c.isDemo) && <p className="com-demo"><DemoChip /></p>}
        {query.isPending ? (
          <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
        ) : list.length === 0 ? (
          <div className="empty">
            <p>{uiText("Одоогоор нээлттэй сорилт алга. Шинэ сорилт зарлагдахаар энд гарна.")}</p>
            <p className="com-empty-do"><Link className="link" to="/events" search={{view: "upcoming"}}>{uiText("Бямба гарагийн гүйлтэд бүртгүүлэх")}</Link></p>
          </div>
        ) : (
          <ul className="com-cards">
            {list.map((c, i) => <ChallengeCard key={c.id} challenge={c} theme={THEMES[i % THEMES.length]} />)}
          </ul>
        )}
        <div className="com-how">
          <p>{uiText("Километр нь таны барианы ширээн дээр ирц бүртгүүлсэн гүйлтүүдээс, сорилтын хугацаанд тоологдоно.")}</p>
          <p className="label">{uiText("Strava: идэвхгүй — холбогдоогүй")}</p>
        </div>
      </div>
    </section>
  );
}

function ChallengeCard({challenge: c, theme}: {challenge: Challenge; theme: typeof THEMES[number]}) {
  useSiteLanguage();
  const gate    = useLoginGate();
  const cache   = useQueryClient();
  const [asking, setAsking] = useState(false);
  const card    = useRef<HTMLLIElement>(null);
  const today   = todayStr();
  const ended   = c.endsOn < today;
  const waiting = c.startsOn > today;
  const pct     = c.targetKm > 0 ? Math.min(100, (c.myKm / c.targetKm) * 100) : 0;

  const refresh = () => Promise.all([
    cache.invalidateQueries({queryKey: ["challenges"]}),
    cache.invalidateQueries({queryKey: ["leaders"]}),
    cache.invalidateQueries({queryKey: ["profile"]}),
  ]);
  const join = useMutation({
    mutationFn : () => joinChallenge({data: {id: c.id}}),
    onSuccess  : async () => {
      toast(uiText("«{0}» сорилтод нэгдлээ", c.title));
      void celebrate(card.current);
      await refresh();
    },
    onError    : toastError,
  });
  const leave = useMutation({
    mutationFn : () => leaveChallenge({data: {id: c.id}}),
    onSuccess  : async () => {
      toast(uiText("Сорилтоос гарлаа"));
      await refresh();
    },
    onError    : toastError,
  });
  const busy = join.isPending || leave.isPending;

  return (
    <li ref={card} className={`com-card com-card--${theme}`}>
      <span className="com-sticker" aria-hidden="true">{c.sticker}</span>
      <p className="label com-when">
        {span(c.startsOn, c.endsOn)}
        {ended ? uiText(" · дууссан") : waiting ? uiText(" · {0}-нд эхэлнэ", short(c.startsOn)) : ""}
      </p>
      <h2 className="com-title">{c.title}</h2>
      {c.description && <p className="com-desc">{c.description}</p>}
      <dl className="com-facts">
        <div><dt className="label">{uiText("Зорилго")}</dt><dd><span className="com-num">{c.targetKm}</span> {uiText(" км")}</dd></div>
        <div><dt className="label">{uiText("Нэгдсэн")}</dt><dd><span className="com-num">{c.participants}</span> {uiText(" гүйгч нэгдсэн")}</dd></div>
      </dl>
      {c.joined && (
        <div className="com-progress">
          <div className="com-bar" role="progressbar" aria-valuemin={0} aria-valuemax={c.targetKm}
            aria-valuenow={c.myKm} aria-label={uiText("Миний явц")}>
            <i style={{width: `${pct}%`}} />
          </div>
          <p className="com-progress-text">
            <span className="com-num">{fmtKm(c.myKm)} / {c.targetKm}</span> {uiText("км")}{c.myKm >= c.targetKm && <span className="com-done"> {uiText(" · зорилгодоо хүрлээ")}</span>}
          </p>
        </div>
      )}
      <div className="com-actions">
        {c.joined ? (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setAsking(true)}>
            {uiText("Сорилтоос гарах")}</button>
        ) : (
          <button type="button" className="btn com-join" disabled={busy || ended}
            onClick={() => { if (gate()) join.mutate(); }}>
            {ended ? uiText("Сорилт дууссан") : join.isPending ? uiText("Нэгдэж байна…") : uiText("Сорилтод нэгдэх")}
          </button>
        )}
      </div>
      {asking && (
        <Confirm title={uiText("Сорилтоос гарах уу?")}
          body={uiText("Ирц тань хадгалагдана. Дараа дахин нэгдвэл километр тань буцаж тоологдоно.")}
          yes={uiText("Сорилтоос гарах")} no={uiText("Үлдэх")}
          onYes={() => { setAsking(false); leave.mutate(); }}
          onNo={() => setAsking(false)} />
      )}
    </li>
  );
}

/** A confetti burst from the card; the page never depends on it. */
async function celebrate(from: Element | null): Promise<void> {
  try {
    const {burst} = await import("../components/Confetti");
    burst(from);
  } catch {
    /* no confetti — the join still worked */
  }
}

// ── leaders ──────────────────────────────────────────────────────────
function Leaders({period}: {period: "month" | "all"}) {
  useSiteLanguage();
  const {user} = useAuth();
  const query  = useQuery({
    queryKey : ["leaders", period],
    queryFn  : () => leaderboard({data: {period}}),
  });
  useEffect(() => { if (query.error) toastError(query.error); }, [query.error]);
  const rows = query.data ?? [];

  return (
    <section className="com-section" aria-label={uiText("Тэргүүлэгчид")}>
      <div className="wrap">
        <div className="com-leaders-head">
          <AnimatedSegments className="seg" label={uiText("Хугацаа")}>
            <Link to="/community" search={{tab: "leaders", period: "month"}}
              aria-current={period === "month" ? "page" : undefined}>{uiText("Энэ сар")}</Link>
            <Link to="/community" search={{tab: "leaders", period: "all"}}
              aria-current={period === "all" ? "page" : undefined}>{uiText("Бүх цаг үе")}</Link>
          </AnimatedSegments>
          {rows.some((r) => r.isDemo) && <DemoChip />}
        </div>
        {query.isPending ? (
          <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
        ) : rows.length === 0 ? (
          <div className="empty">
            <p>{period === "month" ? uiText("Энэ сард ирц бүртгэгдээгүй байна.") : uiText("Ирц бүртгэгдээгүй байна.")} {uiText(" Эхний ирцээ бүртгүүлээд самбарт ороорой.")}</p>
            <p className="com-empty-do"><Link className="link" to="/events" search={{view: "upcoming"}}>{uiText("Гүйлтэд бүртгүүлэх")}</Link></p>
          </div>
        ) : (
          <>
            <div className="com-lb-cols label" aria-hidden="true">
              <span>№</span><span /><span>{uiText("Гүйгч")}</span><span>{uiText("Ирц")}</span><span>{uiText("Км")}</span>
            </div>
            <ol className="com-lb">
              {rows.map((r) => <LeaderLine key={`${r.rank}-${r.clubId}`} row={r} />)}
            </ol>
            {user && !rows.some((r) => r.isMe) && (
              <p className="com-lb-note muted">{uiText("Та одоогоор эхний ")}{rows.length}{uiText("-д ороогүй байна. Бямба гарагийн гүйлтэд ирж, ирцээ бүртгүүлээрэй.")}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function LeaderLine({row: r}: {row: LeaderRow}) {
  useSiteLanguage();
  const cls = ["com-lb-row", r.rank <= 3 ? "com-lb-row--top" : "", r.isMe ? "com-lb-row--me" : ""]
    .filter(Boolean).join(" ");
  return (
    <li className={cls}>
      <span className="com-rank">{r.rank}</span>
      <MemberLink clubId={r.clubId} ariaLabel={uiText("{0} · Профайл үзэх",r.name)}><MemberAvatar name={r.name} src={r.avatarUrl}/></MemberLink>
      <span className="com-who">
        <span className="com-name">
          <MemberLink clubId={r.clubId}>{r.name}</MemberLink>
          {r.isMe && <span className="com-me">{uiText("Та")}</span>}
        </span>
        <span className="com-id">{r.clubId}</span>
      </span>
      <span className="com-att"><span className="com-att-n">{r.attendance}</span> {uiText(" ирц")}</span>
      <span className="com-km"><span className="com-km-n">{fmtKm(r.km)}</span> {uiText(" км")}</span>
    </li>
  );
}

// ── helpers ──────────────────────────────────────────────────────────
const pad   = (n: number) => String(n).padStart(2, "0");
const fmtKm = (km: number) => (Number.isInteger(km) ? String(km) : km.toFixed(1));

function todayStr(): string {
  const p = parts(new Date());
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** «12-р сарын 5» */
function short(d: string): string {
  const p = parts(d);
  return uiText("{0}-р сарын {1}", p.m, p.d);
}

/** «12-р сарын 1 – 31», «12-р сарын 5 – 2027 оны 1-р сарын 23» */
function span(from: string, to: string): string {
  const a = parts(from), b = parts(to);
  if (a.y === b.y && a.m === b.m) return `${short(from)} – ${b.d}`;
  if (a.y === b.y) return `${short(from)} – ${short(to)}`;
  return uiText("{0} – {1} оны {2}", short(from), b.y, short(to));
}

const TONES = ["blue", "orange", "paper", "grey"] as const;
function avatarTone(key: string): typeof TONES[number] {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}
