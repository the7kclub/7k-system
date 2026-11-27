import {useEffect, useRef, useState, type ReactNode} from "react";
import {Link, useLocation} from "@tanstack/react-router";
import {useAuth} from "../lib/auth";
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

export function ClubNavigation() {
  const {user, loading} = useAuth();
  const {pathname} = useLocation();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = SECTIONS.findIndex((s) => s.to === "/" ? pathname === "/" : pathname.startsWith(s.to));

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel || !open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.showModal();
    return () => {
      panel.close();
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <a className="club-skip" href="#club-content">Агуулга руу очих</a>
      <header className="club-corners">
        <Link className="club-bib" to="/" aria-label="7K — нүүр хуудас">
          <ClubMark />
          <span>Улаанбаатар</span>
        </Link>
        <button type="button" className="club-menu-toggle" aria-haspopup="dialog"
          aria-expanded={open} aria-controls="club-route-menu" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 40 24" aria-hidden="true"><rect x="1" y="1" width="38" height="22" rx="11" /><rect x="6" y="6" width="28" height="12" rx="6" /><path d="M20 1v10" /></svg>
          <span>Зам сонгох<small>{current >= 0 ? `${String(current + 1).padStart(2, "0")} / 07` : "7K · КЛУБ"}</small></span>
          <span className="club-menu-arrow" aria-hidden="true">↗</span>
        </button>
      </header>

      <dialog id="club-route-menu" className="club-menu" ref={dialog} aria-labelledby="club-menu-title"
        onCancel={() => setOpen(false)} onClose={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault(); last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault(); first?.focus();
          }
        }}>
        <div className="club-menu-top">
          <span className="club-eyebrow">7K · Улаанбаатар</span>
          <button className="club-close" type="button" onClick={() => setOpen(false)} autoFocus>
            Хаах <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="club-menu-body">
          <div className="club-menu-scene">
            <img src="/img/2-hero.png" alt="" />
            <ClubMark />
            <h2 id="club-menu-title">Бүгд нэг<br /><i>зам дээр.</i></h2>
            <p>Хурдаа өөрөө сонго.<br />Хамт олноо эндээс ол.</p>
            <span className="club-scene-caption">Бямба бүр · 7 км · Хамтдаа</span>
          </div>
          <nav className="club-route-menu" aria-label="Клубын хэсгүүд">
            <p className="club-eyebrow">Өөрийн замыг сонго</p>
            <ol>
              {SECTIONS.map((s, i) => (
                <li key={s.to}>
                  <SectionLink section={s} onClick={() => setOpen(false)}>
                    <span className="club-route-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <span className="club-route-name">{s.label}<small>{s.note}</small></span>
                    <span className="club-route-arrow" aria-hidden="true">↗</span>
                  </SectionLink>
                </li>
              ))}
            </ol>
            <div className="club-menu-account">
              {user ? <>
                <Link to="/profile" onClick={() => setOpen(false)}><span className="club-account-dot" />{user.clubId}<span>Миний гүйлт ↗</span></Link>
                {user.role !== "user" && <Link to="/admin" onClick={() => setOpen(false)}>Удирдлага ↗</Link>}
              </> : !loading && <Link to="/login" onClick={() => setOpen(false)}>Клубт нэвтрэх <span>7K ID авах ↗</span></Link>}
            </div>
          </nav>
        </div>
      </dialog>
    </>
  );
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
