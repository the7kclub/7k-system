import {z} from "zod";

export const HOME_GRAPHICS = ["events", "calendar", "community", "shop", "profile", "none"] as const;
export const HOME_TINTS = ["teal", "violet", "orange"] as const;
const copy = (max:number) => z.object({mn:z.string().trim().min(1).max(max),en:z.string().trim().min(1).max(max)});
export function safeHomeLink(value:string):boolean {
  if (/^\/(?!\/)[a-zA-Z0-9/_?=&%#.-]*$/.test(value) && !value.includes("\\")) return true;
  try {
    const u=new URL(value),host=u.hostname.toLowerCase();
    return u.protocol==="https:"&&!u.username&&!u.password&&!host.includes(":")&&!host.includes("[")&&host.includes(".")
      &&!/^\d+(\.\d+)*$/.test(host)&&!/(^|\.)(localhost|internal|local)$/.test(host)&&!host.endsWith(".internal")&&!host.endsWith(".local");
  } catch {return false;}
}
export const homeSchema=z.object({
  showHeading:z.boolean().default(false),
  title:copy(100),
  subtitle:copy(180),
  tint:z.enum(HOME_TINTS),
  columns:z.number().int().min(2).max(3),
  aspect:z.number().min(.5).max(.85),
  radius:z.number().int().min(16).max(40),
  // Stored under the existing key; now the opener duration in seconds.
  length:z.number().min(2).max(6),
  curl:z.number().min(0).max(140),
  motion:z.boolean(),
  cards:z.array(z.object({
    id:z.string().regex(/^[a-zA-Z0-9-]{1,60}$/),
    title:copy(60),
    description:copy(100),
    href:z.string().trim().max(2000).refine(safeHomeLink,"Зөв холбоос оруулна уу."),
    graphic:z.enum(HOME_GRAPHICS),
    enabled:z.boolean(),
  })).min(1).max(8),
}).superRefine((d,ctx)=>{
  if(!d.cards.some(c=>c.enabled))ctx.addIssue({code:"custom",path:["cards"],message:"Дор хаяж нэг картыг харуулна уу."});
  if(new Set(d.cards.map(c=>c.id)).size!==d.cards.length)ctx.addIssue({code:"custom",path:["cards"],message:"Картын дугаар давхардсан байна."});
});
export type HomeSettings=z.infer<typeof homeSchema>;
export type HomeCard=HomeSettings["cards"][number];
export const defaultHome:HomeSettings={
  showHeading:false,
  title:{mn:"Өөрийн замыг сонго.",en:"Find your own path."},
  subtitle:{mn:"Нэг клуб. Олон зам. Хамтдаа эхэлье.",en:"One club. Many paths. Start together."},
  tint:"teal",columns:3,aspect:.6,radius:24,length:3.6,curl:100,motion:true,
  cards:[
    {id:"events",title:{mn:"Эвентүүд",en:"Events"},description:{mn:"Дараагийн гүйлтэд нэгд.",en:"Join the next run."},href:"/events",graphic:"events",enabled:true},
    {id:"calendar",title:{mn:"Календарь",en:"Calendar"},description:{mn:"Дараагийн гараагаа төлөвлө.",en:"Plan your next start."},href:"/calendar",graphic:"calendar",enabled:true},
    {id:"community",title:{mn:"Хамт олон",en:"Community"},description:{mn:"Нэг замд, хамтдаа.",en:"Share the road."},href:"/community",graphic:"community",enabled:true},
    {id:"shop",title:{mn:"Дэлгүүр",en:"Shop"},description:{mn:"Гүйхэд тань хамт.",en:"Made to move with you."},href:"https://www.the7k.club/shop",graphic:"shop",enabled:true},
    {id:"profile",title:{mn:"Профайл",en:"Profile"},description:{mn:"Таны гүйлтийн түүх.",en:"Your running story."},href:"/profile",graphic:"profile",enabled:true},
  ],
};
