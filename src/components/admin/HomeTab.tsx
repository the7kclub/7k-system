import {useState} from "react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {adminHome,saveHome} from "../../server/homepage";
import {homeSchema,HOME_GRAPHICS,HOME_TINTS,type HomeSettings,type HomeCard} from "../../lib/homepage";
import {useLanguage,translate as t} from "../../lib/i18n";
import {Confirm,Select,toast,toastError} from "../ui";
import {Field,Switch,type TabProps} from "./common";
import CardDeal from "../CardDeal";
import {homeDealCards} from "../HomeCardFace";

const graphicLabels={events:"Эвентүүд",calendar:"Календарь",community:"Хамт олон",shop:"Дэлгүүр",profile:"Профайл",none:"Дүрсгүй"};
const tintLabels={teal:"Оюу",violet:"Нил ягаан",orange:"Улбар шар"};
export default function HomeTab(props:TabProps){
  useLanguage();
  const q=useQuery({queryKey:["admin","homepage"],queryFn:()=>adminHome()});
  if(q.isPending)return <p className="skeleton">{t("Ачааллаж байна…")}</p>;
  if(q.isError)return <p className="empty">{t("Нүүр хуудсыг ачаалж чадсангүй.")} <button className="link" onClick={()=>void q.refetch()}>{t("Дахин ачаалах")}</button></p>;
  return <HomeForm {...props} initial={q.data}/>;
}
function HomeForm({initial,search,go}:{initial:{settings:HomeSettings;revision:number}}&TabProps){
  const {lang}=useLanguage(),qc=useQueryClient();
  const [d,setD]=useState(()=>structuredClone(initial.settings));
  const [saved,setSaved]=useState(initial);
  const [error,setError]=useState("");
  const [remove,setRemove]=useState<string|null>(null);
  const [preview,setPreview]=useState(0);
  const selected=d.cards.find(c=>c.id===search.edit)??d.cards[0];
  const dirty=JSON.stringify(d)!==JSON.stringify(saved.settings);
  const set=<K extends keyof HomeSettings>(key:K,value:HomeSettings[K])=>{setD(x=>({...x,[key]:value}));setError("");};
  const update=(patch:Partial<HomeCard>)=>set("cards",d.cards.map(c=>c.id===selected.id?{...c,...patch}:c));
  const save=useMutation({mutationFn:()=>saveHome({data:{settings:d,revision:saved.revision}}),onSuccess:value=>{
    setSaved(value);setD(structuredClone(value.settings));qc.setQueryData(["admin","homepage"],value);
    qc.setQueryData(["homepage"],{...value.settings,cards:value.settings.cards.filter(c=>c.enabled)});
    void qc.invalidateQueries({queryKey:["homepage"]});toast(t("Өөрчлөлтийг хадгаллаа"));
  },onError:toastError});
  const submit=()=>{
    const valid=homeSchema.safeParse(d);
    if(!valid.success){setError(valid.error.issues.some(i=>i.path[0]==="cards"&&i.message.includes("нэг картыг"))?t("Дор хаяж нэг картыг харуулна уу."):t("Талбаруудаа шалгана уу"));return;}
    setError("");save.mutate();
  };
  const move=(id:string,offset:number)=>{const list=[...d.cards],at=list.findIndex(c=>c.id===id),to=at+offset;if(to<0||to>=list.length)return;[list[at],list[to]]=[list[to],list[at]];set("cards",list);};
  const add=()=>{const id=crypto.randomUUID();set("cards",[...d.cards,{id,title:{mn:"Шинэ карт",en:"New card"},description:{mn:"Клубын шинэ хэсэг",en:"Discover the club"},href:"/events",graphic:"none",enabled:false}]);go({edit:id});};
  return <form className="adm-home-form" noValidate onSubmit={e=>{e.preventDefault();submit();}}>
    <fieldset disabled={save.isPending}>
      <legend>{t("Нүүр хуудас")}</legend>
      <Field label={t("Нүүрийн гарчиг")}><Switch label={t("Нүүрийн гарчиг")} on={d.showHeading} onChange={v=>set("showHeading",v)} yes={t("Харагдана")} no={t("Нуугдсан")}/></Field>
      {d.showHeading&&<div className="adm-home-fields">
        {(["mn","en"] as const).map(l=><Field key={l} as="label" label={t(l==="mn"?"Гарчиг · Монгол":"Гарчиг · Англи")}><input className="input" maxLength={100} required value={d.title[l]} onChange={e=>set("title",{...d.title,[l]:e.target.value})}/></Field>)}
        {(["mn","en"] as const).map(l=><Field key={l} as="label" label={t(l==="mn"?"Товч тайлбар · Монгол":"Товч тайлбар · Англи")}><input className="input" maxLength={180} required value={d.subtitle[l]} onChange={e=>set("subtitle",{...d.subtitle,[l]:e.target.value})}/></Field>)}
      </div>}
    </fieldset>
    <fieldset disabled={save.isPending}>
      <legend>{t("Картууд")}</legend>
      <div className="adm-home-cards">
        {d.cards.map((card,i)=><div className="adm-home-row" key={card.id} aria-current={card.id===selected.id?"true":undefined}>
          <button type="button" onClick={()=>go({edit:card.id})}><span>{card.title[lang]||t("Шинэ карт")}</span><small>{t("Засах")}</small></button>
          <Switch on={card.enabled} label={t("Харуулах: {0}",card.title[lang])} onChange={enabled=>set("cards",d.cards.map(c=>c.id===card.id?{...c,enabled}:c))} yes={t("Харагдана")} no={t("Нуугдсан")}/>
          <div className="adm-home-order"><button type="button" className="btn btn-quiet btn-small" disabled={i===0} aria-label={t("Дээш зөөх: {0}",card.title[lang])} onClick={()=>move(card.id,-1)}>{t("Дээш")}</button><button type="button" className="btn btn-quiet btn-small" disabled={i===d.cards.length-1} aria-label={t("Доош зөөх: {0}",card.title[lang])} onClick={()=>move(card.id,1)}>{t("Доош")}</button></div>
        </div>)}
        <button type="button" className="btn btn-quiet" disabled={d.cards.length>=8} onClick={add}>{t("Карт нэмэх")}</button>
      </div>
    </fieldset>
    <fieldset disabled={save.isPending}>
      <legend>{t("Карт засах")}</legend>
      <div className="adm-home-fields">
        {(["mn","en"] as const).map(l=><Field key={l} as="label" label={t(l==="mn"?"Картын нэр · Монгол":"Картын нэр · Англи")}><input className="input" maxLength={60} required value={selected.title[l]} onChange={e=>update({title:{...selected.title,[l]:e.target.value}})}/></Field>)}
        {(["mn","en"] as const).map(l=><Field key={l} as="label" label={t(l==="mn"?"Картын тайлбар · Монгол":"Картын тайлбар · Англи")}><input className="input" maxLength={100} required value={selected.description[l]} onChange={e=>update({description:{...selected.description,[l]:e.target.value}})}/></Field>)}
        <Field as="label" label={t("Холбоос")}><input className="input" aria-label={t("Холбоос")} aria-describedby="home-link-help" value={selected.href} maxLength={2000} placeholder="/events" onChange={e=>update({href:e.target.value})}/><small id="home-link-help">{t("Дотоод зам эсвэл https:// холбоос")}</small></Field>
        <Field label={t("Дүрс")}><Select label={t("Картын дүрс")} value={selected.graphic} options={HOME_GRAPHICS.map(value=>({value,label:t(graphicLabels[value])}))} onChange={graphic=>update({graphic})}/></Field>
      </div>
      <button className="btn btn-quiet btn-small" type="button" disabled={d.cards.length<=1} onClick={()=>setRemove(selected.id)}>{t("Карт устгах")}</button>
    </fieldset>
    <fieldset disabled={save.isPending}>
      <legend>{t("Харагдац ба хөдөлгөөн")}</legend>
      <div className="adm-home-fields">
        <Field label={t("Гэрлийн өнгө")}><Select label={t("Гэрлийн өнгө")} value={d.tint} options={HOME_TINTS.map(value=>({value,label:t(tintLabels[value])}))} onChange={v=>set("tint",v)}/></Field>
        <Field label={t("Багана")}><Select label={t("Багана")} value={d.columns} options={[2,3].map(value=>({value,label:String(value)}))} onChange={v=>set("columns",v)}/></Field>
        <Field label={t("Картын харьцаа")}><Select label={t("Картын харьцаа")} value={d.aspect} options={[{value:.5,label:"2:1"},{value:.6,label:"5:3"},{value:.75,label:"4:3"},{value:.85,label:"1:0.85"}]} onChange={v=>set("aspect",v)}/></Field>
        <Field label={t("Булангийн дугуйрал")}><Select label={t("Булангийн дугуйрал")} value={d.radius} options={[16,24,32,40].map(value=>({value,label:String(value)}))} onChange={v=>set("radius",v)}/></Field>
        <Field label={t("Хөдөлгөөн")}><Switch label={t("Картын хөдөлгөөн")} on={d.motion} onChange={v=>set("motion",v)} yes={t("Асаалттай")} no={t("Унтраалттай")}/></Field>
        <Field label={t("Нээлтийн хугацаа")}><Select label={t("Нээлтийн хугацаа")} value={d.length} options={[2,3.6,6].map(value=>({value,label:t("{0} секунд",value)}))} onChange={v=>set("length",v)}/></Field>
        <Field label={t("Картын нугаралт")}><Select label={t("Картын нугаралт")} value={d.curl} options={[{value:0,label:t("Нугаралтгүй")},{value:60,label:t("Зөөлөн")},{value:100,label:t("Дунд")},{value:140,label:t("Их")}]} onChange={v=>set("curl",v)}/></Field>
      </div>
    </fieldset>
    <section className="adm-home-preview" aria-label={t("Урьдчилан харах")}><h2>{t("Урьдчилан харах")}</h2><button type="button" className="btn btn-quiet" disabled={!d.motion} onClick={()=>setPreview(x=>x+1)}>{t("Нээлтийг тоглуулах")}</button><CardDeal key={preview} cards={homeDealCards(d,lang)} motion={d.motion&&preview>0} length={d.length} curl={d.curl} columns={d.columns} aspect={d.aspect} radius={d.radius} tint={`var(--brand-${d.tint})`}>{d.showHeading&&<><h3>{d.title[lang]}</h3><p>{d.subtitle[lang]}</p></>}</CardDeal></section>
    {error&&<p className="adm-home-error" role="alert">{error}</p>}
    <div className="adm-home-save"><button type="button" className="btn btn-quiet" disabled={save.isPending||!dirty} onClick={()=>{setD(structuredClone(saved.settings));setError("");}}>{t("Болих")}</button><button type="submit" className="btn" disabled={save.isPending||!dirty}>{save.isPending?t("Хадгалж байна…"):t("Хадгалах")}</button></div>
    {remove&&<Confirm title={t("Карт устгах")} body={t("Энэ картыг нүүр хуудаснаас хасах уу?")} yes={t("Устгах")} onNo={()=>setRemove(null)} onYes={()=>{set("cards",d.cards.filter(c=>c.id!==remove));setRemove(null);go({edit:undefined});}}/>}
  </form>;
}
