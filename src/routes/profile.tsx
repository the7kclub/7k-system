import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from "zod";
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent} from "react";
import {createFileRoute, Link} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {myProfile, updateName} from "../server/profile";
import {getMember} from "../server/members";
import {MedalShowcase} from "../components/MedalShowcase";
import {myOrders} from "../server/shop";
import {cancelRsvp} from "../server/events";
import type {Achievement, EventItem, OrderStatus, Profile, Role} from "../server/types";
import {Confirm, Select, toast, toastError} from "../components/ui";
import {ClubGlyph} from "../components/ClubGlyph";
import {achievementGlyph} from "../lib/club-glyphs";
import {ProfileActionContent} from "../components/ProfileAction";
import {AnimatedSegments} from "../components/AnimatedSegments";
import {useAuth} from "../lib/auth";
import {useEventClock} from "../lib/useEventClock";
import {attendanceDay, attendanceYear} from "../lib/attendance";
import {SHOP_URL} from "../lib/links";
import {MemberAvatar} from "../components/MemberBasics";
import {StravaConnection} from "../components/StravaConnection";
import {dayMonth, fullDate, fullDay, mnt, parts, time} from "../lib/format";

const profileTabs=["overview","activity","achievements","orders","account"] as const;
export const Route = createFileRoute("/profile")({
  validateSearch:z.object({
    medal:z.coerce.number().int().positive().optional().catch(undefined),
    tab:z.enum(profileTabs).optional().catch(undefined),
    history:z.literal("all").optional().catch(undefined),
    day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>Number(value.slice(0,4))>=2000&&Number(value.slice(0,4))<=2100&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value).optional().catch(undefined),
    year:z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  }),
  component:ProfilePage,
});
const ROLE:Record<Role,string>={get user(){return uiText("Гүйгч");},get organizer(){return uiText("Зохион байгуулагч");},get admin(){return uiText("Админ");}};
const ORDER:Record<OrderStatus,string>={get new(){return uiText("Шинэ");},get confirmed(){return uiText("Баталгаажсан");},get ready(){return uiText("Авахад бэлэн");},get picked_up(){return uiText("Авсан");},get cancelled(){return uiText("Цуцлагдсан");}};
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
  const tab=search.tab==="achievements"?"overview":search.tab??(search.history||search.year||search.day?"activity":"overview");
  const tabs=[{id:"overview",label:uiText("Тойм")},{id:"activity",label:uiText("Ирц")},{id:"orders",label:uiText("Захиалга")}] as const;
  const hasShortcuts=p.upcoming.length>0||p.role!=="user";
  const copyId=async()=>{try{await navigator.clipboard.writeText(p.clubId);toast(uiText("7K ID хуулагдлаа"));}catch{toast(uiText("Хуулж чадсангүй. 7K ID-гаа сонгож хуулна уу."),"error");}};
  return <div className="wrap pro-dashboard">
    <header className="pro-dashboard-head">
      <p className="label">{uiText("Миний профайл")}</p>
      <div className="pro-identity">{tab!=="overview"&&<MemberAvatar name={p.name} src={p.avatarUrl} large/>}<div className="pro-identity-text"><h1>{p.name}</h1><div className="pro-identity-meta"><button className="pro-id-copy" onClick={()=>void copyId()} aria-label={uiText("7K ID хуулах")}>{p.clubId}<span aria-hidden="true">⧉</span></button><span>{ROLE[p.role]}</span><span>{uiText("{0} оноос гишүүн",parts(p.joinedAt).y)}</span></div></div><div className="pro-header-actions"><Link className="rc-button" to="/profile/create">{uiText("Пост / Стори")}</Link><Link className="pro-icon-action" aria-label={uiText("Гишүүний профайл")} to="/members/$clubId" params={{clubId:p.clubId}}><ProfileActionContent icon="member" label={uiText("Гишүүний профайл")}/></Link><Link className="pro-icon-action" aria-label={uiText("Хуанли")} to="/calendar"><ProfileActionContent icon="calendar" label={uiText("Хуанли")}/></Link><Link className="pro-icon-action" aria-label={uiText("Тохиргоо")} aria-current={tab==="account"?"page":undefined} to="/profile" search={{tab:"account",medal:search.medal}} resetScroll={false}><ProfileActionContent icon="settings" label={uiText("Тохиргоо")}/></Link></div></div>
    </header>
    <AnimatedSegments className="seg pro-tabs" label={uiText("Профайлын хэсгүүд")}>
      {tabs.map(item=><Link key={item.id} to="/profile" search={{medal:search.medal,tab:item.id==="overview"?undefined:item.id,history:item.id==="activity"?search.history:undefined,year:item.id==="activity"?search.year:undefined,day:item.id==="activity"?search.day:undefined}} activeOptions={{exact:true,explicitUndefined:true}} aria-current={tab===item.id?"page":undefined} resetScroll={false}>{item.label}</Link>)}
    </AnimatedSegments>
    <div key={tab} className="pro-tab-panel" id={`profile-${tab}`}>
      {tab==="overview"&&<><ProfileMedals clubId={p.clubId}/>
    <dl className="pro-stat-cards" aria-label={uiText("Гүйлтийн үзүүлэлт")}>
      <div><dt>{uiText("Нийт ирц")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{p.stats.attendanceCount}<span>{uiText("гүйлт")}</span></Link></dd><dd className="pro-stat-note">{uiText("Ирц бүртгүүлсэн гүйлт")}</dd></div>
      <div><dt>{uiText("Нийт зай")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{km(p.stats.totalKm)}<span>{uiText("км")}</span></Link></dd><dd className="pro-stat-note">{uiText("7K ирцээс тооцсон")}</dd></div>
      <div><dt>{uiText("Одоогийн цуваа")}</dt><dd><Link to="/profile" search={{tab:"activity"}} resetScroll={false}>{p.stats.streakWeeks}<span>{uiText("долоо хоног")}</span></Link></dd><dd className="pro-stat-note">{uiText("Хамгийн урт: {0} долоо хоног",p.stats.bestStreakWeeks)}</dd></div>
    </dl>
<div className={`pro-overview${hasShortcuts?" has-aside":""}`}><div className="pro-main"><Upcoming list={p.upcoming} own/><Stamps list={p.achievements}/></div>{hasShortcuts&&<aside className="pro-aside"><section className="pro-sec pro-shortcuts"><h2>{uiText("Хурдан үйлдэл")}</h2>{p.upcoming.length>0&&<Link to="/events" search={{view:"upcoming"}}>{uiText("Гүйлтэд бүртгүүлэх")}<span aria-hidden="true">↗</span></Link>}{p.role!=="user"&&<Link to="/admin">{uiText("Удирдлага")}<span aria-hidden="true">↗</span></Link>}</section></aside>}</div></>}
      {tab==="activity"&&<div className="pro-activity"><Attendance key={search.year??(search.day?Number(search.day.slice(0,4)):parts(new Date()).y)} profile={p}/></div>}
      {tab==="orders"&&<Orders/>}
      {tab==="account"&&<Account profile={p}/>}
    </div>
  </div>;
}

function ProfileMedals({clubId}:{clubId:string}){
  useSiteLanguage();const {user}=useAuth(),{medal}=Route.useSearch(),go=Route.useNavigate();
  const member=useQuery({queryKey:["member",clubId,user?.id],queryFn:()=>getMember({data:{clubId}}),enabled:!!user});
  return member.data?<><MedalShowcase name={member.data.name} avatarUrl={member.data.avatarUrl} medals={member.data.medals} own={member.data.isOwn} activeId={medal} onSelect={(id,replace)=>void go({search:prev=>({...prev,medal:id}),replace,resetScroll:false})}/>{member.isError&&<p role="alert" className="medal-load-status">{uiText("Медалиудыг шинэчилж чадсангүй.")} <button className="link" onClick={()=>void member.refetch()}>{uiText("Дахин ачаалах")}</button></p>}</>:<section className="medal-showcase"><h2>{uiText("Медалиуд")}</h2>{member.isPending?<p role="status" className="medal-load-status">{uiText("Ачааллаж байна…")}</p>:<div className="medal-load-status" role="alert"><p>{uiText("Медалиудыг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void member.refetch()}>{uiText("Дахин ачаалах")}</button></div>}</section>;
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
  </form></section><section className="pro-sec"><StravaConnection own/></section><section className="pro-sec pro-signout"><div><h2>{uiText("Бүртгэлээс гарах")}</h2><p className="muted">{uiText("Энэ төхөөрөмж дээрх нэвтрэлтийг дуусгана.")}</p></div><button className="btn btn-quiet" type="button" disabled={leaving} onClick={()=>void signOut()}>{leaving?uiText("Гарч байна…"):uiText("Гарах")}</button></section></div>;
}

function Attendance({profile:p}:{profile:Profile}){
  const {lang}=useSiteLanguage();
  const search=Route.useSearch(),navigate=Route.useNavigate();
  const currentYear=parts(new Date()).y;
  const year=search.year??(search.day?Number(search.day.slice(0,4)):currentYear);
  const years=[...new Set([currentYear,year,...p.history.map(row=>parts(row.date).y)])].sort((a,b)=>b-a);
  const {rows,byDay,cells}=attendanceYear(p.history,year);
  const selectedDay=search.day?.startsWith(`${year}-`)?search.day:undefined;
  const [inspected,setInspected]=useState<string>();
  const today=attendanceDay(new Date().toISOString());
  const detail=inspected??selectedDay;
  const scroll=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const container=scroll.current,cell=container?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(!container||!cell)return;
    const outer=container.getBoundingClientRect(),inner=cell.getBoundingClientRect();
    if(inner.left<outer.left||inner.right>outer.right)container.scrollLeft+=inner.left-outer.left-container.clientWidth/2+inner.width/2;
  },[selectedDay]);
  const label=(day:string)=>`${fullDate(day)} · ${fullDay(day).split(",")[0]} · ${uiText("{0} ирц",byDay.get(day)?.length??0)}`;
  const monthName=(day:string)=>lang==="en"?new Intl.DateTimeFormat("en",{month:"short",timeZone:"UTC"}).format(new Date(day)):uiText("{0}-р сар",Number(day.slice(5,7)));
  return <section className="pro-sec pro-heatmap" aria-labelledby="attendance-heading">
      <div className="pro-sec-head"><h2 id="attendance-heading">{uiText("Ирц")}</h2><Select label={uiText("Он")} value={String(year)} options={years.map(y=>({value:String(y),label:String(y)}))} onChange={value=>void navigate({search:prev=>({...prev,tab:"activity",year:Number(value)===currentYear?undefined:Number(value),day:undefined,history:undefined}),resetScroll:false})}/></div>
      <p className="pro-sentence">{uiText("{0} онд {1} гүйлтэд оролцсон",year,rows.length)}</p>
      <p className="pro-sentence">{uiText("Өнгөт өдрийг сонгож гүйлтээ хараарай. Зураглалыг хажуу тийш гүйлгэж болно.")}</p>
      <div className="pro-heatmap-body"><div className="pro-heatmap-weekdays" aria-hidden="true">{["Да","Мя","Лх","Пү","Ба","Бя","Ня"].map(day=><span key={day}>{uiText(day)}</span>)}</div><div ref={scroll} className="pro-heatmap-scroll" role="group" aria-label={uiText("{0} оны ирцийн зураглал",year)}>
        <div className="pro-heatmap-calendar" style={{"--heatmap-weeks":cells.length/7} as CSSProperties}>
          <div className="pro-heatmap-months" aria-hidden="true">{cells.map((day,i)=>day?.endsWith("-01")&&<span key={day} style={{gridColumn:Math.floor(i/7)+1}}>{monthName(day)}</span>)}</div>
          <div className="pro-heatmap-days" onMouseLeave={()=>setInspected(undefined)}>{cells.map((day,i)=>{
            if(!day)return <span key={i} className="pro-heatmap-blank"/>;
            const count=byDay.get(day)?.length??0;
            return count?<button type="button" key={day} className="pro-heatmap-cell" data-level={Math.min(count,3)} aria-label={label(day)} aria-pressed={day===selectedDay} onClick={()=>void navigate({search:prev=>({...prev,tab:"activity",year:year===currentYear?undefined:year,day:day===selectedDay?undefined:day,history:undefined}),resetScroll:false})} onMouseEnter={()=>setInspected(day)} onFocus={()=>setInspected(day)} onBlur={()=>setInspected(undefined)}/>:<span key={day} className="pro-heatmap-cell" data-level="0" data-future={day>today||undefined} onMouseEnter={()=>setInspected(day)} aria-hidden="true"/>;
          })}</div>
        </div>
      </div></div>
      <div className="pro-heatmap-footer"><p className="pro-heatmap-detail" aria-live="polite">{detail?label(detail):uiText("Бүртгүүлсэн ирцээр тооцно.")}</p><div className="pro-heatmap-legend" aria-label={uiText("Өнгөний тайлбар")}>{[0,1,2,3].map(n=><span key={n}><i className="pro-heatmap-cell" data-level={n}/>{n===0?uiText("Ирцгүй"):n===3?uiText("3+ ирц"):uiText("{0} ирц",n)}</span>)}</div></div>
    <History rows={rows} day={selectedDay}/>
  </section>;
}

function Stamps({list}:{list:Achievement[]}){
  useSiteLanguage();
  const earned=list.filter(a=>a.earnedAt).length;
  return <section className="pro-sec"><div className="pro-sec-head"><h2>{uiText("Амжилт")}</h2></div>
    <p className="pro-achievement-summary">{uiText("{0} амжилтаас {1}-д хүрсэн",list.length,earned)}</p>
    {!list.length?<p className="empty">{uiText("Амжилт удахгүй нэмэгдэнэ.")}</p>:<ul className="pro-stamps">{list.map(a=><li key={a.key} className={`pro-stamp${a.earnedAt?" is-earned":""}`}><span className="pro-stamp-icon" aria-hidden="true"><ClubGlyph name={achievementGlyph(a.key)}/></span><div><h3>{uiText(a.title)}</h3><p>{uiText(a.description)}</p><span className="pro-stamp-state">{a.earnedAt?`${uiText("Хүрсэн")} · ${dateOf(a.earnedAt)}`:uiText("Дараагийн зорилго")}</span></div></li>)}</ul>}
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
function History({rows:yearRows,day}: {rows:Profile["history"];day?:string}) {
  useSiteLanguage();
  const {history} = Route.useSearch();
  const filtered=day?yearRows.filter(row=>attendanceDay(row.date)===day):yearRows;
  const all  = history === "all";
  const rows = all ? filtered : filtered.slice(0, HISTORY_SHORT);
  return (
    <div className="pro-attendance-history" role="region" aria-labelledby="attendance-history">
      <div className="pro-sec-head">
        <h3 id="attendance-history">{uiText("Гүйлтүүд")}</h3>
        {day&&<Link className="link" to="/profile" search={prev=>({...prev,tab:"activity",day:undefined,history:undefined})} resetScroll={false}>{uiText("Жилийн бүх ирц")}</Link>}
      </div>
      {day&&<p className="pro-sentence">{fullDate(day)}</p>}
      {filtered.length === 0 ? (
        <div className="empty">
          <p>{uiText("Энэ хугацаанд бүртгүүлсэн ирц алга.")}</p>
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
    </div>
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
