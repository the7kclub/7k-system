import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useEffect, useRef, useState, type ReactNode} from "react";
import {useQueryClient} from "@tanstack/react-query";
import type {OrderStatus} from "../../server/types";

// Shared by the admin tabs: the address of the screen, a switch, a field.

export const TABS = ["events", "roster", "orders", "products", "races", "users", "home"] as const;
export type Tab = (typeof TABS)[number];

export interface AdminSearch {
  tab?    : Tab;
  event?  : number;
  status? : OrderStatus;
  year?   : number;
  q?      : string;
  edit?   : string;                    // an id or "new"
}

/** Change the address of the screen. Typing passes `replace: true`. */
export type Go = (patch: Partial<AdminSearch>, opts?: {replace?: boolean}) => void;

export interface TabProps {
  search  : AdminSearch;
  go      : Go;
  isAdmin : boolean;
  meId    : number;
}

/** Invalidate admin keys and the public ones they feed. */
export function useRefresh() {
  const qc = useQueryClient();
  return (...keys: readonly (readonly unknown[])[]) => {
    for (const k of keys) void qc.invalidateQueries({queryKey: k});
  };
}

/** The search box updates the address at once; the request waits a little. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** An on/off button that says what it is in words. */
export function Switch({on, onChange, yes, no, label, big = false, busy = false}: {
  on       : boolean;
  onChange : (on: boolean) => void;
  yes      : string;
  no       : string;
  label?   : string;
  big?     : boolean;
  busy?    : boolean;
}) {
  useSiteLanguage();
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label}
      aria-busy={busy || undefined}
      className={`adm-switch${big ? " adm-switch--big" : ""}`}
      onClick={() => onChange(!on)}>
      <span className="adm-switch-track" aria-hidden="true"><span /></span>
      <span>{on ? yes : no}</span>
    </button>
  );
}

/** A labelled form field with its validation message under it. */
export function Field({label, error, children, wide = false, as = "div"}: {
  label     : string;
  error?    : string;
  children  : ReactNode;
  wide?     : boolean;
  as?       : "div" | "label";
}) {
  useSiteLanguage();
  const Tag = as;
  return (
    <Tag className={`field adm-field${wide ? " adm-field--wide" : ""}`}>
      <span>{label}</span>
      {children}
      {error && <p className="error">{uiText(error)}</p>}
    </Tag>
  );
}

/** The form opened from the address: a section on the page, not a dialog. */
export function Sheet({title, children, onSubmit, onCancel, busy}: {
  title    : string;
  children : ReactNode;
  onSubmit : () => void;
  onCancel : () => void;
  busy     : boolean;
}) {
  useSiteLanguage();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({behavior: "smooth", block: "start"});
  }, []);
  return (
    <section className="adm-sheet" ref={ref} aria-label={title}>
      <h2 className="adm-sheet-title">{title}</h2>
      <form className="adm-form" noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
        {children}
        <div className="adm-form-actions">
          <button type="button" className="btn btn-quiet" onClick={onCancel}>{uiText("Болих")}</button>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? uiText("Хадгалж байна…") : uiText("Хадгалах")}
          </button>
        </div>
      </form>
    </section>
  );
}

/** "12 500" / "12,500" / "" → number | null */
export function toNumber(text: string): number | null {
  const clean = text.replace(/[\s,₮]/g, "");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function isUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text) || /^\/\S*$/.test(text);
}
