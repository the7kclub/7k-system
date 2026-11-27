import {Link} from "@tanstack/react-router";
import {useLanguage, translate as uiText} from "../lib/i18n";

// Editorial copy and portraits from the club's published brand story.
// https://www.the7k.club/brand — no calendar dates are published there.
const STORY = [
  {chapter:"Эхлэл",title:"Анхны 7 км",body:"Billy ажлаасаа гарсныхаа дараа жингээ хасах зорилгоор нэг өдөр 7 км гүйжээ. Энэ гүйлт 7K-ийн эхлэл болсон."},
  {chapter:"Дадал",title:"Дараалсан 90 өдөр",body:"90 өдөр тогтмол гүйж, бодит өөрчлөлтийг мэдэрсний дараа гүйлтийн клуб, түүнийг тойрсон хамтын орчныг бий болгох санаа төрсөн."},
  {chapter:"Нэгдэл",title:"7K клуб бий болсон нь",body:"Billy энэ санааг нь хуваалцсан Inji, Moogii нартай хамт 7K Running Club-ийг үүсгэн байгуулсан."},
] as const;
const TEAM = [
  {name:"Billy",role:"Үүсгэн байгуулагч · Бүтээлч захирал",bio:"Bnb Lab бүтээлч зөвлөх агентлагийг үүсгэн байгуулсан, технологийн бизнес эрхлэгч. 7K-ийн санааг анхны гүйлтээсээ эхлүүлсэн.",photo:"https://www.the7k.club/billy.jpg"},
  {name:"Inji",role:"Хамтран үүсгэн байгуулагч · Маркетингийн захирал",bio:"Gobi Scholars Academy, I&C Agency зэрэг бизнесийг үүсгэн байгуулж байсан бизнес эрхлэгч, гүйгч.",photo:"https://www.the7k.club/inji.jpg"},
  {name:"Moogii",role:"Хамтран үүсгэн байгуулагч · Үйл ажиллагааны захирал",bio:"7K-ийн контентын чиглэлийг хөгжүүлж, клубын өнгө төрхийг хадгалан хамт олныг өсгөхөд ажилладаг.",photo:"https://www.the7k.club/mogi.jpg"},
] as const;

export function ClubAbout() {
  useLanguage();
  return <div className="wrap com-about">
    <section className="com-story" aria-labelledby="club-history-title">
      <header className="com-story-heading"><p className="label">7K · {uiText("Бидний түүх")}</p><h2 id="club-history-title">{uiText("Анхны 7 км-ээс эхэлсэн.")}</h2><p>{uiText("Нэг хүний гүйлтээс хамт олны эхлэл хүртэл.")}</p></header>
      <ol className="com-timeline">
        {STORY.map(step=><li key={step.chapter} className="com-timeline-step"><span className="com-timeline-dot" aria-hidden="true"/><p className="label com-timeline-chapter">{uiText(step.chapter)}</p><div><h3>{uiText(step.title)}</h3><p>{uiText(step.body)}</p></div></li>)}
      </ol>
    </section>
    <section className="com-team" aria-labelledby="club-team-title">
      <header className="com-about-heading"><p className="label">{uiText("7K-ийн ард буй хүмүүс")}</p><h2 id="club-team-title">{uiText("Манай баг")}</h2></header>
      <ul className="com-team-grid">{TEAM.map(member=><li className="com-team-card" key={member.name}>
        <div className="com-team-portrait"><span aria-hidden="true">{member.name[0]}</span><img src={member.photo} alt={member.name} loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true;}}/></div>
        <div className="com-team-copy"><h3>{member.name}</h3><p className="com-team-role">{uiText(member.role)}</p><p className="com-team-bio">{uiText(member.bio)}</p></div>
      </li>)}</ul>
    </section>
    <div className="com-about-footer"><a className="rc-text-link" href="https://www.the7k.club/brand" target="_blank" rel="noopener noreferrer">{uiText("7K-ийн албан ёсны түүх")} <span aria-hidden="true">↗</span></a><Link className="rc-button" to="/events" search={{view:"upcoming"}}>{uiText("Хамтдаа гүйх")}</Link></div>
  </div>;
}
