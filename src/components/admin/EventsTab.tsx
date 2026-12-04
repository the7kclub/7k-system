import {ClubGlyph} from "../ClubGlyph";
import {EVENT_GLYPHS,glyphForValue,glyphLabel} from "../../lib/club-glyphs";
import {ImagePicker} from "../MemberBasics";
import {useIsMutating} from "@tanstack/react-query";
import {EventSettings} from "./EventSettings";
import {experienceOf,type EventExperience} from "../../lib/event-options";
import {manageEvent} from "../../server/event-ecosystem";
import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminEvents, deleteEvent, saveEvent} from "../../server/admin";
import type {AdminEvent, EventInput, EventKind, EventTheme} from "../../server/types";
import {Confirm, Select, toast, toastError} from "../ui";
import {fullDay, mnt, parts, time} from "../../lib/format";
import DateTimeField, {toIso} from "./DateTimeField";
import {Field, Sheet, Switch, isUrl, toNumber, useRefresh, type TabProps} from "./common";

export const KIND_LABEL: Record<EventKind, string> = {
  get weekly(){return uiText("Долоо хоног бүрийн гүйлт");},
  get race(){return uiText("Уралдаан");},
  get social(){return uiText("Уулзалт");},
};
const THEMES: {value: EventTheme; label: string}[] = [
  {value: "dawn",  get label(){return uiText("Үүр");}},
  {value: "ember", get label(){return uiText("Гал");}},
  {value: "snow",  get label(){return uiText("Цас");}},
  {value: "night", get label(){return uiText("Шөнө");}},
];

export const EVENT_KEYS = [["admin", "events"], ["admin", "roster"], ["events"], ["event"], ["races"], ["profile"]];

