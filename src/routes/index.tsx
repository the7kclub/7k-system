import {ClubSocialLinks} from "../components/ClubSocialLinks";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {Link, createFileRoute} from "@tanstack/react-router";
import {z} from "zod";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {useAuth} from "../lib/auth";
import {LanguageSwitch} from "../lib/i18n";
import CardDeal from "../components/CardDeal";
import {homeDealCards} from "../components/HomeCardFace";
import {publicHome} from "../server/homepage";

// One opener per document load; internal navigation back home stays ordinary.
let homeOpened=false;

export const Route = createFileRoute("/")({
  // Older links with a selected run still resolve to the navigation home.
  validateSearch: z.object({run:z.coerce.number().int().positive().optional().catch(undefined)}),
  component: Home,
});

function Home() {
  const main=useRef<HTMLElement>(null);
  const [showIntro]=useState(()=>!homeOpened);
  useEffect(()=>{homeOpened=true;},[]);
  const {lang}=useSiteLanguage();
  const {user}=useAuth();
  const staff=!!user&&user.role!=="user";
  const q=useQuery({queryKey:["homepage"],queryFn:()=>publicHome(),staleTime:30000});
  useLayoutEffect(()=>{
    const page=main.current!;
    const cards=page.querySelector<HTMLElement>(":scope > .card-deal");
    if(!cards){page.style.removeProperty("--home-top-space");return;}
    const center=()=>{
      const css=getComputedStyle(page);
      const clearance=parseFloat(css.getPropertyValue("--nav-h"))+parseFloat(css.getPropertyValue("--s5"));
      const top=Math.max(clearance,(innerHeight-cards.getBoundingClientRect().height)/2);
      page.style.setProperty("--home-top-space",`${top}px`);
    };
    center();
    const resize=new ResizeObserver(center);resize.observe(cards);
    addEventListener("resize",center);
    return()=>{resize.disconnect();removeEventListener("resize",center);};
  },[q.status]);
  return (
    <main className="home-deal" ref={main}>
      {!q.data?.showHeading&&<h1 className="cal-sr-only">{uiText("7k клүб")}</h1>}
      {q.isPending?<div className="home-deal-loading"><p className="skeleton" role="status">{uiText("Ачааллаж байна…")}</p></div>
        :q.isError?<div className="home-deal-loading"><p>{uiText("Нүүр хуудсыг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void q.refetch()}>{uiText("Дахин ачаалах")}</button></div>
        :<CardDeal cards={homeDealCards(q.data,lang,staff)} columns={q.data.columns} aspect={q.data.aspect} radius={q.data.radius} length={q.data.length} curl={q.data.curl} motion={q.data.motion&&showIntro} tint={`var(--brand-${q.data.tint})`}>
          {q.data.showHeading&&<><h1>{q.data.title[lang]}</h1><p>{q.data.subtitle[lang]}</p></>}
        </CardDeal>}
      <div className="home-deal-next"><Link className="home-first-run" to="/first-run">{uiText("Анх удаа гүйх гэж байна уу?")} <span aria-hidden="true">→</span></Link></div>
      <div className="home-deal-bottom">
        <footer className="home-base"><LanguageSwitch/><ClubSocialLinks/><span>© {new Date().getFullYear()} {uiText("7k клүб")}</span></footer>
      </div>
    </main>
  );
}
