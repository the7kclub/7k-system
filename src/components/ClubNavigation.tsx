import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect, useRef, useState, type ReactNode} from "react";
import {Link, useLocation} from "@tanstack/react-router";
import {useAuth} from "../lib/auth";
import {SoftTabs, SoftTabIcon, type SoftTab} from "./SoftTabs";
import {LanguageSwitch} from "../lib/i18n";
import {SHOP_URL} from "../lib/links";

const SECTIONS = [
  {to: "/", get label(){return uiText("Нүүр");}, get note(){return uiText("Эндээс эхэлнэ");}},
  {to: "/events", get label(){return uiText("Арга хэмжээ");}, get note(){return uiText("Дараагийн гараа");}},
  {to: "/calendar", get label(){return uiText("Календарь");}, get note(){return uiText("Урагшаа төлөвлө");}},
  {to: "/community", get label(){return uiText("Хамт олон");}, get note(){return uiText("Хамтдаа илүү хол");}},
  {to: "/shop", get label(){return uiText("Дэлгүүр");}, get note(){return uiText("Замд өмсөх хувцас");}},
  {to: "/profile", get label(){return uiText("Профайл");}, get note(){return uiText("Таны гүйлтийн түүх");}},
] as const;

/** A forward-leaning 7K, cut like the markings at a starting line. */
export function ClubMark({className = ""}: {className?: string}) {
  useSiteLanguage();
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
  useSiteLanguage();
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
  {id:"/events",to:"/events",get label(){return uiText("Гүйлтүүд");},icon:"sun"},
  {id:"/calendar",to:"/calendar",get label(){return uiText("Хуанли");},icon:"calendar"},
  {id:"/community",to:"/community",get label(){return uiText("Клуб");},icon:"rings"},
  {id:"/shop",href:SHOP_URL,get label(){return uiText("Дэлгүүр");},icon:"shop"},
];

export function ClubRouteMenu() {
  useSiteLanguage();
  const {pathname}=useLocation();
  const value=pathname.startsWith("/races")?"/calendar":PRIMARY_TABS.find(s=>pathname===s.id||pathname.startsWith(s.id+"/"))?.id??"";
  return <SoftTabs tabs={PRIMARY_TABS} value={value}/>;
}

export function ClubNavigation() {
  useSiteLanguage();
  const [open, setOpen] = useState(false);
  const {href,pathname} = useLocation();
  const {user,loading}=useAuth();
  const panel = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => { if (timer.current) clearTimeout(timer.current); };
  const reveal = () => { cancelClose(); setOpen(true); };
  const hide = () => { cancelClose(); if (document.activeElement !== toggle.current && !panel.current?.contains(document.activeElement) && !panel.current?.matches(":hover") && !toggle.current?.matches(":hover")) setOpen(false); };
  useEffect(() => { cancelClose(); setOpen(false); }, [href]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    };
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !toggle.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", escape); document.removeEventListener("pointerdown", outside); };
  }, [open]);
  return <>
    <a className="club-skip" href="#club-content">{uiText("Агуулга руу очих")}</a>
    <div className="club-nav-controls">
      <Link ref={toggle} className="soft-tabs-account club-menu-trigger" to={user?"/profile":"/login"}
        search={user?undefined:{next:pathname}} role={open?undefined:"button"}
        aria-label={open?(loading?uiText("Ачааллаж байна…"):user?uiText("Миний профайл"):uiText("Нэвтрэх эсвэл бүртгүүлэх")):uiText("Цэс")}
        aria-controls="club-navigation" aria-expanded={open} aria-busy={loading} data-open={open}
        onPointerEnter={e=>{if(e.pointerType==="mouse"&&matchMedia("(hover:hover) and (pointer:fine)").matches)reveal();}}
        onPointerLeave={e=>{if(e.pointerType==="mouse")timer.current=setTimeout(hide,220);}}
        onBlur={e=>{if(!panel.current?.contains(e.relatedTarget))timer.current=setTimeout(hide,220);}}
        onKeyDown={e=>{if(e.key===" "){e.preventDefault();e.currentTarget.click();}}}
        onClick={e=>{cancelClose();if(!open||loading){e.preventDefault();reveal();}else setOpen(false);}}>
        <span className="club-menu-surface" aria-hidden="true"/>
        <span className="club-menu-lobe club-menu-lobe--first" aria-hidden="true"/>
        <span className="club-menu-lobe club-menu-lobe--second" aria-hidden="true"/>
        <span className="club-menu-face club-menu-face--closed" aria-hidden="true"><svg className="club-menu-icon" viewBox="0 0 24 24" fill="none"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>{uiText("Цэс")}</span></span>
        <span className="club-menu-face club-menu-face--account" aria-hidden="true"><span className="soft-tab-icon"><SoftTabIcon name="user"/></span><span>{loading?"…":user?uiText("Профайл"):uiText("Нэвтрэх")}</span></span>
      </Link>
    </div>
    <header id="club-navigation" ref={panel} className="club-soft-header" data-open={open} inert={!open}
      onClick={e => { if((e.target as HTMLElement).closest("a")) { cancelClose(); setOpen(false); } }}
      onPointerEnter={cancelClose} onPointerLeave={e => { if(e.pointerType === "mouse") timer.current = setTimeout(hide, 220); }}
      onBlur={e => { if(!e.currentTarget.contains(e.relatedTarget)) timer.current = setTimeout(hide, 220); }}>
      <ClubRouteMenu/>
    </header>
  </>;
}

export function ClubFooter() {
  useSiteLanguage();
  const profile = useLocation({select: location => location.pathname === "/profile"});
  return (
    <footer className="club-finish">
      {!profile && <div className="club-finish-top"><span className="club-eyebrow">{uiText("Энд бариа байхгүй.")}</span><a href="#club-content">{uiText("Дахиад эхэл ↗")}</a></div>}
      <div className="club-finish-main">
        <Link to="/" className="club-finish-mark" aria-label={uiText("7K — нүүр хуудас")}><ClubMark /></Link>
        <div className="club-finish-words"><p>{uiText("Дараагийн бямба.")}<br /><i>{uiText("Дахиад хамтдаа.")}</i></p><a href="https://www.instagram.com/the.7k.club/" target="_blank" rel="noopener">{uiText("Инстаграм ↗")}</a><a href={SHOP_URL}>{uiText("7K хувцас ↗")}</a></div>
      </div>
      <nav className="club-finish-links" aria-label={uiText("Хуудасны төгсгөлийн холбоосууд")}>
        {SECTIONS.map((s, i) => <SectionLink key={s.to} section={s}><span>{String(i + 1).padStart(2, "0")}</span>{s.label}</SectionLink>)}
      </nav>
      <div className="club-finish-base"><LanguageSwitch/><span>{uiText("Улаанбаатар · Бямба бүр 09:00")}</span><a href="https://the7k.club/" target="_blank" rel="noopener">the7k.club ↗</a><span>© {new Date().getFullYear()} 7K</span></div>
    </footer>
  );
}
