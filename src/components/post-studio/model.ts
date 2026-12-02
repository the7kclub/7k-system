export const W=900;
export const ASPECTS={post:1200,story:1600} as const;
export type Aspect=keyof typeof ASPECTS;
export type Panel='photo'|'background'|'player'|'earbuds'|'aspect'|'strava';
export type Point={x:number;y:number};
export const COLORS=[
  {id:'coral',label:'Шүрэн',token:'--ps-coral'},
  {id:'teal',label:'Оюу',token:'--ps-teal'},
  {id:'blue',label:'Цэнхэр',token:'--ps-blue'},
  {id:'violet',label:'Нил ягаан',token:'--ps-violet'},
  {id:'ivory',label:'Зааны ясан',token:'--ps-ivory'},
  {id:'ink',label:'Хар',token:'--ps-ink'},
] as const;
export type ColorId=typeof COLORS[number]['id'];
export type Pattern='dots'|'stars'|'grid'|'none';
export type BackgroundStyle='paper'|'flat'|'gradient';
export type PlayerDesign='square'|'wide'|'disc';
export type BudShape='heart'|'circle'|'star';
export type BudDesign='crayon'|'solid'|'outline';
export interface Bud {shape:BudShape;design:BudDesign;color:ColorId;pin:Point|null}
export interface Composition {
 background:ColorId;pattern:Pattern;backgroundStyle:BackgroundStyle;
 player:{x:number;y:number;design:PlayerDesign;color:ColorId;title:string;artist:string};
 buds:[Bud,Bud];wire:ColorId;
 photo:{x:number;y:number;zoom:number};
 stats:{x:number;y:number;width:number};
}
export interface Palette {colors:Record<ColorId,string>;white:string;black:string;paper:string;muted:string}
export const initialComposition=():Composition=>({
 background:'ink',pattern:'dots',backgroundStyle:'paper',
 player:{x:.6,y:.54,design:'square',color:'coral',title:'',artist:''},
 buds:[{shape:'heart',design:'crayon',color:'coral',pin:null},{shape:'heart',design:'crayon',color:'coral',pin:null}],wire:'coral',
 photo:{x:.5,y:.3,zoom:1},stats:{x:.12,y:.16,width:.38},
});
export function playerBox(s:Composition,h:number){return {x:s.player.x*W,y:s.player.y*h,w:s.player.design==='wide'?360:270,h:s.player.design==='wide'?170:270};}
export function jack(s:Composition,h:number):Point{const b=playerBox(s,h);return {x:b.x+b.w*.24,y:b.y+4};}
export function clamp(n:number,min:number,max:number){return Math.max(min,Math.min(max,n));}
