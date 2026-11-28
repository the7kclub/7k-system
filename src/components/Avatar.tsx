import {useState} from "react";
import {initials} from "../lib/format";

/* A bubbly initials avatar. Its tone follows the name, so a person keeps
   the same colour everywhere. Styles: `.ev-avatar` in events.css. */

function tone(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % 4;
}

export function Avatar({name, src, size = "m", className = ""}: {
  src?      : string | null;
  name      : string;
  size?     : "s" | "m" | "l";
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className={`ev-avatar ev-avatar--${size} ${className}`} data-tone={tone(name)} aria-hidden="true">
      {initials(name) || "7K"}
      {src && failed !== src && <img src={src} alt="" loading="lazy" onError={() => setFailed(src)}/>}
    </span>
  );
}

/** Overlapping avatars with «+N» for the rest. */
export function AvatarStack({names, max = 7, total}: {names: string[]; max?: number; total?: number}) {
  const shown = names.slice(0, max);
  const rest  = (total ?? names.length) - shown.length;
  return (
    <span className="ev-stack" aria-hidden="true">
      {shown.map((n, i) => <Avatar key={`${n}-${i}`} name={n} size="m" />)}
      {rest > 0 && <span className="ev-avatar ev-avatar--m ev-stack-rest">+{rest}</span>}
    </span>
  );
}
