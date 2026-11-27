import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminEvents, deleteEvent, saveEvent} from "../../server/admin";
import type {AdminEvent, EventInput, EventKind, EventTheme} from "../../server/types";
import {Confirm, DemoChip, Select, toast, toastError} from "../ui";
import {fullDay, mnt, parts, time} from "../../lib/format";
import DateTimeField, {toIso} from "./DateTimeField";
import {Field, Sheet, Switch, isUrl, toNumber, useRefresh, type TabProps} from "./common";

export const KIND_LABEL: Record<EventKind, string> = {
  weekly : "Долоо хоног бүрийн гүйлт",
  race   : "Уралдаан",
  social : "Уулзалт",
};
const THEMES: {value: EventTheme; label: string}[] = [
  {value: "dawn",  label: "Үүр"},
  {value: "ember", label: "Гал"},
  {value: "snow",  label: "Цас"},
  {value: "night", label: "Шөнө"},
];
const STICKERS = ["🥶", "☕", "🔥", "👟", "🙌", "❄️", "🧤", "🏃", "🌅", "🎉"];

export const EVENT_KEYS = [["admin", "events"], ["admin", "roster"], ["events"], ["event"], ["races"], ["profile"]];

export default function EventsTab({search, go}: TabProps) {
  const refresh = useRefresh();
  const list    = useQuery({queryKey: ["admin", "events"], queryFn: () => adminEvents()});
  const [doomed, setDoomed] = useState<AdminEvent | null>(null);

  const remove = useMutation({
    mutationFn : (id: number) => deleteEvent({data: {id}}),
    onSuccess  : () => { toast("Арга хэмжээг устгалаа"); refresh(...EVENT_KEYS); },
    onError    : toastError,
    onSettled  : () => setDoomed(null),
  });

  const editing = search.edit === "new" ? null
    : list.data?.find((e) => String(e.id) === search.edit);

  return (
    <div className="adm-event-workspace">
      <div className="adm-bar">
        <p className="adm-count">{list.data ? `${list.data.length} арга хэмжээ` : ""}</p>
        {!search.edit && (
          <button type="button" className="btn" onClick={() => go({edit: "new"})}>Арга хэмжээ нэмэх</button>
        )}
      </div>

      {search.edit && (search.edit === "new" || editing) && (
        <EventForm key={search.edit} event={editing ?? null} onDone={() => go({edit: undefined})} />
      )}
      {search.edit && search.edit !== "new" && list.data && !editing && (
        <p className="empty">Ийм арга хэмжээ олдсонгүй. <button type="button" className="link" onClick={() => go({edit: undefined})}>Жагсаалт руу буцах</button></p>
      )}

      {list.isPending ? <p className="skeleton">Ачааллаж байна…</p>
        : list.isError ? <p className="empty">Жагсаалтыг ачаалж чадсангүй. <button type="button" className="link" onClick={() => void list.refetch()}>Дахин ачаалах</button></p>
        : list.data.length === 0 ? <p className="empty">Арга хэмжээ алга. «Арга хэмжээ нэмэх» дээр дарж эхний гүйлтээ нэмнэ үү.</p>
        : (
          <div className="adm-grid adm-grid--events" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>Огноо</span><span>Нэр</span><span>Газар</span><span className="adm-num">Ирнэ</span>
              <span>Код</span><span>Төлөв</span><span />
            </div>
            {list.data.map((e) => (
              <div className="adm-row" role="listitem" key={e.id}>
                <span data-label="Огноо" className="adm-stack">
                  <span>{fullDay(e.startsAt)}</span>
                  <time className="muted">{parts(e.startsAt).y} · {time(e.startsAt)}</time>
                </span>
                <span data-label="Нэр" className="adm-strong">
                  <span>{e.sticker} {e.title}</span>
                  {e.isDemo && <DemoChip />}
                </span>
                <span data-label="Газар" className="muted">{e.place}</span>
                <span data-label="Ирнэ" className="adm-num">
                  {e.capacity == null ? e.goingCount : `${e.goingCount}/${e.capacity}`}
                </span>
                <span data-label="Код" className="adm-mono">{e.checkinCode}</span>
                <span data-label="Төлөв">
                  <span className={`adm-pill${e.published ? " adm-pill--on" : ""}`}>{e.published ? "Нийтэлсэн" : "Ноорог"}</span>
                  <small className="muted">RSVP: {fullDay(e.rsvpClosesAt)} · {time(e.rsvpClosesAt)}</small>
                </span>
                <span className="adm-actions">
                  <Link className="btn btn-quiet btn-small" to="/events/$eventId" params={{eventId: String(e.id)}}>Урилга</Link>
                  <Link className="btn btn-quiet btn-small" to="/admin" search={{tab: "roster", event: e.id}}>Ирц</Link>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => go({edit: String(e.id)})}>Засах</button>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => setDoomed(e)}>Устгах</button>
                </span>
              </div>
            ))}
          </div>
        )}

      {doomed && (
        <Confirm title="Арга хэмжээг устгах уу?"
          body={<>«{doomed.title}» ({fullDay(doomed.startsAt)}) устана. Бүртгүүлсэн {doomed.goingCount} гүйгчийн бүртгэл, ирц, сэтгэгдэл хамт устана.</>}
          yes={remove.isPending ? "Устгаж байна…" : "Устгах"}
          onYes={() => !remove.isPending && remove.mutate(doomed.id)}
          onNo={() => setDoomed(null)} />
      )}
    </div>
  );
}

