import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminEvents, adminRaces, deleteRace, saveRace} from "../../server/admin";
import type {RaceInput, RaceItem} from "../../server/types";
import {Confirm, DemoChip, Select, toast, toastError} from "../ui";
import {dayMonth, fullDay, monthTitle, parts, shortDay} from "../../lib/format";
import {DateSelects} from "./DateTimeField";
import {Field, Sheet, Switch, useRefresh, type TabProps} from "./common";

const KEYS = [["admin", "races"], ["races"]];
const pad  = (n: number) => String(n).padStart(2, "0");

const raceDate = (r: RaceItem) => {
  const [y, m] = r.date.split("-").map(Number);
  return r.dateApprox ? monthTitle(y, m) : `${y} · ${fullDay(r.date)}`;
};

export default function RacesTab({search, go}: TabProps) {
  const refresh = useRefresh();
  const now     = parts(new Date()).y;
  const year    = search.year ?? now;
  const years   = Array.from(new Set([now - 1, now, now + 1, now + 2, year])).sort((a, b) => a - b);
  const list    = useQuery({queryKey: ["admin", "races", year], queryFn: () => adminRaces({data: {year}})});
  const [doomed, setDoomed] = useState<RaceItem | null>(null);

  const remove = useMutation({
    mutationFn : (id: number) => deleteRace({data: {id}}),
    onSuccess  : () => { toast("Уралдааныг календараас хаслаа"); refresh(...KEYS); },
    onError    : toastError,
    onSettled  : () => setDoomed(null),
  });

  const editing = search.edit === "new" ? null : list.data?.find((r) => String(r.id) === search.edit);

  return (
    <>
      <div className="adm-bar">
        <nav className="seg adm-filter" aria-label="Он">
          {years.map((y) => (
            <Link key={y} to="/admin" search={{tab: "races", year: y === now ? undefined : y}}
              aria-current={y === year ? "page" : undefined}>{y}</Link>
          ))}
        </nav>
        {!search.edit && <button type="button" className="btn" onClick={() => go({edit: "new"})}>Уралдаан нэмэх</button>}
      </div>

      {search.edit && (search.edit === "new" || editing) && (
        <RaceForm key={search.edit} race={editing ?? null} year={year} onDone={() => go({edit: undefined})} />
      )}
      {search.edit && search.edit !== "new" && list.data && !editing && (
        <p className="empty">Энэ онд ийм уралдаан алга. <button type="button" className="link" onClick={() => go({edit: undefined})}>Жагсаалт руу буцах</button></p>
      )}

      {list.isPending ? <p className="skeleton">Ачааллаж байна…</p>
        : list.isError ? <p className="empty">Уралдаануудыг ачаалж чадсангүй. <button type="button" className="link" onClick={() => void list.refetch()}>Дахин ачаалах</button></p>
        : list.data.length === 0 ? <p className="empty">{year} онд уралдаан нэмээгүй байна. «Уралдаан нэмэх» дээр дарж календарт оруулна уу.</p>
        : (
          <div className="adm-grid adm-grid--races" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>Огноо</span><span>Нэр</span><span>Газар</span><span>Зай</span><span>Зохион байгуулагч</span><span />
            </div>
            {list.data.map((r) => (
              <div className="adm-row" role="listitem" key={r.id}>
                <span data-label="Огноо">{raceDate(r)}</span>
                <span data-label="Нэр" className="adm-strong">
                  <span>{r.title}</span>
                  {r.is7k && <span className="adm-pill adm-pill--on">7K</span>}
                  {r.isDemo && <DemoChip />}
                </span>
                <span data-label="Газар" className="muted">{r.place || "—"}</span>
                <span data-label="Зай">{r.distances || "—"}</span>
                <span data-label="Зохион байгуулагч" className="adm-stack">
                  <span>{r.organizer || "—"}</span>
                  {r.url && <a className="link adm-ellipsis" href={r.url} target="_blank" rel="noopener noreferrer">Цахим хуудас</a>}
                </span>
                <span className="adm-actions">
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => go({edit: String(r.id)})}>Засах</button>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => setDoomed(r)}>Устгах</button>
                </span>
              </div>
            ))}
          </div>
        )}

      {doomed && (
        <Confirm title="Уралдааныг устгах уу?"
          body={<>«{doomed.title}» ({raceDate(doomed)}) календараас хасагдана. Холбосон гүйлт өөрөө үлдэнэ.</>}
          yes={remove.isPending ? "Устгаж байна…" : "Устгах"}
          onYes={() => !remove.isPending && remove.mutate(doomed.id)}
          onNo={() => setDoomed(null)} />
      )}
    </>
  );
}

interface Draft {
  title: string; y: number; m: number; d: number; approx: boolean;
  place: string; distances: string; organizer: string; url: string;
  is7k: boolean; eventId: number | null;
}

