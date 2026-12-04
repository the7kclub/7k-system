export const EVENT_GLYPHS=["winter","cup","flame","shoe","hands","snow","glove","runner","sunrise","spark"] as const;
export type ClubGlyphName=typeof EVENT_GLYPHS[number]|"calendar"|"medal"|"award"|"check"|"question"|"decline"|"circle";
// Legacy stored values remain valid; the interface always renders vector artwork.
const legacy:Record<string,ClubGlyphName>={"\u{1f976}":"winter","\u2615":"cup","\u{1f525}":"flame","\u{1f45f}":"shoe","\u{1f64c}":"hands","\u2744":"snow","\u{1f9e4}":"glove","\u{1f3c3}":"runner","\u{1f305}":"sunrise","\u{1f389}":"spark"};
const names=new Set<string>([...EVENT_GLYPHS,"calendar","medal","award","check","question","decline","circle"]);
export function glyphForValue(value:string):ClubGlyphName{const key=value.replaceAll("\ufe0f","");return legacy[key]??(names.has(key)?key as ClubGlyphName:"runner");}
export const GLYPH_LABELS:Record<ClubGlyphName,string>={winter:"Хүйтэн",cup:"Кофе",flame:"Гал",shoe:"Гүйлтийн гутал",hands:"Дэмжлэг",snow:"Цас",glove:"Бээлий",runner:"Гүйлт",sunrise:"Нар мандах",spark:"Баяр",calendar:"Хуанли",medal:"Медаль",award:"Амжилт",check:"Баталгаажсан",question:"Магадгүй",decline:"Ирэхгүй",circle:"Дараагийн зорилго"};
export const glyphLabel=(value:string)=>GLYPH_LABELS[glyphForValue(value)];
export function achievementGlyph(key:string):ClubGlyphName{return ({"first-7k":"shoe",ten:"award","twenty-five":"award","streak-4":"calendar",winter:"snow",race:"medal"} as Record<string,ClubGlyphName>)[key]??"medal";}
