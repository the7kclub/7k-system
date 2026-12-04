import {ClubGlyph} from "../ClubGlyph";
import {decideRsvp} from "../../server/event-ecosystem";
import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {adminEvents, findRunners, roster, setAttendance} from "../../server/admin";
import type {AdminEvent, RosterRow, RsvpStatus} from "../../server/types";
import {Modal, Select, toast, toastError} from "../ui";
import {fullDay, time} from "../../lib/format";
import {useDebounced, useRefresh, type TabProps} from "./common";

const STATUS: Record<RsvpStatus, string> = {
  get pending(){return uiText("Зөвшөөрөл хүлээж байна");},
  get going(){return uiText("Ирнэ");},
  get waitlist(){return uiText("Хүлээлгэнд");},
  get maybe(){return uiText("Магадгүй");},
  get declined(){return uiText("Ирэхгүй");},
};
const ATT_KEYS = [["events"], ["event"], ["profile"], ["leaderboard"], ["challenges"]];

/** The event to show when none is chosen: the nearest one not yet over. */
function defaultEvent(list: AdminEvent[]): AdminEvent | undefined {
  const from = Date.now() - 4 * 3600_000;
  const next = list.filter((e) => Date.parse(e.startsAt) >= from)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  return next ?? list[0];
}

export default function RosterTab({search, go}: TabProps) {
  useSiteLanguage();
  const events = useQuery({queryKey: ["admin", "events"], queryFn: () => adminEvents()});
  const chosen = search.event ?? (events.data ? defaultEvent(events.data)?.id : undefined);

  if (events.isPending) return <p className="skeleton">{uiText("Ачааллаж байна…")}</p>;
  if (events.isError) return <p className="empty">{uiText("Эвентүүдийг ачаалж чадсангүй. ")}<button type="button" className="link" onClick={() => void events.refetch()}>{uiText("Дахин ачаалах")}</button></p>;
  if (!events.data.length || chosen == null) {
    return <p className="empty">{uiText("Эвент алга. ")}<Link className="link" to="/admin" search={{tab: "events", edit: "new"}}>{uiText("Эвент нэмэх")}</Link></p>;
  }

  const options = [...events.data]
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
    .map((e) => ({value: e.id, label: `${fullDay(e.startsAt)} ${time(e.startsAt)} · ${e.title}`}));

  return (
    <>
      <div className="adm-bar adm-bar--pick">
        <div className="adm-pick">
          <Select label={uiText("Эвент")} value={chosen} options={options}
            onChange={(id) => go({event: id, q: undefined})} />
        </div>
      </div>
      <Roster key={chosen} eventId={chosen} q={search.q ?? ""} setQ={(q) => go({q: q || undefined}, {replace: true})} />
    </>
  );
}

