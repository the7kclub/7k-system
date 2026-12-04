import {ServiceGraphic} from "./ServiceCard";
import {translate as t,type Language} from "../lib/i18n";
import type {HomeSettings} from "../lib/homepage";
import type {DealCard} from "./CardDeal";

export function homeDealCards(settings:HomeSettings,lang:Language,staff=false):DealCard[]{
  const cards=settings.cards.filter(c=>c.enabled).map((card,i)=>({
    id:card.id,label:card.title[lang],href:card.href,
    content:<div className="home-deal-face">
      <span className="home-deal-number">7K / {String(i+1).padStart(2,"0")}</span>
      <div className="home-deal-copy"><h2>{card.title[lang]}</h2><p>{card.description[lang]}</p></div>
      {card.graphic!=="none"&&<span className="home-deal-art"><ServiceGraphic kind={card.graphic}/></span>}
      <span className="home-deal-arrow">↗</span>
    </div>,
  }));
  if(staff)cards.push({id:"staff-admin",label:t("Удирдлага"),href:"/admin",content:<div className="home-deal-face"><span className="home-deal-number">7K / {String(cards.length+1).padStart(2,"0")}</span><div className="home-deal-copy"><h2>{t("Удирдлага")}</h2><p>{t("Клубын удирдлага")}</p></div><span className="home-deal-art"><ServiceGraphic kind="admin"/></span><span className="home-deal-arrow">↗</span></div>});
  return cards;
}
