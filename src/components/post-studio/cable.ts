import {clamp,type Point,W} from './model';
interface Particle extends Point {oldX:number;oldY:number;fixed:boolean}
interface Link {a:number;b:number;length:number}
const STEM=16,BRANCH=12;
export class Cable {
 readonly nodes:Particle[]=[];
 readonly links:Link[]=[];
 readonly ends:[number,number]=[STEM+BRANCH,STEM+2*BRANCH];
 readonly paths:number[][]=[];
 constructor(public height:number,anchor:Point){
  const add=(p:Point)=>{this.nodes.push({...p,oldX:p.x,oldY:p.y,fixed:false});return this.nodes.length-1;};
  const split={x:anchor.x-90,y:anchor.y-height*.18};
  for(let i=0;i<=STEM;i++){
   add({x:anchor.x+(split.x-anchor.x)*i/STEM,y:anchor.y+(split.y-anchor.y)*i/STEM});
   if(i)this.links.push({a:i-1,b:i,length:height*.44/STEM});
  }
  for(let side=0;side<2;side++){
   let previous=STEM;const path=Array.from({length:STEM+1},(_,i)=>i);
   for(let i=1;i<=BRANCH;i++){
    const index=add({x:split.x+((side?W*.62:W*.22)-split.x)*i/BRANCH,y:split.y+(height*.25-split.y)*i/BRANCH});
    this.links.push({a:previous,b:index,length:height*.3/BRANCH});path.push(index);previous=index;
   }
   this.paths.push(path);
  }
 }
 point(side:number):Point{return this.nodes[this.ends[side]];}
 step(anchor:Point,pins:[Point|null,Point|null],drag:[Point|null,Point|null],dt=1/60){
  const fixed=new Map<number,Point>([[0,anchor]]);
  this.ends.forEach((index,side)=>{const p=drag[side]??pins[side];if(p)fixed.set(index,p);});
  const factor=clamp(dt*60,.3,1.5),damping=Math.pow(.982,factor),gravity=this.height*.0011*factor*factor;
  this.nodes.forEach((n,i)=>{
   n.fixed=fixed.has(i);const p=fixed.get(i);
   if(p){n.x=n.oldX=p.x;n.y=n.oldY=p.y;return;}
   const vx=(n.x-n.oldX)*damping,vy=(n.y-n.oldY)*damping;n.oldX=n.x;n.oldY=n.y;n.x+=vx;n.y+=vy+gravity;
  });
  for(let iteration=0;iteration<38;iteration++){
   // Alternate the solve direction to distribute tension through long cables.
   const list=iteration%2?this.links:[...this.links].reverse();
   for(const link of list){
    const a=this.nodes[link.a],b=this.nodes[link.b],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.00001;
    const wa=a.fixed?0:1,wb=b.fixed?0:1;if(!(wa+wb))continue;
    const correction=(d-link.length)/d/(wa+wb);
    a.x+=dx*correction*wa;a.y+=dy*correction*wa;b.x-=dx*correction*wb;b.y-=dy*correction*wb;
   }
   const a=this.point(0) as Particle,b=this.point(1) as Particle,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
   if(d<144&&!(a.fixed&&b.fixed)){
    const ux=d>.01?dx/d:1,uy=d>.01?dy/d:0,push=(144-d)/(Number(!a.fixed)+Number(!b.fixed));
    if(!a.fixed){a.x-=ux*push;a.y-=uy*push;}if(!b.fixed){b.x+=ux*push;b.y+=uy*push;}
   }
   for(const n of this.nodes)if(!n.fixed){n.x=clamp(n.x,8,W-8);n.y=clamp(n.y,8,this.height-28);}
  }
  // Pinned endpoints are exact, even under unusually large drag distances.
  for(const [i,p] of fixed){this.nodes[i].x=p.x;this.nodes[i].y=p.y;}
 }
 snapshot(){return this.paths.map(path=>path.map(i=>({x:this.nodes[i].x,y:this.nodes[i].y})));}
}