export default function EventsTab({search, go}: TabProps) {
  useSiteLanguage();
  const refresh = useRefresh();
  const list    = useQuery({queryKey: ["admin", "events"], queryFn: () => adminEvents()});
  const [doomed, setDoomed] = useState<AdminEvent | null>(null);

  const remove = useMutation({
    mutationFn : (id: number) => deleteEvent({data: {id}}),
    onSuccess  : () => { toast(uiText("Эвентийг устгалаа")); refresh(...EVENT_KEYS); },
    onError    : toastError,
    onSettled  : () => setDoomed(null),
  });

  const manage=useMutation({mutationFn:(v:{id:number;action:"cancel"|"duplicate"})=>manageEvent({data:v}),onSuccess:(r,_v)=>{refresh(...EVENT_KEYS);if(_v.action==="duplicate")go({edit:String(r.id)});},onError:toastError});
  const editing = search.edit === "new" ? null
    : list.data?.find((e) => String(e.id) === search.edit);

  return (
    <div className="adm-event-workspace">
      <div className="adm-bar">
        <p className="adm-count">{list.data ? uiText("{0} эвент", list.data.length) : ""}</p>
        {!search.edit && (
          <button type="button" className="btn" onClick={() => go({edit: "new"})}>{uiText("Эвент нэмэх")}</button>
        )}
      </div>

      {search.edit && (search.edit === "new" || editing) && (
        <EventForm key={search.edit} event={editing ?? null} onDone={() => go({edit: undefined})} />
      )}
      {search.edit && search.edit !== "new" && list.data && !editing && (
        <p className="empty">{uiText("Ийм эвент олдсонгүй. ")}<button type="button" className="link" onClick={() => go({edit: undefined})}>{uiText("Жагсаалт руу буцах")}</button></p>
      )}

      {list.isPending ? <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
        : list.isError ? <p className="empty">{uiText("Жагсаалтыг ачаалж чадсангүй. ")}<button type="button" className="link" onClick={() => void list.refetch()}>{uiText("Дахин ачаалах")}</button></p>
        : list.data.length === 0 ? <p className="empty">{uiText("Эвент алга. «Эвент нэмэх» дээр дарж эхний эвентээ нэмнэ үү.")}</p>
        : (
          <div className="adm-grid adm-grid--events" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>{uiText("Огноо")}</span><span>{uiText("Нэр")}</span><span>{uiText("Газар")}</span><span className="adm-num">{uiText("Ирнэ")}</span>
              <span>{uiText("Код")}</span><span>{uiText("Төлөв")}</span><span />
            </div>
            {list.data.map((e) => (
              <div className="adm-row" role="listitem" key={e.id}>
                <span data-label={uiText("Огноо")} className="adm-stack">
                  <span>{fullDay(e.startsAt)}</span>
                  <time className="muted">{parts(e.startsAt).y} · {time(e.startsAt)}</time>
                </span>
                <span data-label={uiText("Нэр")} className="adm-strong">
                  <span className="adm-event-title"><ClubGlyph name={e.sticker}/> {e.title}</span>

                </span>
                <span data-label={uiText("Газар")} className="muted">{e.place}</span>
                <span data-label={uiText("Ирнэ")} className="adm-num">
                  {e.capacity == null ? e.goingCount : `${e.goingCount}/${e.capacity}`}
                </span>
                <span data-label={uiText("Код")} className="adm-mono">{e.checkinCode}</span>
                <span data-label={uiText("Төлөв")}>
                  <span className={`adm-pill${e.published ? " adm-pill--on" : ""}`}>{e.cancelledAt?uiText("Цуцлагдсан"):e.published ? uiText("Нийтэлсэн") : uiText("Ноорог")}</span>
                  <small className="muted">RSVP: {fullDay(e.rsvpClosesAt)} · {time(e.rsvpClosesAt)}</small>
                </span>
                <span className="adm-actions">
                  <Link className="btn btn-quiet btn-small" to="/events/$eventId" params={{eventId: String(e.id)}}>{uiText("Урилга")}</Link>
                  <Link className="btn btn-quiet btn-small" to="/admin" search={{tab: "roster", event: e.id}}>{uiText("Ирц")}</Link>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => go({edit: String(e.id)})}>{uiText("Засах")}</button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={manage.isPending} onClick={()=>manage.mutate({id:e.id,action:"duplicate"})}>{uiText("Хувилах")}</button>{!e.cancelledAt&&<button type="button" className="btn btn-quiet btn-small" onClick={() => setDoomed(e)}>{e.published?uiText("Цуцлах"):uiText("Устгах")}</button>}
                </span>
              </div>
            ))}
          </div>
        )}

      {doomed && (
        <Confirm title={doomed.published?uiText("Эвентийг цуцлах уу?"):uiText("Эвентийг устгах уу?")}
          body={doomed.published?uiText("Урилга архивт үлдэж, бүртгүүлсэн хүмүүст дотоод мэдэгдэл очно."):uiText("Ноорог болон холбогдох өгөгдөл устана.")}
          yes={doomed.published?uiText("Эвентийг цуцлах"):uiText("Устгах")}
          no={uiText("Үлдэх")}
          onYes={() => {if(doomed.published){manage.mutate({id:doomed.id,action:"cancel"});setDoomed(null);}else if(!remove.isPending)remove.mutate(doomed.id);}}
          onNo={() => setDoomed(null)} />
      )}
    </div>
  );
}

// ── the form ──────────────────────────────────────────────────────────
interface Draft {
  endsAt:string|null; experience:EventExperience;
  title: string; kind: EventKind; theme: EventTheme; startsAt: string; rsvpClosesAt: string | null;
  place: string; mapQuery: string; distance: string; fee: string; capacity: string;
  description: string; sticker: string; coverUrl: string; published: boolean;
}

/** The coming Saturday at 09:00, Ulaanbaatar. */
function nextSaturday(): string {
  const p   = parts(new Date());
  const add = ((6 - p.wd + 7) % 7) || 7;
  const d   = new Date(Date.UTC(p.y, p.m - 1, p.d + add));
  return toIso({y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: 9, min: 0});
}

function draftOf(e: AdminEvent | null): Draft {
  if (!e) return {
    title: uiText("Бямба гарагийн 7 км"), kind: "weekly", theme: "dawn", startsAt: nextSaturday(),
    rsvpClosesAt: null, place: "", mapQuery: "", distance: "7", fee: "0", capacity: "",
    description: "", sticker: "winter", coverUrl: "", published: false,endsAt:null,experience:experienceOf(),
  };
  return {
    endsAt:e.endsAt??null,experience:experienceOf(e.experience),
    title: e.title, kind: e.kind, theme: e.theme, startsAt: e.startsAt,
    rsvpClosesAt: e.rsvpDeadlineCustom ? e.rsvpClosesAt : null,
    place: e.place, mapQuery: e.mapQuery, distance: String(e.distanceKm), fee: String(e.feeMnt),
    capacity: e.capacity == null ? "" : String(e.capacity), description: e.description,
    sticker: glyphForValue(e.sticker), coverUrl: e.coverUrl ?? "", published: e.published,
  };
}

