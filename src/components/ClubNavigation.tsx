import {useEffect, useRef, useState, type ReactNode} from "react";
import {Link, useLocation} from "@tanstack/react-router";
import {useAuth} from "../lib/auth";
import {SoftTabs, SoftAccountLink, type SoftTab} from "./SoftTabs";
import {SHOP_URL} from "../lib/links";

const SECTIONS = [
  {to: "/", label: "Нүүр", note: "Эндээс эхэлнэ"},
  {to: "/events", label: "Арга хэмжээ", note: "Дараагийн гараа"},
  {to: "/calendar", label: "Календарь", note: "Урагшаа төлөвлө"},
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
  const {pathname}=useLocation();
  const value=pathname.startsWith("/races")?"/calendar":PRIMARY_TABS.find(s=>pathname===s.id||pathname.startsWith(s.id+"/"))?.id??"";
  return <SoftTabs tabs={PRIMARY_TABS} value={value}/>;
}

export function ClubNavigation() {
  const [open, setOpen] = useState(false);
  const {href,pathname} = useLocation();
  const {user,loading}=useAuth();
  const panel = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => { if (timer.current) clearTimeout(timer.current); };
  const reveal = () => { cancelClose(); setOpen(true); };
  const hide = () => { cancelClose(); if (!panel.current?.contains(document.activeElement)) setOpen(false); };
  useEffect(() => { cancelClose(); setOpen(false); }, [href]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    };
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && e.target !== toggle.current) setOpen(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", escape); document.removeEventListener("pointerdown", outside); };
  }, [open]);
  return <>
    <a className="club-skip" href="#club-content">Агуулга руу очих</a>
    <div className="club-nav-edge" aria-hidden="true" onPointerEnter={e => { if(e.pointerType === "mouse" && matchMedia("(hover:hover) and (pointer:fine)").matches) reveal(); }}/>
    <div className="club-nav-controls">
    <button ref={toggle} type="button" className="club-nav-toggle" aria-controls="club-navigation" aria-expanded={open}
      onClick={() => { cancelClose(); setOpen(v => !v); }}>{open ? "Хаах" : "Цэс"}</button>
      <SoftAccountLink account={{to:user?"/profile":"/login",label:user?"Профайл":"Нэвтрэх",
        ariaLabel:user?"Миний профайл":"Нэвтрэх эсвэл бүртгүүлэх",next:pathname,loading}}/>
    </div>
    <header id="club-navigation" ref={panel} className="club-soft-header" data-open={open} inert={!open}
      onClick={e => { if((e.target as HTMLElement).closest("a")) { cancelClose(); setOpen(false); } }}
      onPointerEnter={cancelClose} onPointerLeave={e => { if(e.pointerType === "mouse") timer.current = setTimeout(hide, 220); }}
      onBlur={e => { if(!e.currentTarget.contains(e.relatedTarget)) timer.current = setTimeout(hide, 220); }}>
      <Link className="club-soft-brand" to="/" aria-label="7K — нүүр хуудас"><ClubMark/></Link>
      <ClubRouteMenu/>
    </header>
  </>;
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
