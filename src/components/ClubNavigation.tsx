import {useState, type ReactNode} from "react";
import {Link, useLocation} from "@tanstack/react-router";
import {useAuth} from "../lib/auth";
import {SoftTabs, type SoftIcon, type SoftTab} from "./SoftTabs";
import {RaceDialog} from "./races/RaceDialog";
import {SHOP_URL} from "../lib/links";

const SECTIONS = [
  {to: "/", label: "Нүүр", note: "Эндээс эхэлнэ"},
  {to: "/events", label: "Арга хэмжээ", note: "Дараагийн гараа"},
  {to: "/calendar", label: "Календарь", note: "Урагшаа төлөвлө"},
  {to: "/races", label: "Уралдааны хуанли", note: "Гараагаа сонго"},
  {to: "/community", label: "Хамт олон", note: "Хамтдаа илүү хол"},
  {to: "/shop", label: "Дэлгүүр", note: "Замд өмсөх хувцас"},
  {to: "/profile", label: "Профайл", note: "Таны гүйлтийн түүх"},
] as const;

/** A forward-leaning 7K, cut like the markings at a starting line. */
export function ClubMark({className = ""}: {className?: string}) {
  return (
    <svg className={`club-mark ${className}`} viewBox="0 0 128 76" fill="currentColor" aria-hidden="true">
      <path d="M8 7h49L35 62H18l17-40H2zM66 7h16l-9 23L103 7h22L87 36l18 26H85L70 41l-8 21H46z" />
      <path d="M14 70h20l-2 5H12zM43 70h20l-2 5H41zM72 70h20l-2 5H70z" />
    </svg>
  );
}

function SectionLink({section, children, onClick, className}: {
  section: typeof SECTIONS[number]; children?: ReactNode; onClick?: () => void; className?: string;
}) {
  if (section.to === "/shop") {
    return <a href={SHOP_URL} className={className} onClick={onClick}>{children ?? section.label}</a>;
  }
  return (
    <Link to={section.to} className={className} onClick={onClick}
      activeOptions={{exact: section.to === "/"}} activeProps={{"aria-current": "page"}}>
      {children ?? section.label}
    </Link>
  );
}

export function ClubRouteMenu({className=""}:{className?:string}) {
  const {user}=useAuth(),{pathname}=useLocation(),[open,setOpen]=useState(false);
  const icons:SoftIcon[]=["home","sun","calendar","pin","rings","shop","user"];
  const tabs:SoftTab[]=SECTIONS.map((s,i)=>({id:s.to,label:s.to==="/races"?"Уралдаан":s.to==="/events"?"Гүйлтүүд":s.label,icon:icons[i],...(s.to==="/shop"?{href:SHOP_URL}:{to:s.to})}));
  const value=SECTIONS.find(s=>s.to==="/"?pathname==="/":pathname===s.to||pathname.startsWith(s.to+"/"))?.to??"";
  return <><SoftTabs tabs={tabs} value={value} onAdd={()=>setOpen(true)} className={className}/>
    {open&&<RaceDialog label="Шуурхай үйлдэл" onClose={()=>setOpen(false)}><div className="club-quick-actions">
      <Link className="rc-button" to="/races/contribute" onClick={()=>setOpen(false)}>Уралдаан нэмэх ↗</Link>
      {user&&user.role!=="user"&&<><Link className="rc-button" to="/admin" search={{tab:"events",edit:"new"}} onClick={()=>setOpen(false)}>Арга хэмжээ нэмэх ↗</Link><Link className="rc-button" to="/admin" onClick={()=>setOpen(false)}>Удирдлага ↗</Link></>}
      {user?<Link className="rc-button" to="/profile" onClick={()=>setOpen(false)}>Миний 7K ↗</Link>:<Link className="rc-button" to="/login" onClick={()=>setOpen(false)}>Клубт нэвтрэх ↗</Link>}
    </div></RaceDialog>}
  </>;
}

export function ClubNavigation() {
  const {user,loading}=useAuth();
  return <><a className="club-skip" href="#club-content">Агуулга руу очих</a><header className="club-soft-header">
    <Link className="club-soft-brand" to="/" aria-label="7K — нүүр хуудас"><ClubMark/></Link>
    <ClubRouteMenu/>
    {user?<Link className="club-soft-account" to="/profile">Миний 7K ↗</Link>:!loading&&<Link className="club-soft-account" to="/login">Нэвтрэх ↗</Link>}
  </header></>;
}

export function ClubFooter() {
  return (
    <footer className="club-finish">
      <div className="club-finish-top"><span className="club-eyebrow">Энд бариа байхгүй.</span><a href="#club-content">Дахиад эхэл ↗</a></div>
      <div className="club-finish-main">
        <Link to="/" className="club-finish-mark" aria-label="7K — нүүр хуудас"><ClubMark /></Link>
        <div className="club-finish-words"><p>Дараагийн бямба.<br /><i>Дахиад хамтдаа.</i></p><a href="https://www.instagram.com/the.7k.club/" target="_blank" rel="noopener">Инстаграм ↗</a><a href={SHOP_URL}>7K хувцас ↗</a></div>
      </div>
      <nav className="club-finish-links" aria-label="Хуудасны төгсгөлийн холбоосууд">
        {SECTIONS.map((s, i) => <SectionLink key={s.to} section={s}><span>{String(i + 1).padStart(2, "0")}</span>{s.label}</SectionLink>)}
      </nav>
      <div className="club-finish-base"><span>Улаанбаатар · Бямба бүр 09:00</span><a href="https://the7k.club/" target="_blank" rel="noopener">the7k.club ↗</a><span>© {new Date().getFullYear()} 7K</span></div>
    </footer>
  );
}