function RaceForm({race, year, onDone}: {race: RaceItem | null; year: number; onDone: () => void}) {
  const refresh = useRefresh();
  const events  = useQuery({queryKey: ["admin", "events"], queryFn: () => adminEvents()});
  const [d, setD] = useState<Draft>(() => {
    if (!race) return {
      title: "", y: year, m: parts(new Date()).m, d: 1, approx: false,
      place: "", distances: "", organizer: "", url: "", is7k: false, eventId: null,
    };
    const [y, m, dd] = race.date.split("-").map(Number);
    return {
      title: race.title, y, m, d: dd, approx: race.dateApprox, place: race.place,
      distances: race.distances, organizer: race.organizer, url: race.url ?? "",
      is7k: race.is7k, eventId: race.eventId,
    };
  });
  const [errs, setErrs] = useState<{title?: string; url?: string}>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({...x, [k]: v}));
    if (k in errs) setErrs((x) => ({...x, [k]: undefined}));
  };

  const save = useMutation({
    mutationFn : (input: RaceInput) => saveRace({data: input}),
    onSuccess  : () => { toast(race ? "Өөрчлөлтийг хадгаллаа" : "Уралдаан календарт нэмэгдлээ"); refresh(...KEYS); onDone(); },
    onError    : toastError,
  });

  const submit = () => {
    const e: typeof errs = {};
    if (!d.title.trim()) e.title = "Уралдааны нэрээ бичнэ үү";
    if (d.url.trim() && !/^https?:\/\/\S+\.\S+/i.test(d.url.trim())) e.url = "https://… хэлбэрээр бичнэ үү";
    setErrs(e);
    if (Object.keys(e).length) { toast("Талбаруудаа шалгана уу", "error"); return; }
    save.mutate({
      ...(race ? {id: race.id} : {}),
      title      : d.title.trim(),
      date       : `${d.y}-${pad(d.m)}-${pad(d.approx ? 1 : d.d)}`,
      dateApprox : d.approx,
      place      : d.place.trim(),
      distances  : d.distances.trim(),
      organizer  : d.organizer.trim(),
      url        : d.url.trim() || null,
      is7k       : d.is7k,
      eventId    : d.eventId,
    });
  };

  const eventOpts = [
    {value: 0, label: "Холбоогүй"},
    ...[...(events.data ?? [])]
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .map((e) => ({value: e.id, label: `${shortDay(e.startsAt)} · ${e.title}`})),
  ];

  return (
    <Sheet title={race ? `«${race.title}» засах` : "Шинэ уралдаан"} onSubmit={submit} onCancel={onDone} busy={save.isPending}>
      <Field as="label" label="Нэр" error={errs.title} wide>
        <input className="input" value={d.title} onChange={(x) => set("title", x.target.value)} />
      </Field>
      <Field label={d.approx ? `Огноо · ${monthTitle(d.y, d.m)}` : `Огноо · ${d.y} · ${dayMonth(`${d.y}-${pad(d.m)}-${pad(d.d)}`)}`} wide>
        <div className="adm-dt">
          <DateSelects y={d.y} m={d.m} d={d.d} monthOnly={d.approx}
            onChange={(y, m, dd) => setD((x) => ({...x, y, m, d: dd}))} />
          <div className="adm-dt-cell">
            <Switch on={d.approx} onChange={(v) => set("approx", v)} yes="Зөвхөн сар" no="Өдөр нь тодорхой" label="Зөвхөн сар" />
          </div>
        </div>
      </Field>
      <Field as="label" label="Газар">
        <input className="input" value={d.place} placeholder="Улаанбаатар" onChange={(x) => set("place", x.target.value)} />
      </Field>
      <Field as="label" label="Зай">
        <input className="input" value={d.distances} placeholder="5 · 10 · 21 · 42 км" onChange={(x) => set("distances", x.target.value)} />
      </Field>
      <Field as="label" label="Зохион байгуулагч">
        <input className="input" value={d.organizer} onChange={(x) => set("organizer", x.target.value)} />
      </Field>
      <Field as="label" label="Цахим хуудас (заавал биш)" error={errs.url}>
        <input className="input" value={d.url} placeholder="https://…" inputMode="url" onChange={(x) => set("url", x.target.value)} />
      </Field>
      <Field label="7K-ийн уралдаан">
        <Switch on={d.is7k} onChange={(v) => set("is7k", v)} yes="7K-ийн уралдаан" no="Бусдын уралдаан" label="7K-ийн уралдаан" />
      </Field>
      <Field label="Бүртгэлийн гүйлт">
        <Select label="Бүртгэлийн гүйлт" value={d.eventId ?? 0} options={eventOpts}
          onChange={(v) => set("eventId", v || null)} />
      </Field>
    </Sheet>
  );
}