function EventForm({event, onDone}: {event: AdminEvent | null; onDone: () => void}) {
  useSiteLanguage();
  const refresh = useRefresh();
  const uploading=useIsMutating({mutationKey:["member-image-upload"]});
  const [d, setD]       = useState<Draft>(() => draftOf(event));
  const [errs, setErrs] = useState<Partial<Record<keyof Draft, string>>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({...x, [k]: v}));
    if (errs[k]) setErrs((x) => ({...x, [k]: undefined}));
  };

  const save = useMutation({
    mutationFn : (input: EventInput) => saveEvent({data: input}),
    onSuccess  : () => { toast(event ? uiText("Өөрчлөлтийг хадгаллаа") : uiText("Эвент нэмэгдлээ")); refresh(...EVENT_KEYS); onDone(); },
    onError    : toastError,
  });

  const submit = () => {
    if(uploading||save.isPending)return;
    const e: Partial<Record<keyof Draft, string>> = {};
    const distance = toNumber(d.distance);
    const fee      = toNumber(d.fee);
    const capacity = toNumber(d.capacity);
    if (d.rsvpClosesAt && Date.parse(d.rsvpClosesAt) > Date.parse(d.startsAt)) e.rsvpClosesAt = uiText("Бүртгэл хаах цаг нь эхлэх цагаас хойш байж болохгүй.");
    if (!d.title.trim()) e.title = uiText("Нэрээ бичнэ үү");
    if (!d.place.trim()) e.place = uiText("Хаана болохыг бичнэ үү");
    if (distance == null || distance < 0 || distance > 999) e.distance = uiText("Зайг км-ээр бичнэ үү, жишээ нь 7");
    if (fee == null || fee < 0 || !Number.isInteger(fee)) e.fee = uiText("Төлбөрийг төгрөгөөр бичнэ үү, үнэгүй бол 0");
    if (d.capacity.trim() && (capacity == null || capacity < 1 || !Number.isInteger(capacity)))
      e.capacity = uiText("Бүхэл тоо бичнэ үү, хязгааргүй бол хоосон үлдээнэ");
    if (d.coverUrl.trim() && !isUrl(d.coverUrl.trim())) e.coverUrl = uiText("https://… эсвэл /img/… хэлбэрээр бичнэ үү");
    setErrs(e);
    if (Object.keys(e).length) { toast(uiText("Талбаруудаа шалгана уу"), "error"); return; }
    save.mutate({
      endsAt:d.endsAt,experience:{...d.experience,distances:d.experience.distances.map(v=>v.trim()).filter(Boolean),paces:d.experience.paces.map(v=>v.trim()).filter(Boolean),questions:d.experience.questions.map(v=>v.trim()).filter(Boolean)},
      ...(event ? {id: event.id} : {}),
      title       : d.title.trim(),
      kind        : d.kind,
      theme       : d.theme,
      startsAt    : d.startsAt,
      rsvpClosesAt: d.rsvpClosesAt,
      place       : d.place.trim(),
      mapQuery    : d.mapQuery.trim() || d.place.trim(),
      distanceKm  : distance!,
      feeMnt      : fee!,
      capacity    : d.capacity.trim() ? capacity : null,
      description : d.description,
      coverUrl    : d.coverUrl.trim() || null,
      sticker     : d.sticker,
      published   : d.published,
    });
  };

  const feeNow = toNumber(d.fee);
  return (
    <Sheet title={event ? uiText("«{0}» засах", event.title) : uiText("Шинэ эвент")}
      onSubmit={submit} onCancel={onDone} busy={save.isPending||!!uploading}>
      <Field as="label" label={uiText("Нэр")} error={errs.title} wide>
        <input className="input" value={d.title} onChange={(x) => set("title", x.target.value)} />
      </Field>
      <Field label={uiText("Төрөл")}>
        <Select label={uiText("Төрөл")} value={d.kind}
          options={(Object.keys(KIND_LABEL) as EventKind[]).map((k) => ({value: k, label: KIND_LABEL[k]}))}
          onChange={(v) => set("kind", v)} />
      </Field>
      <Field label={uiText("Урилгын өнгө")}>
        <div className="adm-swatches" role="radiogroup" aria-label={uiText("Урилгын өнгө")}>
          {THEMES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={d.theme === t.value}
              className={`adm-swatch adm-swatch--${t.value}`} onClick={() => set("theme", t.value)}>
              <span aria-hidden="true">7K</span>{t.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label={uiText("Огноо, цаг (Улаанбаатар)")} wide>
        <DateTimeField value={d.startsAt} onChange={(v) => set("startsAt", v)} />
      </Field>
      <Field label={uiText("Дуусах цаг")} wide><Switch label={uiText("Дуусах цаг")} on={!!d.endsAt} onChange={on=>set("endsAt",on?new Date(Date.parse(d.startsAt)+3600000).toISOString():null)} yes={uiText("Тодорхой")} no={uiText("Тодорхойгүй")}/>{d.endsAt&&<DateTimeField value={d.endsAt} onChange={v=>set("endsAt",v)}/>}</Field>
      <EventSettings value={d.experience} onChange={v=>set("experience",v)}/>
      <Field label={uiText("RSVP бүртгэл хаах")} error={errs.rsvpClosesAt} wide>
        <Switch on={d.rsvpClosesAt !== null} onChange={on => set("rsvpClosesAt", on ? d.startsAt : null)}
          yes={uiText("Сонгосон цагт")} no={uiText("Эхлэх үед")} label={uiText("Бүртгэл хаах цаг сонгох")} />
        {d.rsvpClosesAt !== null && <DateTimeField value={d.rsvpClosesAt} onChange={v => set("rsvpClosesAt", v)} />}
        <p className="muted">{uiText("Хугацаа дуусахад шинэ хариу авахгүй. Урилга, ирэх хүмүүсийн жагсаалт болон календарь нээлттэй үлдэнэ.")}</p>
      </Field>
      <Field as="label" label={uiText("Газар")} error={errs.place}>
        <input className="input" value={d.place} placeholder={uiText("Үндэсний цэцэрлэгт хүрээлэнгийн гол хаалга")}
          onChange={(x) => set("place", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Газрын зурагт хайх үг")}>
        <input className="input" value={d.mapQuery} placeholder={uiText("Хоосон бол газрын нэрээр хайна")}
          onChange={(x) => set("mapQuery", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Зай, км")} error={errs.distance}>
        <input className="input" inputMode="decimal" value={d.distance} onChange={(x) => set("distance", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Төлбөр, ₮{0}", feeNow ? ` · ${mnt(feeNow)}` : ` · ${uiText("үнэгүй")}`)} error={errs.fee}>
        <input className="input" inputMode="numeric" value={d.fee} onChange={(x) => set("fee", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Хүний тоо (хоосон бол хязгааргүй)")} error={errs.capacity}>
        <input className="input" inputMode="numeric" value={d.capacity} placeholder={uiText("Хязгааргүй")}
          onChange={(x) => set("capacity", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Тайлбар")} wide>
        <textarea className="input" rows={4} value={d.description} onChange={(x) => set("description", x.target.value)} />
      </Field>
      <Field label={uiText("Дүрс")} wide>
        <div className="adm-stickers" role="radiogroup" aria-label={uiText("Дүрс")}>
          {EVENT_GLYPHS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={d.sticker === s}
              aria-label={uiText(glyphLabel(s))} className="adm-sticker" onClick={() => set("sticker", s)}><ClubGlyph name={s}/><span>{uiText(glyphLabel(s))}</span></button>
          ))}
        </div>
      </Field>
      <Field label={uiText("Урилгын зураг")} error={errs.coverUrl} wide>
        <ImagePicker purpose="event" label={uiText("Урилгын зураг")} value={d.coverUrl.startsWith("/media/")?{assetId:d.coverUrl.slice(7),imageUrl:d.coverUrl}:{imageUrl:d.coverUrl}} onChange={v=>set("coverUrl",v.imageUrl??"")}/>
      </Field>
      <Field label={uiText("Нийтлэх эсэх")}>
        <Switch on={d.published} onChange={(v) => set("published", v)} yes={uiText("Нийтэлсэн")} no={uiText("Ноорог")} label={uiText("Нийтлэх эсэх")} />
      </Field>
    </Sheet>
  );
}
