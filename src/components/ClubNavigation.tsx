import {type ReactNode} from "react";
import {Link, useLocation} from "@tanstack/react-router";
import {useAuth} from "../lib/auth";
import {SoftTabs, type SoftTab} from "./SoftTabs";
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

const PRIMARY_TABS: SoftTab[] = [
  {id:"/events",to:"/events",label:"Гүйлтүүд",icon:"sun"},
  {id:"/calendar",to:"/calendar",label:"Хуанли",icon:"calendar"},
  {id:"/community",to:"/community",label:"Клуб",icon:"rings"},
  {id:"/shop",href:SHOP_URL,label:"Дэлгүүр",icon:"shop"},
];

export function ClubRouteMenu() {
  const {user,loading}=useAuth(),{pathname}=useLocation();
  const value=pathname.startsWith("/races")?"/calendar":PRIMARY_TABS.find(s=>pathname===s.id||pathname.startsWith(s.id+"/"))?.id??"";
  return <SoftTabs tabs={PRIMARY_TABS} value={value} account={{
    to:user?"/profile":"/login", label:user?"Профайл":"Нэвтрэх",
    ariaLabel:user?"Миний профайл":"Нэвтрэх эсвэл бүртгүүлэх", next:pathname, loading,
  }}/>;
}

export function ClubNavigation() {
  return <><a className="club-skip" href="#club-content">Агуулга руу очих</a><header className="club-soft-header">
    <Link className="club-soft-brand" to="/" aria-label="7K — нүүр хуудас"><ClubMark/></Link>
    <ClubRouteMenu/>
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