// ── the form ──────────────────────────────────────────────────────────
interface Draft {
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
    title: "Бямба гарагийн 7 км", kind: "weekly", theme: "dawn", startsAt: nextSaturday(),
    rsvpClosesAt: null, place: "", mapQuery: "", distance: "7", fee: "0", capacity: "",
    description: "", sticker: "🥶", coverUrl: "", published: true,
  };
  return {
    title: e.title, kind: e.kind, theme: e.theme, startsAt: e.startsAt,
    rsvpClosesAt: e.rsvpDeadlineCustom ? e.rsvpClosesAt : null,
    place: e.place, mapQuery: e.mapQuery, distance: String(e.distanceKm), fee: String(e.feeMnt),
    capacity: e.capacity == null ? "" : String(e.capacity), description: e.description,
    sticker: e.sticker, coverUrl: e.coverUrl ?? "", published: e.published,
  };
}

function EventForm({event, onDone}: {event: AdminEvent | null; onDone: () => void}) {
  const refresh = useRefresh();
  const [d, setD]       = useState<Draft>(() => draftOf(event));
  const [errs, setErrs] = useState<Partial<Record<keyof Draft, string>>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({...x, [k]: v}));
    if (errs[k]) setErrs((x) => ({...x, [k]: undefined}));
  };

  const save = useMutation({
    mutationFn : (input: EventInput) => saveEvent({data: input}),
    onSuccess  : () => { toast(event ? "Өөрчлөлтийг хадгаллаа" : "Арга хэмжээ нэмэгдлээ"); refresh(...EVENT_KEYS); onDone(); },
    onError    : toastError,
  });

  const submit = () => {
    const e: Partial<Record<keyof Draft, string>> = {};
    const distance = toNumber(d.distance);
    const fee      = toNumber(d.fee);
    const capacity = toNumber(d.capacity);
    if (d.rsvpClosesAt && Date.parse(d.rsvpClosesAt) > Date.parse(d.startsAt)) e.rsvpClosesAt = "Бүртгэл хаах цаг нь эхлэх цагаас хойш байж болохгүй.";
    if (!d.title.trim()) e.title = "Нэрээ бичнэ үү";
    if (!d.place.trim()) e.place = "Хаана болохыг бичнэ үү";
    if (distance == null || distance < 0 || distance > 999) e.distance = "Зайг км-ээр бичнэ үү, жишээ нь 7";
    if (fee == null || fee < 0 || !Number.isInteger(fee)) e.fee = "Төлбөрийг төгрөгөөр бичнэ үү, үнэгүй бол 0";
    if (d.capacity.trim() && (capacity == null || capacity < 1 || !Number.isInteger(capacity)))
      e.capacity = "Бүхэл тоо бичнэ үү, хязгааргүй бол хоосон үлдээнэ";
    if (d.coverUrl.trim() && !isUrl(d.coverUrl.trim())) e.coverUrl = "https://… эсвэл /img/… хэлбэрээр бичнэ үү";
    setErrs(e);
    if (Object.keys(e).length) { toast("Талбаруудаа шалгана уу", "error"); return; }
    save.mutate({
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
    <Sheet title={event ? `«${event.title}» засах` : "Шинэ арга хэмжээ"}
      onSubmit={submit} onCancel={onDone} busy={save.isPending}>
      <Field as="label" label="Нэр" error={errs.title} wide>
        <input className="input" value={d.title} onChange={(x) => set("title", x.target.value)} />
      </Field>
      <Field label="Төрөл">
        <Select label="Төрөл" value={d.kind}
          options={(Object.keys(KIND_LABEL) as EventKind[]).map((k) => ({value: k, label: KIND_LABEL[k]}))}
          onChange={(v) => set("kind", v)} />
      </Field>
      <Field label="Урилгын өнгө">
        <div className="adm-swatches" role="radiogroup" aria-label="Урилгын өнгө">
          {THEMES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={d.theme === t.value}
              className={`adm-swatch adm-swatch--${t.value}`} onClick={() => set("theme", t.value)}>
              <span aria-hidden="true">7K</span>{t.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Огноо, цаг (Улаанбаатар)" wide>
        <DateTimeField value={d.startsAt} onChange={(v) => set("startsAt", v)} />
      </Field>
      <Field label="RSVP бүртгэл хаах" error={errs.rsvpClosesAt} wide>
        <Switch on={d.rsvpClosesAt !== null} onChange={on => set("rsvpClosesAt", on ? d.startsAt : null)}
          yes="Сонгосон цагт" no="Эхлэх үед" label="Бүртгэл хаах цаг сонгох" />
        {d.rsvpClosesAt !== null && <DateTimeField value={d.rsvpClosesAt} onChange={v => set("rsvpClosesAt", v)} />}
        <p className="muted">Хугацаа дуусахад шинэ хариу авахгүй. Урилга, ирэх хүмүүсийн жагсаалт болон календарь нээлттэй үлдэнэ.</p>
      </Field>
      <Field as="label" label="Газар" error={errs.place}>
        <input className="input" value={d.place} placeholder="Үндэсний цэцэрлэгт хүрээлэнгийн гол хаалга"
          onChange={(x) => set("place", x.target.value)} />
      </Field>
      <Field as="label" label="Газрын зурагт хайх үг">
        <input className="input" value={d.mapQuery} placeholder="Хоосон бол газрын нэрээр хайна"
          onChange={(x) => set("mapQuery", x.target.value)} />
      </Field>
      <Field as="label" label="Зай, км" error={errs.distance}>
        <input className="input" inputMode="decimal" value={d.distance} onChange={(x) => set("distance", x.target.value)} />
      </Field>
      <Field as="label" label={`Төлбөр, ₮${feeNow ? ` · ${mnt(feeNow)}` : " · үнэгүй"}`} error={errs.fee}>
        <input className="input" inputMode="numeric" value={d.fee} onChange={(x) => set("fee", x.target.value)} />
      </Field>
      <Field as="label" label="Хүний тоо (хоосон бол хязгааргүй)" error={errs.capacity}>
        <input className="input" inputMode="numeric" value={d.capacity} placeholder="Хязгааргүй"
          onChange={(x) => set("capacity", x.target.value)} />
      </Field>
      <Field as="label" label="Тайлбар" wide>
        <textarea className="input" rows={4} value={d.description} onChange={(x) => set("description", x.target.value)} />
      </Field>
      <Field label="Стикер" wide>
        <div className="adm-stickers" role="radiogroup" aria-label="Стикер">
          {STICKERS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={d.sticker === s}
              aria-label={`Стикер ${s}`} className="adm-sticker" onClick={() => set("sticker", s)}>{s}</button>
          ))}
        </div>
      </Field>
      <Field as="label" label="Зургийн хаяг (заавал биш)" error={errs.coverUrl}>
        <input className="input" value={d.coverUrl} placeholder="https://… эсвэл /img/2-hero.png"
          onChange={(x) => set("coverUrl", x.target.value)} />
      </Field>
      <Field label="Нийтлэх эсэх">
        <Switch on={d.published} onChange={(v) => set("published", v)} yes="Нийтэлсэн" no="Ноорог" label="Нийтлэх эсэх" />
      </Field>
    </Sheet>
  );
}
