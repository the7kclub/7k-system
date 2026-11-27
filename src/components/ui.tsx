import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect, useRef, useState, type ReactNode} from "react";

/** «Жишээ өгөгдөл» — on every block that shows sample rows. */
export function DemoChip({className = ""}: {className?: string}) {
  useSiteLanguage();
  return <span className={`demo ${className}`}>{uiText("Жишээ өгөгдөл")}</span>;
}

// ── Select (never the browser's own) ─────────────────────────────────
export interface Option<T extends string | number> {value: T; label: string}

export function Select<T extends string | number>({value, options, onChange, placeholder = uiText("Сонгох"), label}: {
  value       : T | null;
  options     : Option<T>[];
  onChange    : (value: T) => void;
  placeholder?: string;
  label?      : string;
}) {
  useSiteLanguage();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const focusTrigger=()=>box.current?.querySelector<HTMLButtonElement>(".select-btn")?.focus();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[aria-selected="true"], [role="option"]')?.focus();
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = options.find((o) => o.value === value);
  return (
    <div className="select" ref={box}>
      <button type="button" className="select-btn" aria-haspopup="listbox"
        aria-expanded={open} aria-label={label?uiText(label):undefined} onClick={() => setOpen(!open)}
        onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setOpen(true);}}}>
        <span className={current ? "" : "muted"}>{uiText(current?.label ?? placeholder)}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul className="select-list" role="listbox" aria-label={label?uiText(label):undefined}
          onKeyDown={e=>{
            if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setOpen(false);focusTrigger();return;}
            const options=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'));
            const index=options.indexOf(document.activeElement as HTMLElement);
            if(["ArrowDown","ArrowUp","Home","End"].includes(e.key)){
              e.preventDefault();options[e.key==="Home"?0:e.key==="End"?options.length-1:(index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length]?.focus();
            }
          }}>
          {options.map((o) => (
            <li key={String(o.value)} role="option" tabIndex={0} aria-selected={o.value === value}
              onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onChange(o.value);setOpen(false);focusTrigger();}}}
              onClick={() => { onChange(o.value); setOpen(false); focusTrigger(); }}>
              {uiText(o.label)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Modal / Confirm ──────────────────────────────────────────────────
export function Modal({title, children, actions, onClose}: {
  title    : string;
  children?: ReactNode;
  actions? : ReactNode;
  onClose  : () => void;
}) {
  useSiteLanguage();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        {children && <div className="modal-body">{children}</div>}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Confirm({title, body, yes, no = uiText("Болих"), onYes, onNo}: {
  title : string;
  body? : ReactNode;
  yes   : string;
  no?   : string;
  onYes : () => void;
  onNo  : () => void;
}) {
  useSiteLanguage();
  return (
    <Modal title={title} onClose={onNo} actions={<>
      <button type="button" className="btn btn-quiet" onClick={onNo}>{no}</button>
      <button type="button" className="btn" onClick={onYes}>{yes}</button>
    </>}>{body}</Modal>
  );
}

// ── toast ────────────────────────────────────────────────────────────
interface Toast {id: number; text: string; kind: "ok" | "error"}
let push: ((t: Toast) => void) | null = null;
let seq = 0;

/** A short line at the top of the screen. */
export function toast(text: string, kind: "ok" | "error" = "ok"): void {
  push?.({id: ++seq, text, kind});
}
/** Show a thrown error the way a person can read it. */
export function toastError(e: unknown): void {
  toast(e instanceof Error && e.message ? e.message : uiText("Алдаа гарлаа. Дахин оролдоно уу."), "error");
}

export function Toaster() {
  useSiteLanguage();
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => {
      setList((l) => [...l, t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3600);
    };
    return () => { push = null; };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => <div key={t.id} className="toast" data-kind={t.kind}>{uiText(t.text)}</div>)}
    </div>
  );
}
