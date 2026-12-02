import {ASPECTS,W,playerBox,type Aspect,type Composition,type Palette,type Point,type Bud} from './model';
export interface RenderAssets {photo:HTMLImageElement|null;stats:HTMLImageElement|null;logo:HTMLImageElement|null}
function round(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){c.beginPath();c.roundRect(x,y,w,h,r);}
function text(c:CanvasRenderingContext2D,value:string,x:number,y:number,width:number){
 let display=value;while(display.length&&c.measureText(display).width>width)display=display.slice(0,-1);c.fillText(display!==value?display.slice(0,-1)+'…':display,x,y);
}
function path(c:CanvasRenderingContext2D,points:Point[]){
 c.beginPath();c.moveTo(points[0].x,points[0].y);
 for(let i=1;i<points.length-1;i++)c.quadraticCurveTo(points[i].x,points[i].y,(points[i].x+points[i+1].x)/2,(points[i].y+points[i+1].y)/2);
 c.lineTo(points.at(-1)!.x,points.at(-1)!.y);
}
function star(c:CanvasRenderingContext2D,r:number){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,p=i%2?r*.45:r;const x=Math.cos(a)*p,y=Math.sin(a)*p;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();}
function bud(c:CanvasRenderingContext2D,p:Point,b:Bud,palette:Palette,side:number){
 c.save();c.translate(p.x,p.y);c.rotate(side?-.18:.18);c.beginPath();
 if(b.shape==='heart'){c.moveTo(0,20);c.bezierCurveTo(-42,-4,-20,-35,0,-13);c.bezierCurveTo(20,-35,42,-4,0,20);c.closePath();}
 else if(b.shape==='star')star(c,30);else c.arc(0,0,25,0,Math.PI*2);
 c.fillStyle=palette.colors[b.color];c.strokeStyle=palette.colors[b.color];c.lineWidth=b.design==='crayon'?7:5;
 if(b.design!=='outline')c.fill();c.stroke();
 if(b.design==='crayon'){
  c.save();c.clip();c.globalAlpha=.26;c.strokeStyle=palette.paper;c.lineWidth=2;
  for(let i=-35;i<35;i+=7){c.beginPath();c.moveTo(-40,i);c.lineTo(40,i-13);c.stroke();}c.restore();
 }
 c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fillStyle=palette.black;c.globalAlpha=.25;c.fill();c.restore();
}
export function renderComposition(c:CanvasRenderingContext2D,s:Composition,aspect:Aspect,assets:RenderAssets,wires:Point[][],palette:Palette,emptyText:string,titlePlaceholder:string,artistPlaceholder:string,playingLabel:string){
 const h=ASPECTS[aspect],half=h/2,base=palette.colors[s.background];c.clearRect(0,0,W,h);c.fillStyle=palette.paper;c.fillRect(0,0,W,h);
 c.fillStyle=base;c.fillRect(0,half,W,half);
 if(s.backgroundStyle==='gradient'){
  const gradient=c.createLinearGradient(0,half,W,h);gradient.addColorStop(0,base);gradient.addColorStop(1,palette.black);c.fillStyle=gradient;c.fillRect(0,half,W,half);
 }
 c.save();c.beginPath();c.rect(0,half,W,half);c.clip();
 c.fillStyle=s.background==='ivory'?palette.black:palette.paper;c.strokeStyle=c.fillStyle;c.globalAlpha=.22;
 for(let y=half+28;y<h;y+=74)for(let x=28;x<W;x+=74){
  if(s.pattern==='dots'){c.beginPath();c.arc(x+(Math.round(y/74)%2?22:0),y,7,0,Math.PI*2);c.fill();}
  else if(s.pattern==='stars'){c.save();c.translate(x,y);c.beginPath();star(c,12);c.fill();c.restore();}
 }
 if(s.pattern==='grid'){c.lineWidth=2;for(let x=0;x<W;x+=60){c.beginPath();c.moveTo(x,half);c.lineTo(x,h);c.stroke();}for(let y=half;y<h;y+=60){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}}
 if(s.backgroundStyle==='paper'){
  c.globalAlpha=.06;c.lineWidth=1;
  for(let i=0;i<850;i++){const x=(i*71.13)%W,y=half+(i*47.71)%half;c.beginPath();c.moveTo(x,y);c.lineTo(x+8,y+2);c.stroke();}
 }c.restore();
 if(assets.photo){
  const image=assets.photo,scale=Math.max(W/image.naturalWidth,half/image.naturalHeight)*s.photo.zoom;
  const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;
  c.save();c.beginPath();c.rect(0,0,W,half);c.clip();c.drawImage(image,-(dw-W)*s.photo.x,-(dh-half)*s.photo.y,dw,dh);c.restore();
 }else{
  c.save();c.strokeStyle=palette.muted;c.lineWidth=2;c.setLineDash([10,10]);round(c,38,38,W-76,half-76,18);c.stroke();c.setLineDash([]);c.fillStyle=palette.black;c.textAlign='center';c.font='400 31px Commissioner, sans-serif';c.fillText(emptyText,W/2,half/2);c.restore();
 }
 for(const points of wires){
  c.save();c.lineCap='round';c.lineJoin='round';c.strokeStyle=palette.colors[s.wire];c.lineWidth=10;path(c,points);c.stroke();
  c.globalAlpha=.22;c.strokeStyle=palette.paper;c.lineWidth=2;path(c,points);c.stroke();c.restore();
 }
 const b=playerBox(s,h),color=palette.colors[s.player.color];c.save();c.translate(b.x,b.y);
 c.shadowColor=palette.black;c.shadowBlur=24;c.shadowOffsetY=12;c.fillStyle=color;round(c,0,0,b.w,b.h,s.player.design==='disc'?b.w/2:22);c.fill();c.shadowColor='transparent';
 const ink=s.player.color==='ink'?palette.white:palette.black;c.fillStyle=ink;c.strokeStyle=ink;
 if(s.player.design==='disc'){
  c.globalAlpha=.22;for(let radius=35;radius<125;radius+=15){c.beginPath();c.arc(b.w/2,b.h/2,radius,0,Math.PI*2);c.stroke();}c.globalAlpha=1;
 }
 c.font='500 14px "JetBrains Mono",monospace';c.fillText('7K CLUB · '+playingLabel.toUpperCase(),22,32);
 c.font='500 27px Commissioner,sans-serif';text(c,s.player.title||titlePlaceholder,22,s.player.design==='wide'?70:120,b.w-44);
 c.globalAlpha=.72;c.font='400 21px Commissioner,sans-serif';text(c,s.player.artist||artistPlaceholder,22,s.player.design==='wide'?99:155,b.w-44);c.globalAlpha=1;
 c.beginPath();const py=b.h-38;c.moveTo(25,py-12);c.lineTo(25,py+12);c.lineTo(43,py);c.closePath();c.fill();c.globalAlpha=.3;c.lineWidth=5;c.beginPath();c.moveTo(63,py);c.lineTo(b.w-22,py);c.stroke();c.globalAlpha=1;c.beginPath();c.moveTo(63,py);c.lineTo(Math.min(b.w-22,105),py);c.stroke();c.restore();
 wires.forEach((points,i)=>bud(c,points.at(-1)!,s.buds[i],palette,i));
 if(assets.stats){const w=s.stats.width*W,sh=w*assets.stats.naturalHeight/assets.stats.naturalWidth;c.drawImage(assets.stats,s.stats.x*W,s.stats.y*h,w,sh);}
 if(assets.logo){c.save();if(s.background==='ivory'){c.fillStyle=palette.black;round(c,20,h-64,116,46,8);c.fill();}c.globalAlpha=.85;c.drawImage(assets.logo,28,h-56,100,30);c.restore();}
}
