import type {ButtonHTMLAttributes,ReactNode,Ref} from "react";

export type ProfileIcon="trash"|"edit"|"play"|"pause"|"orders"|"calendar"|"settings"|"member"|"dashboard"|"previous"|"next";
const paths:Record<ProfileIcon,ReactNode>={
  trash:<><path d="M3 6h18M9 6V4h6v2M5 6l1 15h12l1-15M10 10v7M14 10v7"/></>,
  edit:<><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15v5Z"/></>,
  play:<path d="m9 5 11 7-11 7V5Z"/>,
  pause:<><path d="M8 5v14M16 5v14"/></>,
  orders:<><path d="M3 7l9-4 9 4v10l-9 4-9-4V7Z"/><path d="m3 7 9 4 9-4M12 11v10M7.5 5l9 4"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2"/></>,
  settings:<><path d="m10 3-.7 3-2.4 1.4L4 6.5l-2 3.4 2.1 2.1v2.8L2 17l2 3.4 2.9-.9L9.3 21l.7 2h4l.7-2 2.4-1.5 2.9.9 2-3.4-2.1-2.2V12L22 9.9l-2-3.4-2.9.9L14.7 6 14 3h-4Z" transform="translate(1 0) scale(.91)"/><circle cx="12" cy="12" r="3"/></>,
  member:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  dashboard:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  previous:<path d="m14 6-6 6 6 6"/>,
  next:<path d="m10 6 6 6-6 6"/>,
};
export function ProfileActionContent({icon,label}:{icon:ProfileIcon;label:string}){
  return <><svg className="pro-action-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[icon]}</svg><span className="pro-action-hint" aria-hidden="true">{label}</span></>;
}
export function ProfileAction({icon,label,align="end",className="",...props}:Omit<ButtonHTMLAttributes<HTMLButtonElement>,"children">&{icon:ProfileIcon;label:string;ref?:Ref<HTMLButtonElement>;align?:"start"|"end"|"center"}){
  return <button type="button" {...props} className={`pro-icon-action ${className}`} data-hint-align={align} aria-label={label}><ProfileActionContent icon={icon} label={label}/></button>;
}