function Roster({eventId, q, setQ}: {eventId: number; q: string; setQ: (q: string) => void}) {
  useSiteLanguage();
  const qc      = useQueryClient();
  const refresh = useRefresh();
  const key     = ["admin", "roster", eventId];
  const data    = useQuery({queryKey: key, queryFn: () => roster({data: {eventId}})});
  const [busy, setBusy]     = useState<Set<number>>(new Set());
  const [adding, setAdding] = useState(false);

  const mark = useMutation({
    mutationFn : (v: {userId: number; present: boolean}) =>
      setAttendance({data: {eventId, userId: v.userId, present: v.present}}),
    onMutate   : (v) => {
      setBusy((s) => new Set(s).add(v.userId));
      const before = qc.getQueryData<{rows: RosterRow[]}>(key);
      qc.setQueryData<{rows: RosterRow[]}>(key, (old) => old && {
        ...old, rows: old.rows.map((r) => r.userId === v.userId ? {...r, checkedIn: v.present} : r),
      });
      return {before};
    },
    onError    : (e, _v, ctx) => { if (ctx?.before) qc.setQueryData(key, ctx.before); toastError(e); },
    onSettled  : (_d, _e, v) => {
      setBusy((s) => { const n = new Set(s); n.delete(v.userId); return n; });
      refresh(key, ["admin", "events"], ...ATT_KEYS);
    },
  });

  const decision=useMutation({mutationFn:(v:{userId:number;approve:boolean})=>decideRsvp({data:{eventId,...v}}),onSuccess:()=>refresh(key,["admin","events"],...ATT_KEYS),onError:toastError});
  if (data.isPending) return <p className="skeleton">{uiText("Ачааллаж байна…")}</p>;
  if (data.isError) return <p className="empty">{uiText("Ирцийн жагсаалтыг ачаалж чадсангүй. ")}<button type="button" className="link" onClick={() => void data.refetch()}>{uiText("Дахин ачаалах")}</button></p>;

  const {event, rows} = data.data;
  const came    = rows.filter((r) => r.checkedIn).length;
  const needle  = q.trim().toLowerCase();
  const shown   = needle
    ? rows.filter((r) => r.name.toLowerCase().includes(needle) || r.clubId.toLowerCase().includes(needle))
    : rows;

  return (
    <>
      <section className="adm-code-band" aria-label={uiText("Ирцийн код")}>
        <div>
          <p className="label">{uiText("Ирцийн код · барианы ширээнд хэлнэ")}</p>
          <p className="adm-code">{event.checkinCode}</p>
        </div>
        <div className="adm-code-meta">
          <p className="adm-code-title"><ClubGlyph name={event.sticker}/> {event.title}</p>
          <p className="muted">{fullDay(event.startsAt)} · {time(event.startsAt)} · {event.place}</p>
          <p className="adm-counts"><b>{event.goingCount}</b> {uiText(" бүртгүүлсэн · ")}<b>{came}</b> {uiText(" ирсэн")}</p>
        </div>
      </section>

      <div className="adm-bar">
        <button type="button" className="btn btn-quiet" onClick={()=>{const cell=(v:unknown)=>{let s=String(v??"");if(/^[=+@\-\t\r]/.test(s))s="\'"+s;return `"${s.replaceAll('"','""')}"`;};const lines=[[uiText("Нэр"),"7K ID",uiText("Төлөв"),uiText("Сонгосон зай"),uiText("Хурдны бүлэг"),uiText("Нэмэлт хүн"),uiText("Ирц")],...rows.map(r=>[r.name,r.clubId,r.status?STATUS[r.status]:"",r.details?.distance,r.details?.pace,r.details?.plusOnes??0,r.checkedIn?uiText("Ирсэн"):uiText("Ирээгүй")])];const url=URL.createObjectURL(new Blob(["\uFEFF"+lines.map(row=>row.map(cell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=`7k-roster-${eventId}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>{uiText("Бүртгэл татах (.csv)")}</button>
        <input className="input adm-search" type="search" value={q} placeholder={uiText("Нэр эсвэл 7K ID-аар хайх")}
          aria-label={uiText("Гүйгч хайх")} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-quiet" onClick={() => setAdding(true)}>{uiText("Гүйгч нэмэх")}</button>
      </div>

      {rows.length === 0 ? (
        <p className="empty">{uiText("Одоохондоо бүртгүүлсэн хүн алга. Бүртгэлгүй ирсэн гүйгчийг «Гүйгч нэмэх»-ээр тэмдэглэнэ.")}</p>
      ) : shown.length === 0 ? (
        <p className="empty">«{q}{uiText("» нэртэй гүйгч жагсаалтад алга. ")}<button type="button" className="link" onClick={() => setAdding(true)}>{uiText("Гүйгч нэмэх")}</button></p>
      ) : (
        <ul className="adm-roster">
          {shown.map((r) => (
            <li key={r.userId} className={r.checkedIn ? "is-in" : ""}>
              <div className="adm-roster-who">
                <span className="adm-roster-name">{r.name}</span>
                <span className="adm-mono muted">{r.clubId}</span>
                <span className="muted">{r.status ? STATUS[r.status] : uiText("Бүртгэлгүй ирсэн")}</span><span className="muted">{r.details?.distance} {r.details?.pace} {r.details?.plusOnes?`+${r.details.plusOnes}`:""}</span>{r.checkedAt&&<time>{time(r.checkedAt)}</time>}{r.details?.answers&&Object.entries(r.details.answers).map(([q,a])=><small key={q}>{q}: {a}</small>)}{r.status==="pending"&&<span className="ev-actions"><button className="btn btn-small" disabled={decision.isPending} onClick={()=>decision.mutate({userId:r.userId,approve:true})}>{uiText("Зөвшөөрөх")}</button><button className="btn btn-quiet btn-small" disabled={decision.isPending} onClick={()=>decision.mutate({userId:r.userId,approve:false})}>{uiText("Татгалзах")}</button></span>}
              </div>
              <button type="button" className="adm-check" aria-pressed={r.checkedIn}
                aria-label={`${r.name}: ${r.checkedIn ? uiText("Ирсэн") : uiText("Ирээгүй")}`}
                disabled={busy.has(r.userId)}
                onClick={() => mark.mutate({userId: r.userId, present: !r.checkedIn})}>
                <span className="adm-check-box" aria-hidden="true">{r.checkedIn&&<ClubGlyph name="check"/>}</span>
                {r.checkedIn ? uiText("Ирсэн") : uiText("Ирээгүй")}
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <AddRunner eventId={eventId} present={new Set(rows.filter((r) => r.checkedIn).map((r) => r.userId))}
          onClose={() => setAdding(false)}
          onAdded={() => refresh(key, ["admin", "events"], ...ATT_KEYS)} />
      )}
    </>
  );
}

function AddRunner({eventId, present, onClose, onAdded}: {
  eventId : number;
  present : Set<number>;
  onClose : () => void;
  onAdded : () => void;
}) {
  useSiteLanguage();
  const [q, setQ] = useState("");
  const [done, setDone] = useState<Set<number>>(new Set());
  const term   = useDebounced(q.trim());
  const found  = useQuery({
    queryKey : ["admin", "runners", term],
    queryFn  : () => findRunners({data: {q: term}}),
    enabled  : term.length >= 2,
  });
  const add = useMutation({
    mutationFn : (r: {userId: number; name: string}) =>
      setAttendance({data: {eventId, userId: r.userId, present: true}}),
    onSuccess  : (_d, r) => { setDone((s) => new Set(s).add(r.userId)); toast(uiText("{0} ирсэн гэж тэмдэглэлээ", r.name)); onAdded(); },
    onError    : toastError,
  });

  return (
    <Modal title={uiText("Гүйгч нэмэх")} onClose={onClose}
      actions={<button type="button" className="btn btn-quiet" onClick={onClose}>{uiText("Хаах")}</button>}>
      <p>{uiText("Бүртгэлгүй ирсэн гүйгчийг нэр эсвэл 7K ID-аар нь олоод ирсэн гэж тэмдэглэнэ.")}</p>
      <input className="input adm-modal-search" type="search" autoFocus value={q}
        placeholder={uiText("Жишээ нь: Анужин эсвэл 7K-0427")} aria-label={uiText("Нэр эсвэл 7K ID")}
        onChange={(e) => setQ(e.target.value)} />
      {term.length < 2 ? (
        <p className="adm-hint">{uiText("Хоёроос дээш үсэг бичнэ үү.")}</p>
      ) : found.isPending ? (
        <p className="adm-hint">{uiText("Хайж байна…")}</p>
      ) : found.isError ? (
        <p className="adm-hint">{uiText("Хайж чадсангүй. Дахин оролдоно уу.")}</p>
      ) : found.data.length === 0 ? (
        <p className="adm-hint">{uiText("Олдсонгүй. Гүйгч эхлээд сайтад бүртгүүлсэн байх хэрэгтэй.")}</p>
      ) : (
        <ul className="adm-found">
          {found.data.map((r) => {
            const isIn = present.has(r.userId) || done.has(r.userId);
            return (
              <li key={r.userId}>
                <span><span className="adm-roster-name">{r.name}</span> <span className="adm-mono">{r.clubId}</span></span>
                {isIn ? <span className="adm-pill adm-pill--on">{uiText("Ирсэн")}</span> : (
                  <button type="button" className="btn btn-small" disabled={add.isPending}
                    onClick={() => add.mutate({userId: r.userId, name: r.name})}>{uiText("Ирсэн гэж тэмдэглэх")}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
