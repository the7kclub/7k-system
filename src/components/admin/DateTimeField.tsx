import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {Select, type Option} from "../ui";
import {parts, weekday} from "../../lib/format";

// A date and a time from five Selects — never the browser's own picker.
// Emits an ISO string in Ulaanbaatar time: «2026-11-28T09:00:00+08:00».

const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

interface P {y: number; m: number; d: number; h: number; min: number}

function fromIso(iso: string | null): P {
  const p = parts(iso ?? new Date());
  return {y: p.y, m: p.m, d: p.d, h: iso ? Number(p.hh) : 9, min: iso ? Number(p.mm) : 0};
}

export function toIso(p: P): string {
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}:00+08:00`;
}

/** Year, month and day as three Selects (for a date without a time). */
export function DateSelects({y, m, d, onChange, monthOnly = false}: {
  y         : number;
  m         : number;
  d         : number;
  onChange  : (y: number, m: number, d: number) => void;
  monthOnly?: boolean;
}) {
  useSiteLanguage();
  const now   = parts(new Date()).y;
  const years = Array.from(new Set([y, now - 1, now, now + 1, now + 2])).sort((a, b) => a - b);
  const max   = daysIn(y, m);
  const set   = (ny: number, nm: number, nd: number) =>
    onChange(ny, nm, Math.min(nd, daysIn(ny, nm)));
  const yearOpts : Option<number>[] = years.map((v) => ({value: v, label: String(v)}));
  const monthOpts: Option<number>[] = Array.from({length: 12}, (_, i) => ({value: i + 1, label: uiText("{0}-р сар", i + 1)}));
  const dayOpts  : Option<number>[] = Array.from({length: max}, (_, i) => ({
    value: i + 1,
    label: `${i + 1} · ${weekday(`${y}-${pad(m)}-${pad(i + 1)}`)}`,
  }));
  return (
    <>
      <div className="adm-dt-cell">
        <Select label={uiText("Он")} value={y} options={yearOpts} onChange={(v) => set(v, m, d)} />
      </div>
      <div className="adm-dt-cell">
        <Select label={uiText("Сар")} value={m} options={monthOpts} onChange={(v) => set(y, v, d)} />
      </div>
      {!monthOnly && (
        <div className="adm-dt-cell">
          <Select label={uiText("Өдөр")} value={Math.min(d, max)} options={dayOpts} onChange={(v) => set(y, m, v)} />
        </div>
      )}
    </>
  );
}

export default function DateTimeField({value, onChange}: {
  value    : string | null;
  onChange : (iso: string) => void;
}) {
  useSiteLanguage();
  const p    = fromIso(value);
  const emit = (patch: Partial<P>) => onChange(toIso({...p, ...patch}));
  const hours: Option<number>[] = Array.from({length: 24}, (_, i) => ({value: i, label: pad(i)}));
  const mins : Option<number>[] = Array.from({length: 12}, (_, i) => ({value: i * 5, label: pad(i * 5)}));
  if (p.min % 5) mins.push({value: p.min, label: pad(p.min)});
  return (
    <div className="adm-dt">
      <DateSelects y={p.y} m={p.m} d={p.d} onChange={(y, m, d) => emit({y, m, d})} />
      <div className="adm-dt-cell adm-dt-time">
        <Select label={uiText("Цаг")} value={p.h} options={hours} onChange={(h) => emit({h})} />
        <span aria-hidden="true">:</span>
        <Select label={uiText("Минут")} value={p.min} options={mins.sort((a, b) => a.value - b.value)} onChange={(min) => emit({min})} />
      </div>
    </div>
  );
}
