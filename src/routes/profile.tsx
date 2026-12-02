import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from "zod";
import {useEffect, useState, type FormEvent} from "react";
import {createFileRoute, Link} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {myProfile, updateName} from "../server/profile";
import {getMember} from "../server/members";
import {MedalShowcase} from "../components/MedalShowcase";
import {myOrders} from "../server/shop";
import {cancelRsvp} from "../server/events";
import type {Achievement, EventItem, OrderStatus, Profile, Role, WeekDot} from "../server/types";
import {Confirm, Select, toast, toastError} from "../components/ui";
import {ProfileActionContent} from "../components/ProfileAction";
import {AnimatedSegments} from "../components/AnimatedSegments";
import {useAuth} from "../lib/auth";
import {useEventClock} from "../lib/useEventClock";
import {SHOP_URL} from "../lib/links";
import {MemberAvatar} from "../components/MemberBasics";
import {StravaConnection} from "../components/StravaConnection";
import {dayMonth, fullDay, mnt, parts, shortDay, time} from "../lib/format";

const profileTabs=["overview","activity","achievements","orders","account"] as const;
export const Route = createFileRoute("/profile")({
  validateSearch:z.object({
    medal:z.coerce.number().int().positive().optional().catch(undefined),
    tab:z.enum(profileTabs).optional().catch(undefined),
    history:z.literal("all").optional().catch(undefined),
    year:z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  }),
  component:ProfilePage,
});
const ROLE:Record<Role,string>={get user(){return uiText("Гүйгч");},get organizer(){return uiText("Зохион байгуулагч");},get admin(){return uiText("Админ");}};
const ORDER:Record<OrderStatus,string>={get new(){return uiText("Шинэ");},get confirmed(){return uiText("Баталгаажсан");},get ready(){return uiText("Авахад бэлэн");},get picked_up(){return uiText("Авсан");},get cancelled(){return uiText("Цуцлагдсан");}};
const STAMP:Record<string,string>={"first-7k":"👟",ten:"🔟","twenty-five":"⭐","streak-4":"📅",winter:"🥶",race:"🏅"};
const HISTORY_SHORT=10;
const km=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:1});
const dateOf=(iso:string)=>parts(iso).y===parts(new Date()).y?dayMonth(iso):uiText("{0} оны {1}",parts(iso).y,dayMonth(iso));

function ProfilePage(){
  useSiteLanguage();
  const {user,loading}=useAuth();
  const cache=useQueryClient();
  const profile=useQuery({queryKey:["profile",user?.id],queryFn:()=>myProfile(),enabled:!!user});
  // A failed profile request may mean the cached sign-in has expired.
  // Recheck the session instead of leaving that person on a generic error.
  useEffect(()=>{
    if(profile.isError)void cache.invalidateQueries({queryKey:["me"]});
  },[cache,profile.isError,profile.errorUpdatedAt]);
  if(!loading&&!user)return <main className="page pro-page"><section className="wrap pro-guest">
    <p className="label">7K · {uiText("Миний профайл")}</p><h1>{uiText("Таны гүйлт, нэг дор.")}</h1>
    <p>{uiText("Нэвтэрч бүртгэл, ирцийн түүх, амжилт болон тохиргоогоо удирдаарай.")}</p>
    <div className="pro-guest-actions"><Link className="btn" to="/login" search={{next:"/profile"}}>{uiText("Нэвтрэх")}</Link><Link className="btn btn-quiet" to="/login" search={{next:"/profile",mode:"register"}}>{uiText("Бүртгүүлэх")}</Link></div>
    <Link className="rc-text-link" to="/calendar">{uiText("Календарь нээх ↗")}</Link>
  </section></main>;
  return <main className="page pro-page">
    {loading||profile.isPending?<div className="wrap pro-loading" role="status"><p>{uiText("Профайлыг ачаалж байна…")}</p><div className="pro-loading-cards" aria-hidden="true"><span/><span/><span/></div></div>
      :!profile.data?<section className="wrap empty"><h1>{uiText("Профайл ачаалж чадсангүй.")}</h1><button className="btn btn-quiet pro-retry" disabled={profile.isFetching} onClick={()=>void profile.refetch()}>{profile.isFetching?uiText("Ачааллаж байна…"):uiText("Дахин ачаалах")}</button></section>
      :<>{profile.isError&&<div className="wrap pro-refresh-notice" role="alert"><p>{uiText("Профайлыг шинэчилж чадсангүй. Өмнө ачаалсан мэдээллийг харуулж байна.")}</p><button className="btn btn-quiet" disabled={profile.isFetching} onClick={()=>void profile.refetch()}>{profile.isFetching?uiText("Ачааллаж байна…"):uiText("Дахин ачаалах")}</button></div>}<ProfileView key={user?.id} profile={profile.data}/></>}
  </main>;
}

