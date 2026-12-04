import type {ReactNode} from "react";
import {glyphForValue,type ClubGlyphName} from "../lib/club-glyphs";
const paths:Record<ClubGlyphName,ReactNode>={
 winter:<><path d="M9 3v10a4 4 0 1 0 6 0V3a3 3 0 0 0-6 0ZM12 8v9M18 5h3M18 9h2"/><circle cx="12" cy="17" r="1"/></>,
 cup:<><path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8ZM17 9h2a3 3 0 0 1 0 6h-2M3 22h16M7 2v3M12 2v3"/></>,
 flame:<path d="M12 2c1 5-4 6-4 10-2-1-2-3-2-3-4 6-2 13 6 13 9 0 10-10 6-14 0 3-1 4-2 4 1-5-1-7-4-10ZM12 14c-3 3-3 6 0 6s3-3 0-6Z"/>,
 shoe:<><path d="m3 5 5-2 3 7 9 5c2 1 2 6 0 6H4a2 2 0 0 1-2-2V7l1-2ZM2 17h19M11 11l2-2M14 13l2-2"/></>,
 hands:<><path d="m5 17-2-6a2 2 0 0 1 3-2l2 4-2-8a2 2 0 0 1 3-1l3 8 1-6a2 2 0 0 1 3 0v9c0 5-3 7-7 6l-4-4ZM18 3l1-2M20 7h3M18 11l3 2"/></>,
 snow:<><path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4M21 14l-4 1 1 4M6 19l1-4-4-1M18 5l-1 4 4 1"/></>,
 glove:<><path d="M7 21v-8l-3-2a2 2 0 0 1 2-3l2 1V4a2 2 0 0 1 4 0v4h5a3 3 0 0 1 3 3v5l-3 5H7ZM7 17h12"/></>,
 runner:<><circle cx="15" cy="4" r="2"/><path d="m7 8 4-2 4 5 5 1M12 8l-3 6 5 3-1 5M9 14l-3 5H2M5 5H2M6 10H2"/></>,
 sunrise:<><path d="M3 18h18M5 22h14M7 18a5 5 0 0 1 10 0M12 2v5M3 9l3 3M21 9l-3 3M2 15h2M20 15h2"/></>,
 spark:<><path d="m12 3 2 6 7 3-7 2-2 7-2-7-7-2 7-3 2-6ZM20 2v4M18 4h4M4 20v3M2 22h4"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v5M17 2v5M3 11h18M8 15h2M14 15h2"/></>,
 medal:<><path d="m5 2 7 9 7-9M9 2l3 4 3-4"/><circle cx="12" cy="16" r="6"/><path d="m9 16 2 2 4-4"/></>,
 award:<><path d="M7 9H3V4h4M17 9h4V4h-4M7 2h10v7a5 5 0 0 1-10 0V2ZM12 14v6M7 22h10"/></>,
 check:<path d="m4 12 5 5L20 6"/>,
 question:<><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v1M12 17h.01"/></>,
 decline:<><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></>,
 circle:<circle cx="12" cy="12" r="8"/>,
};
export function ClubGlyph({name,className=""}:{name:ClubGlyphName|string;className?:string}){return <svg className={`club-glyph ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[glyphForValue(name)]}</svg>;}
