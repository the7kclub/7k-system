import {useMemo, useState} from "react";
import {Link, useNavigate, useSearch} from "@tanstack/react-router";
import {WarpCarousel, useReducedMotion, type WarpCard} from "./WarpCarousel";
import {DemoChip} from "./ui";
import {dayMonth, fee, fullDay, time, weekday} from "../lib/format";
import type {EventItem} from "../server/types";

const KIND = {weekly:"Клубын гүйлт",race:"Уралдаан",social:"Уулзалт"};
const PALETTE = {
  dawn:["--warp-blue-1","--warp-blue-2","--warp-blue-3","--warp-blue-2"],
  ember:["--warp-ember-1","--warp-ember-2","--warp-ember-3","--warp-ember-1"],
  snow:["--warp-ice-1","--warp-ice-2","--warp-ice-3","--warp-ice-1"],
  night:["--warp-night-1","--warp-night-2","--warp-night-3","--warp-night-1"],
};

export function EventsWarp({events: allEvents, pending, failed}: {events: EventItem[]; pending: boolean; failed: boolean}) {
  const events = useMemo(()=>allEvents.slice(0,4),[allEvents]);
  const {run} = useSearch({from:"/"});
  const navigate = useNavigate({from:"/"});
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [explicitPlay, setExplicitPlay] = useState(false);
  const reduced = useReducedMotion();
  const index = Math.max(0, events.findIndex(e=>e.id===run));
  const selected = events[index];
  const cards = useMemo<WarpCard[]>(()=>events.map(e=>({
    title:`${weekday(e.startsAt)} · ${time(e.startsAt)}\n${dayMonth(e.startsAt)}`,
    value:String(e.distanceKm),unit:"км",
    footer:`${e.isDemo?"Жишээ өгөгдөл · ":""}${KIND[e.kind]}`,
    mesh:PALETTE[e.theme],numeral:["--ink","--warp-numeral"],
    accent:"--warp-numeral",glow:PALETTE[e.theme][2],
    detail:e.theme==="ember"?"wave":e.theme==="snow"?"cross":"ring",
  })),[events]);
  const select=(next:number)=>{
    if(events.length<2)return;
    const i=((next%events.length)+events.length)%events.length;
    void navigate({search:prev=>({...prev,run:events[i].id}),replace:true,resetScroll:false});
  };
  return (
    <section className="home-warp" id="next-runs" aria-labelledby="home-warp-title"
      onMouseEnter={()=>{setHovered(true);setExplicitPlay(false);}} onMouseLeave={()=>setHovered(false)}
      onFocusCapture={e=>{setFocused(true);if(!(e.target as HTMLElement).closest(".home-warp-play"))setExplicitPlay(false);}}
      onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}>
      <div className="wrap home-warp-heading">
        <div><p className="label">Дараагийн гараа · 7K</p><h2 id="home-warp-title">Өөрийн <i>хэмнэлээр.</i></h2></div>
        <p>Зам бүр өөр.<br /> Хамт гүйх хүмүүс энд бий.</p>
      </div>
      {pending ? <p className="wrap home-warp-empty" role="status">Гүйлтүүдийг ачааллаж байна…</p>
        : failed ? <div className="wrap home-warp-empty"><p>Гүйлтүүдийг ачаалж чадсангүй.</p><Link to="/events" className="link">Арга хэмжээг нээх ↗</Link></div>
        : !selected ? <div className="wrap home-warp-empty"><p>Дараагийн гүйлт удахгүй зарлагдана.</p><Link to="/calendar" className="link">Календарь нээх ↗</Link></div>
        : <>
          <div className="home-warp-ring">
            <WarpCarousel cards={cards} index={index} onIndexChange={select}
              autoplay={playing&&(explicitPlay||(!hovered&&!focused))&&!reduced&&events.length>1} interval={6} />
          </div>
          <div className="wrap">
            <div className="home-warp-controls" role="group" aria-label="Гүйлтийн карт шилжүүлэх">
              <span className="home-warp-hint">Хажуу тийш чирж үзээрэй</span>
              <div className="home-warp-paging">
                <button type="button" onClick={()=>select(index-1)} disabled={events.length<2}>← Өмнөх</button>
                <span aria-label={`${events.length} гүйлтийн ${index+1} дахь карт`}>{String(index+1).padStart(2,"0")} / {String(events.length).padStart(2,"0")}</span>
                <button type="button" onClick={()=>select(index+1)} disabled={events.length<2}>Дараах →</button>
              </div>
              {!reduced&&events.length>1&&<button className="home-warp-play" type="button" onClick={()=>{setExplicitPlay(!playing);setPlaying(!playing);}} aria-pressed={playing}>
                {playing?"Ⅱ Зогсоох":"▷ Эргүүлэх"}
              </button>}
            </div>
            <article className="home-warp-selected" aria-label="Сонгосон гүйлт">
              <div><p className="label">{KIND[selected.kind]} {selected.isDemo&&<DemoChip />}</p><h3>{selected.title}</h3><p>{fullDay(selected.startsAt)} · {time(selected.startsAt)}<br />{selected.place} · {fee(selected.feeMnt)}</p></div>
              <Link className="link home-warp-invite" to="/events/$eventId" params={{eventId:String(selected.id)}}>Урилга нээх ↗</Link>
            </article>
          </div>
        </>}
      <div className="wrap home-warp-calendar"><Link to="/events" className="link">Бүх арга хэмжээ ↗</Link><Link to="/calendar" className="link">Жилийн календарь ↗</Link></div>
    </section>
  );
}
