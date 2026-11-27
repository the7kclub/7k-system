import {getLanguage,translate} from "./i18n";
// Words and numbers the way the pages show them. Ulaanbaatar time everywhere.
const TZ = "Asia/Ulaanbaatar";
const DAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

/** 89000 → «89,000₮» */
export const mnt = (n: number): string =>
  `${Math.round(n).toLocaleString("en-US")}₮`;

/** 427 → «7K-0427» */
export const clubIdOf = (clubNo: number): string =>
  `7K-${String(clubNo).padStart(4, "0")}`;

interface Parts {y: number; m: number; d: number; hh: string; mm: string; wd: number}

/** The Ulaanbaatar calendar parts of a moment. */
export function parts(iso: string | Date): Parts {
  const date = typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T12:00:00+08:00`) : new Date(iso);
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "numeric", day: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(date);
  const get = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    y: Number(get("year")), m: Number(get("month")), d: Number(get("day")),
    hh: get("hour") === "24" ? "00" : get("hour"), mm: get("minute"), wd,
  };
}

/** «Бямба» */
export const weekday = (iso: string | Date): string => getLanguage()==="en"?["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][parts(iso).wd]:DAYS[parts(iso).wd];
/** «09:00» */
export const time = (iso: string | Date): string => {
  const p = parts(iso);
  return `${p.hh}:${p.mm}`;
};
/** «11-р сарын 28» */
export const dayMonth = (iso: string | Date): string => {
  const p = parts(iso);
  return getLanguage()==="en"?new Intl.DateTimeFormat("en-GB",{timeZone:TZ,month:"short",day:"numeric"}).format(new Date(`${p.y}-${String(p.m).padStart(2,"0")}-${String(p.d).padStart(2,"0")}T12:00:00+08:00`)):`${p.m}-р сарын ${p.d}`;
};
/** «Бямба, 11-р сарын 28» */
export const fullDay = (iso: string | Date): string =>
  `${weekday(iso)}, ${dayMonth(iso)}`;
/** Complete date for member histories, medals and photo archives. */
export const fullDate = (iso:string|Date):string => {
  const p=parts(iso);
  if(getLanguage()==="mn")return `${p.y} оны ${p.m}-р сарын ${p.d}`;
  return new Intl.DateTimeFormat("en-GB",{timeZone:TZ,year:"numeric",month:"long",day:"numeric"}).format(new Date(`${p.y}-${String(p.m).padStart(2,"0")}-${String(p.d).padStart(2,"0")}T12:00:00+08:00`));
};
/** «11/28» */
export const shortDay = (iso: string | Date): string => {
  const p = parts(iso);
  return `${p.m}/${p.d}`;
};
/** «2026 оны 11-р сар» */
export const monthTitle = (y: number, m: number): string => getLanguage()==="en"?new Intl.DateTimeFormat("en-GB",{timeZone:TZ,month:"long",year:"numeric"}).format(new Date(`${y}-${String(m).padStart(2,"0")}-01T12:00:00+08:00`)):`${y} оны ${m}-р сар`;
/** 0 → «үнэгүй», 35000 → «35,000₮» */
export const fee = (n: number): string => (n > 0 ? mnt(n) : translate("үнэгүй"));

/** A maps search link for a place. */
export const mapLink = (query: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** «Н.Б» — initials for an avatar. */
export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