function ProfileView({profile:p}:{profile:Profile}){
  useSiteLanguage();
  const search=Route.useSearch();
  const tab=search.tab??(search.history?"activity":"overview");
  const tabs=[{id:"overview",label:uiText("Тойм")},{id:"activity",label:uiText("Ирц")},{id:"achievements",label:uiText("Амжилт")},{id:"orders",label:uiText("Захиалга")},{id:"account",label:uiText("Тохиргоо")}] as const;
  const copyId=async()=>{try{await navigator.clipboard.writeText(p.clubId);toast(uiText("7K ID хуулагдлаа"));}catch{toast(uiText("Хуулж чадсангүй. 7K ID-гаа сонгож хуулна уу."),"error");}};
  return <div className="wrap pro-dashboard">
    <header className="pro-dashboard-head">
      <p className="label">{uiText("Миний профайл")}</p>
      <div className="pro-identity"><MemberAvatar name={p.name} src={p.avatarUrl} large/><div className="pro-identity-text"><h1>{p.name}</h1><div className="pro-identity-meta"><button className="pro-id-copy" onClick={()=>void copyId()} aria-label={uiText("7K ID хуулах")}>{p.clubId}<span aria-hidden="true">⧉</span></button><span>{ROLE[p.role]}</span><span>{uiText("{0} оноос гишүүн",parts(p.joinedAt).y)}</span></div></div><div className="pro-header-actions"><Link className="rc-button" to="/profile/create">{uiText("Пост / Стори")}</Link><Link className="pro-icon-action" aria-label={uiText("Гишүүний профайл")} to="/members/$clubId" params={{clubId:p.clubId}}><ProfileActionContent icon="member" label={uiText("Гишүүний профайл")}/></Link><Link className="pro-icon-action" aria-label={uiText("Хуанли")} to="/calendar"><ProfileActionContent icon="calendar" label={uiText("Хуанли")}/></Link><Link className="pro-icon-action" aria-label={uiText("Тохиргоо")} to="/profile" search={{tab:"account"}} resetScroll={false}><ProfileActionContent icon="settings" label={uiText("Тохиргоо")}/></Link></div></div>
    </header>
    {tab==="overview"&&<ProfileMedals clubId={p.clubId}/>}
    <dl className="pro-stat-cards" aria-label={uiText("Гүйлтийн үзүүлэлт")}>
      <div><dt>{uiText("Нийт ирц")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{p.stats.attendanceCount}<span>{uiText("гүйлт")}</span></Link></dd><dd className="pro-stat-note">{uiText("Ирц бүртгүүлсэн гүйлт")}</dd></div>
      <div><dt>{uiText("Нийт зай")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{km(p.stats.totalKm)}<span>{uiText("км")}</span></Link></dd><dd className="pro-stat-note">{uiText("7K ирцээс тооцсон")}</dd></div>
      <div><dt>{uiText("Одоогийн цуваа")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{p.stats.streakWeeks}<span>{uiText("долоо хоног")}</span></Link></dd><dd className="pro-stat-note">{uiText("Хамгийн урт: {0} долоо хоног",p.stats.bestStreakWeeks)}</dd></div>
    </dl>
    <AnimatedSegments className="seg pro-tabs" label={uiText("Профайлын хэсгүүд")}>
      {tabs.map(item=><Link key={item.id} to="/profile" search={{medal:search.medal,tab:item.id==="overview"?undefined:item.id,history:item.id==="activity"?search.history:undefined,year:item.id==="activity"?search.year:undefined}} activeOptions={{exact:true,explicitUndefined:true}} aria-current={tab===item.id?"page":undefined} resetScroll={false}>{item.label}</Link>)}
    </AnimatedSegments>
    <div key={tab} className="pro-tab-panel" id={`profile-${tab}`}>
      {tab==="overview"&&<div className="pro-overview"><div className="pro-main"><Upcoming list={p.upcoming} own/><Weeks profile={p}/></div><aside className="pro-aside"><section className="pro-sec pro-shortcuts"><h2>{uiText("Хурдан үйлдэл")}</h2><Link to="/events" search={{view:"upcoming"}}>{uiText("Гүйлтэд бүртгүүлэх")}<span aria-hidden="true">↗</span></Link><Link to="/calendar">{uiText("Гараагаа төлөвлөх")}<span aria-hidden="true">↗</span></Link><Link to="/profile" search={{tab:"account"}} resetScroll={false}>{uiText("Бүртгэлээ удирдах")}<span aria-hidden="true">↗</span></Link>{p.role!=="user"&&<Link to="/admin">{uiText("Удирдлага")}<span aria-hidden="true">↗</span></Link>}</section><Stamps list={p.achievements} limit={3}/></aside></div>}
      {tab==="activity"&&<div className="pro-activity"><History profile={p}/><Weeks profile={p}/></div>}
      {tab==="achievements"&&<><Stamps list={p.achievements}/><Link className="btn btn-quiet" to="/members/$clubId" params={{clubId:p.clubId}} search={{section:"medals"}}>{uiText("Медалиуд")}</Link></>}
      {tab==="orders"&&<Orders/>}
      {tab==="account"&&<Account profile={p}/>}
    </div>
  </div>;
}

function ProfileMedals({clubId}:{clubId:string}){
  useSiteLanguage();const {user}=useAuth(),{medal}=Route.useSearch(),go=Route.useNavigate();
  const member=useQuery({queryKey:["member",clubId,user?.id],queryFn:()=>getMember({data:{clubId}}),enabled:!!user});
  return member.data?<><MedalShowcase medals={member.data.medals} own={member.data.isOwn} activeId={medal} onSelect={(id,replace)=>void go({search:prev=>({...prev,medal:id}),replace,resetScroll:false})}/>{member.isError&&<p role="alert" className="medal-load-status">{uiText("Медалиудыг шинэчилж чадсангүй.")} <button className="link" onClick={()=>void member.refetch()}>{uiText("Дахин ачаалах")}</button></p>}</>:<section className="medal-showcase"><h2>{uiText("Медалиуд")}</h2>{member.isPending?<p role="status" className="medal-load-status">{uiText("Ачааллаж байна…")}</p>:<div className="medal-load-status" role="alert"><p>{uiText("Медалиудыг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void member.refetch()}>{uiText("Дахин ачаалах")}</button></div>}</section>;
}

function Account({profile:p}:{profile:Profile}){
  useSiteLanguage();
  const {user,logout}=useAuth(),cache=useQueryClient(),navigate=Route.useNavigate();
  const [name,setName]=useState(p.name),[leaving,setLeaving]=useState(false);
  const save=useMutation({mutationFn:()=>updateName({data:{name:name.trim()}}),onSuccess:async updated=>{cache.setQueryData(["me"],updated);await Promise.all([cache.invalidateQueries({queryKey:["profile"]}),cache.invalidateQueries({queryKey:["member"]}),cache.invalidateQueries({queryKey:["members"]}),cache.invalidateQueries({queryKey:["leaders"]}),cache.invalidateQueries({queryKey:["event"]})]);toast(uiText("Нэр хадгалагдлаа"));},onError:toastError});
  const submit=(e:FormEvent)=>{e.preventDefault();if(name.trim()&&name.trim()!==p.name&&!save.isPending)save.mutate();};
  const signOut=async()=>{setLeaving(true);try{await logout();await navigate({to:"/"});}catch(e){toastError(e);setLeaving(false);}};
  return <div className="pro-account"><section className="pro-sec"><div className="pro-sec-head"><h2>{uiText("Хувийн мэдээлэл")}</h2></div><form className="pro-settings-form" onSubmit={submit} aria-busy={save.isPending}>
    <label className="field"><span>{uiText("Нэр")}</span><input className="input" name="name" autoComplete="name" value={name} maxLength={200} required onChange={e=>setName(e.target.value)}/></label>
    <label className="field"><span>{uiText("Имэйл")}</span><input className="input" type="email" autoComplete="email" value={user?.email??""} readOnly/><small className="muted">{uiText("Нэвтрэхэд ашигладаг имэйл хаяг.")}</small></label>
    <div className="pro-save-row"><button className="btn" type="submit" disabled={save.isPending||!name.trim()||name.trim()===p.name}>{save.isPending?uiText("Хадгалж байна…"):uiText("Хадгалах")}</button>{name!==p.name&&<button className="btn btn-quiet" type="button" disabled={save.isPending} onClick={()=>setName(p.name)}>{uiText("Болих")}</button>}</div>
  </form></section><section className="pro-sec"><h2>{uiText("Гишүүдэд харагдах мэдээлэл")}</h2><p className="muted">{uiText("Зураг, нийгмийн холбоос, медалиа гишүүний профайлаас засна.")}</p><Link className="btn btn-quiet" to="/members/$clubId" params={{clubId:p.clubId}}>{uiText("Гишүүний профайл")}</Link></section><section className="pro-sec"><StravaConnection own/></section><section className="pro-sec pro-signout"><div><h2>{uiText("Бүртгэлээс гарах")}</h2><p className="muted">{uiText("Энэ төхөөрөмж дээрх нэвтрэлтийг дуусгана.")}</p></div><button className="btn btn-quiet" type="button" disabled={leaving} onClick={()=>void signOut()}>{leaving?uiText("Гарч байна…"):uiText("Гарах")}</button></section></div>;
}

function Weeks({profile:p}:{profile:Profile}){
  useSiteLanguage();
  const word=(w:WeekDot)=>w.state==="came"?uiText("Ирсэн"):w.state==="missed"?uiText("Ирээгүй"):uiText("Дараагийн гүйлт");
  return <section className="pro-sec pro-weeks"><div className="pro-sec-head"><h2>{uiText("Сүүлийн 12 бямба")}</h2></div>
    <p className="pro-sentence">{p.stats.attendanceCount?uiText("Долоо хоног бүрийн оролцоогоо эндээс хараарай."):uiText("Эхний гүйлтэд ирээд ирцээ бүртгүүлээрэй.")}</p>
    <ol className="pro-dots">{p.weeks.map((w,i)=><li key={w.date} className={`pro-week pro-week--${w.state}`} aria-label={`${fullDay(w.date)} · ${word(w)}`}><span className="pro-week-dot" aria-hidden="true">{w.state==="came"?"✓":""}</span><small className="pro-week-date" aria-hidden="true">{i===0||i===p.weeks.length-1?shortDay(w.date):""}</small></li>)}</ol>
    <div className="pro-week-legend"><span><i className="pro-legend-came"/>{uiText("Ирсэн")}</span><span><i className="pro-legend-missed"/>{uiText("Ирээгүй")}</span><span><i className="pro-legend-next"/>{uiText("Дараагийн гүйлт")}</span></div>
  </section>;
}

function Stamps({list,limit}:{list:Achievement[];limit?:number}){
  useSiteLanguage();
  const earned=list.filter(a=>a.earnedAt).length;
  const shown=limit?[...list].sort((a,b)=>Number(!!b.earnedAt)-Number(!!a.earnedAt)).slice(0,limit):list;
  return <section className="pro-sec"><div className="pro-sec-head"><h2>{uiText("Амжилт")}</h2></div>
    <p className="pro-achievement-summary">{uiText("{0} амжилтаас {1}-д хүрсэн",list.length,earned)}</p>
    {!list.length?<p className="empty">{uiText("Амжилт удахгүй нэмэгдэнэ.")}</p>:<ul className="pro-stamps">{shown.map(a=><li key={a.key} className={`pro-stamp${a.earnedAt?" is-earned":""}`}><span className="pro-stamp-icon" aria-hidden="true">{STAMP[a.key]??"✦"}</span><div><h3>{uiText(a.title)}</h3><p>{uiText(a.description)}</p><span className="pro-stamp-state">{a.earnedAt?`${uiText("Хүрсэн")} · ${dateOf(a.earnedAt)}`:uiText("Дараагийн зорилго")}</span></div></li>)}</ul>}
    {limit&&<Link className="rc-text-link pro-more" to="/profile" search={{tab:"achievements"}} resetScroll={false}>{uiText("Бүх амжилтыг харах")}</Link>}
  </section>;
}

// ── 5: events I am going to ──────────────────────────────────────────
function Upcoming({list, own}: {list: EventItem[]; own: boolean}) {
  useSiteLanguage();
  const now=useEventClock();
  const cache = useQueryClient();
  const [asking, setAsking] = useState<EventItem | null>(null);
  const cancel = useMutation({
    mutationFn: (eventId: number) => cancelRsvp({data: {eventId}}),
    onSuccess: async () => {
      setAsking(null);
      toast(uiText("Бүртгэл цуцлагдлаа"));
      await Promise.all([
        cache.invalidateQueries({queryKey: ["profile"]}),
        cache.invalidateQueries({queryKey: ["events"]}),
      ]);
    },
    onError: (e) => { setAsking(null); toastError(e); },
  });

  const status = (e: EventItem) =>
    e.cancelledAt ? uiText("Цуцлагдсан") : e.my?.status === "pending" ? uiText("Зөвшөөрөл хүлээж байна") : e.my?.status === "waitlist"
      ? uiText("Хүлээлгийн жагсаалтад{0}", e.my.waitlistPosition ? ` · #${e.my.waitlistPosition}` : "")
      : e.my?.status === "maybe" ? uiText("Магадгүй") : uiText("Явна");

  return (
    <section className="pro-sec" aria-label={uiText("Миний бүртгэл")}>
      <div className="pro-sec-head"><h2>{uiText("Миний бүртгэл")}</h2></div>
      {list.length === 0 ? (
        <div className="empty">
          <p>{uiText("Ирэх гүйлтэд бүртгүүлээгүй байна.")}</p>
          <Link to="/events" search={{view: "upcoming"}} className="btn">{uiText("Ирэх эвентүүдийг харах")}</Link>
        </div>
      ) : (
        <ul className="rows pro-rows">
          {list.map((e) => (
            <li key={e.id} className="pro-up">
              <p className="pro-when">
                <span>{fullDay(e.startsAt)}</span>
                <span className="muted num">{time(e.startsAt)}</span>
              </p>
              <div>
                <Link to="/events/$eventId" params={{eventId: String(e.id)}} className="pro-title">{e.title}</Link>
                <p className="muted pro-small">{e.place} · {status(e)}</p>
              </div>
              <div className="pro-up-actions">
                {own&&!e.cancelledAt&&e.my?.status==="going"&&!e.my.checkedIn&&now>=Date.parse(e.startsAt)-3600000&&now<=Date.parse(e.startsAt)+14400000&&<Link className="btn btn-small" to="/events/$eventId" params={{eventId:String(e.id)}}>{uiText("Ирц бүртгүүлэх")}</Link>}
                {own&&<button type="button" className="btn btn-quiet btn-small" disabled={cancel.isPending||now>=Date.parse(e.startsAt)} onClick={()=>setAsking(e)}>{uiText("Бүртгэл цуцлах")}</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {asking && (
        <Confirm
          title={uiText("Бүртгэлээ цуцлах уу?")}
          body={<>{asking.title}, {fullDay(asking.startsAt)} {time(asking.startsAt)}{uiText(". Суудал тань хүлээлгийн жагсаалтын дараагийн гүйгчид шилжинэ.")}</>}
          yes={cancel.isPending ? uiText("Цуцалж байна…") : uiText("Бүртгэл цуцлах")}
          onYes={() => { if (!cancel.isPending) cancel.mutate(asking.id); }}
          onNo={() => setAsking(null)} />
      )}
    </section>
  );
}

// ── 6: attendance history ────────────────────────────────────────────
function History({profile: p}: {profile: Profile}) {
  useSiteLanguage();
  const {history,year} = Route.useSearch();
  const navigate=Route.useNavigate();
  const filtered=year?p.history.filter(row=>parts(row.date).y===year):p.history;
  const years=[...new Set(p.history.map(row=>parts(row.date).y))].sort((a,b)=>b-a);
  const all  = history === "all";
  const rows = all ? filtered : filtered.slice(0, HISTORY_SHORT);
  return (
    <section className="pro-sec" aria-label={uiText("Ирцийн түүх")}>
      <div className="pro-sec-head">
        <h2>{uiText("Ирцийн түүх")}</h2>
        <Select label={uiText("Он")} value={year?String(year):"all"} options={[{value:"all",label:uiText("Бүх цаг үе")},...years.map(y=>({value:String(y),label:String(y)}))]} onChange={value=>void navigate({search:prev=>({...prev,year:value==="all"?undefined:Number(value),history:undefined}),resetScroll:false})}/>
      </div>
      {filtered.length === 0 ? (
        <div className="empty">
          <p>{uiText("Эхний ирц тань энд бичигдэнэ.")}</p>
          <Link to="/events" search={{view: "upcoming"}} className="link">{uiText("Ирэх эвентүүдийг харах")}</Link>
        </div>
      ) : (
        <>
          <ul className="rows pro-rows">
            {rows.map((r) => (
              <li key={`${r.eventId}-${r.date}`} className="pro-hist">
                <span className="num">{dateOf(r.date)}</span>
                <Link className="pro-title" to="/events/$eventId" params={{eventId:String(r.eventId)}}>{r.title}</Link>
                <span className="num pro-km">{km(r.distanceKm)} {uiText(" км")}</span>
              </li>
            ))}
          </ul>
          {filtered.length > HISTORY_SHORT && (
            <Link to="/profile" search={prev=>({...prev,tab:"activity",history:all?undefined:"all"})} resetScroll={false} className="link pro-more">
              {all ? uiText("Сүүлийн 10-ыг харах") : uiText("Бүгдийг харах · {0}", filtered.length)}
            </Link>
          )}
        </>
      )}
    </section>
  );
}

// ── 7: my orders ─────────────────────────────────────────────────────
function Orders() {
  useSiteLanguage();
  const orders = useQuery({queryKey: ["orders"], queryFn: () => myOrders()});
  useEffect(() => { if (orders.error) toastError(orders.error); }, [orders.error]);
  const list = orders.data ?? [];
  return (
    <section className="pro-sec" aria-label={uiText("Захиалга")}>
      <div className="pro-sec-head"><h2>{uiText("Захиалга")}</h2></div>
      {orders.isPending ? (
        <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
      ) : orders.isError ? <div className="empty"><p>{uiText("Захиалгыг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void orders.refetch()}>{uiText("Дахин ачаалах")}</button></div> : list.length === 0 ? (
        <div className="empty">
          <p>{uiText("Захиалга алга.")}</p>
          <a href={SHOP_URL} className="link">{uiText("7K хувцас үзэх")}</a>
        </div>
      ) : (
        <ul className="rows pro-rows">
          {list.map((o) => (
            <li key={o.id} className="pro-order">
              <Link className="pro-code pro-title" to="/shop" search={{order:o.code}}>{o.code}</Link>
              <span className="pro-order-what">
                <span>{o.items.map((i) => `${i.name}${i.size ? ` · ${i.size}` : ""}${i.qty > 1 ? ` × ${i.qty}` : ""}`).join(", ")}</span>
                <span className="muted pro-small">{dateOf(o.createdAt)}</span>
              </span>
              <span className="pro-status" data-status={o.status}>{ORDER[o.status]}</span>
              <span className="num pro-total">{mnt(o.totalMnt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
