import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import type {ReactNode} from "react";
import {Link} from "@tanstack/react-router";

type Destination = {to: "/events" | "/calendar" | "/community" | "/profile" | "/admin"; href?: never}
  | {href: string; to?: never};
export type ServiceCardProps = Destination & {
  title: string;
  variant: "red" | "blue" | "paper" | "gray" | "slate";
  graphic: ReactNode;
};

/** A whole-card destination, adapted from the supplied service-card reference. */
export function ServiceCard({title,variant,graphic,to,href}:ServiceCardProps) {
  useSiteLanguage();
  const content=<>
    <h2>{title}</h2>
    <span className="home-card-open">{uiText("Нээх ")}<span className="home-card-arrow" aria-hidden="true">{href?"↗":"→"}</span></span>
    <span className="home-card-art" aria-hidden="true">{graphic}</span>
  </>;
  const className=`home-service home-service--${variant}`;
  return href
    ? <a className={className} href={href} aria-label={title}>{content}</a>
    : <Link className={className} to={to!} aria-label={title}>{content}</Link>;
}

export function ServiceGraphic({kind}:{kind:"events"|"calendar"|"community"|"shop"|"profile"|"admin"}) {
  useSiteLanguage();
  return <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==="events"&&<><rect x="27" y="12" width="106" height="144" rx="53" /><rect x="41" y="26" width="78" height="116" rx="39" /><rect x="55" y="40" width="50" height="88" rx="25" /><path d="M80 12v44M27 91h43" /></>}
    {kind==="calendar"&&<><rect x="24" y="28" width="116" height="120" rx="12" /><path d="M24 64h116M51 14v29M113 14v29M53 90h12M91 90h12M53 116h12M91 116h12" /><path d="m95 116 9 9 23-26" /></>}
    {kind==="community"&&<><circle cx="81" cy="52" r="23" /><path d="M39 143v-18a42 42 0 0 1 84 0v18M33 72a18 18 0 1 1 8-34M119 38a18 18 0 1 1 8 34M8 128v-14a30 30 0 0 1 25-29M154 128v-14a30 30 0 0 0-25-29" /></>}
    {kind==="shop"&&<><path d="m53 21-39 29 18 32 20-13v76h70V69l20 13 18-32-39-29c-11 20-57 20-68 0Z" /><path d="M53 21c3 31 65 31 68 0M72 83h24l-15 34M70 131h32" /></>}
    {kind==="profile"&&<><rect x="17" y="35" width="130" height="100" rx="14" /><circle cx="55" cy="73" r="15" /><path d="M31 113a24 24 0 0 1 48 0M98 68h29M98 87h19M98 107h25M68 22h30" /></>}
    {kind==="admin"&&<><rect x="23" y="21" width="119" height="125" rx="14" /><path d="M47 44v75M82 44v75M117 44v75" /><circle cx="47" cy="69" r="9" /><circle cx="82" cy="101" r="9" /><circle cx="117" cy="63" r="9" /></>}
  </svg>;
}
