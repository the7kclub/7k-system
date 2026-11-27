import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
// Warp Carousel by Louis Studios — https://studios.lou15.com/?ref=21st-code
// Adapted from the supplied component: original ring geometry, spin curve,
// mesh interpolation and lens rendering, with club tokens and accessible controls.
import {useEffect, useRef, useState} from "react";

export type WarpCardDetail = "slider" | "ring" | "wave" | "cross" | "none";
export interface WarpCard {
  title: string;
  value: string;
  unit?: string;
  footer?: string;
  mesh?: string[];
  numeral?: [string, string];
  glow?: string;
  detail?: WarpCardDetail;
  accent?: string;
  labels?: string[];
}
interface WarpCarouselProps {
  cards: WarpCard[];
  index: number;
  onIndexChange: (index: number) => void;
  autoplay?: boolean;
  interval?: number;
  warp?: number;
  ariaLabel?: string;
}

const CW = 256, CH = 320, CR = 10, FOCAL = 734.103;
const G = {qA:.46401, XLA:165.774, zA:35.354, psiA:1.44638, a1:1.31454,
  a2:1.10948, qB:.74999, XB:204.525, ZB:355.405, bB:.69311, bE:.04614,
  vC:203.134, aC:229.260, kB:.01087, bP:.99129, qPR:1.01828, bPL:1.00920, qPL:1.07139};
type Pose = [number, number, number];
const mod = (a: number, n: number) => ((a % n) + n) % n;

function poseAt(q0: number): Pose {
  let q = q0;
  if (Math.abs(q) < 1) q -= G.kB * Math.sin(Math.PI * q) ** 2;
  const s = q < 0 ? -1 : 1, a = Math.abs(q), half = CW / 2;
  if (a <= G.qA) {
    const t = a / G.qA;
    const xl = -half + (G.XLA + half) * t ** G.a1;
    const zl = G.zA * t ** 4, psi = G.psiA * t ** G.a2;
    return [s * (xl + half * Math.cos(psi)), zl + half * Math.sin(psi), s * psi];
  }
  const dXL = ((G.XLA + half) * G.a1) / G.qA, dZL = G.zA * 4 / G.qA;
  const dps = G.psiA * G.a2 / G.qA;
  let Hx: number, Hz: number;
  if (a <= G.qB) {
    const L = G.qB - G.qA, t = (a - G.qA) / L;
    const hx = G.XLA + CW * Math.cos(G.psiA), hz = G.zA + CW * Math.sin(G.psiA);
    const dhx = dXL - CW * Math.sin(G.psiA) * dps, dhz = dZL + CW * Math.cos(G.psiA) * dps;
    const h00 = 2*t**3-3*t**2+1, h10 = t**3-2*t**2+t, h01 = -2*t**3+3*t**2, h11 = t**3-t**2;
    Hx = h00*hx + h10*L*dhx*G.bB + h01*G.XB + h11*L*G.vC*G.bE;
    Hz = h00*hz + h10*L*dhz*G.bB + h01*G.ZB;
  } else {
    const d = a - G.qB; Hx = G.XB + G.vC*d + G.aC*d*d; Hz = G.ZB;
  }
  const qP = s < 0 ? G.qPL : G.qPR, bP = s < 0 ? G.bPL : G.bP;
  const LP = qP-G.qA, tp = Math.min(1, (a-G.qA)/LP);
  const psi = (2*tp**3-3*tp**2+1)*G.psiA + (tp**3-2*tp**2+tp)*LP*dps*bP + (-2*tp**3+3*tp**2)*Math.PI;
  return [s*(Hx-half*Math.cos(psi)), Hz-half*Math.sin(psi), s*psi];
}

const TK = [0,3,6,8,10,11,12,13,14,16,18,21,25,30,36,45,55,70,88,110];
const TB = [0,.02175,.12069,.22549,.35493,.43254,.51436,.5952,.6751,.83199,.9709,1.12669,1.27958,1.40975,1.53561,1.68385,1.79183,1.89191,1.95233,2];
const SLOPES = (() => {
  const n = TK.length, h = TK.slice(1).map((x,i)=>x-TK[i]), dl = h.map((hi,i)=>(TB[i+1]-TB[i])/hi);
  const d = new Array<number>(n).fill(0);
  for (let k=1;k<n-1;k++) {
    if (dl[k-1]*dl[k] > 0) {
      const w1=2*h[k]+h[k-1], w2=h[k]+2*h[k-1];
      d[k]=(w1+w2)/(w1/dl[k-1]+w2/dl[k]);
    }
  }
  d[0]=d[n-1]=(dl[0]+dl[n-2])/2; return d;
})();
function spin(frames: number) {
  if (frames <= 0) return 0;
  if (frames >= 110) return 1;
  let i=0; while(i<TK.length-2 && frames>TK[i+1]) i++;
  const h=TK[i+1]-TK[i], t=(frames-TK[i])/h;
  return ((2*t**3-3*t**2+1)*TB[i]+(t**3-2*t**2+t)*h*SLOPES[i]+(-2*t**3+3*t**2)*TB[i+1]+(t**3-t**2)*h*SLOPES[i+1])/2;
}

type RGB = [number, number, number];
function color(value: string | undefined, styles: CSSStyleDeclaration): RGB {
  const s = value?.startsWith("--") ? styles.getPropertyValue(value).trim() : value || styles.getPropertyValue("--ink").trim();
  const cv=document.createElement("canvas"); cv.width=cv.height=1;
  const cx=cv.getContext("2d")!; cx.fillStyle=s; cx.fillRect(0,0,1,1);
  const d=cx.getImageData(0,0,1,1).data; return [d[0],d[1],d[2]];
}
const rgba = (c:RGB,a=1)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
function bspline(t:number) {const it=1-t; return [it**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6];}
function paintMesh(ctx:CanvasRenderingContext2D,w:number,h:number,colors:RGB[]) {
  const grid=Array.from({length:42},(_,i)=>colors[Math.round(i/41*(colors.length-1))]);
  const img=ctx.createImageData(w,h), weights=Array.from({length:w},(_,x)=> {
    const u=(x+.5)/w*5, i=Math.floor(u); return {w:bspline(u-i), ix:[-1,0,1,2].map(k=>Math.max(0,Math.min(5,i+k)))};
  });
  for(let y=0;y<h;y++) {
    const v=(y+.5)/h*6, j=Math.floor(v), wy=bspline(v-j), row=new Float32Array(18);
    for(let k=0;k<4;k++) for(let i=0;i<6;i++) {
      const c=grid[Math.max(0,Math.min(6,j-1+k))*6+i];
      for(let ch=0;ch<3;ch++) row[i*3+ch]+=c[ch]*wy[k];
    }
    for(let x=0;x<w;x++) {
      const o=(y*w+x)*4, {w:wx,ix}=weights[x];
      for(let ch=0;ch<3;ch++) {let n=0;for(let k=0;k<4;k++) n+=row[ix[k]*3+ch]*wx[k];img.data[o+ch]=n;}
      img.data[o+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
}

function paintCard(card:WarpCard,width:number,styles:CSSStyleDeclaration) {
  const cv=document.createElement("canvas");cv.width=width;cv.height=Math.round(width*CH/CW);
  const ctx=cv.getContext("2d")!;
  paintMesh(ctx,cv.width,cv.height,(card.mesh?.length?card.mesh:["--field","--bg","--mark"]).map(c=>color(c,styles)));
  const k=width/CW;ctx.scale(k,k);
  const white=color("--ink",styles), accent=color(card.accent,styles);
  const font=styles.getPropertyValue("--font-body").trim(), display=styles.getPropertyValue("--font-display").trim();
  ctx.textBaseline="alphabetic";
  const fit=(text:string,max:number,size:number,family=font)=>{
    while(size>7) {ctx.font=`300 ${size}px ${family}`;if(ctx.measureText(text).width<=max)break;size-=.5;}
  };
  ctx.fillStyle=rgba(white,.95);
  card.title.split("\n").slice(0,2).forEach((ln,i)=>{fit(ln,220,14);ctx.fillText(ln,18,36+i*19);});
  if(card.footer){fit(card.footer,220,11);ctx.fillStyle=rgba(white,.85);ctx.fillText(card.footer,18,297);}
  // Card-space dimensions are intrinsic artwork coordinates, independent of CSS size.
  if(card.detail==="ring") {
    for(let i=0;i<100;i++) {
      const a=i/100*Math.PI*2-Math.PI/2, len=i%5===0?10:5;
      ctx.strokeStyle=rgba(accent,.35+.35*(1+Math.cos(a))/2);ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(128+Math.cos(a)*78,160+Math.sin(a)*78);ctx.lineTo(128+Math.cos(a)*(78+len),160+Math.sin(a)*(78+len));ctx.stroke();
    }
  } else if(card.detail==="wave") {
    for(let i=0;i<56;i++){const hh=2+7*Math.abs(Math.sin(i*1.7+.4)*Math.cos(i*.53));ctx.fillStyle=rgba(accent,i===23?.95:.45);ctx.fillRect(43+i*3,216-hh,1,hh*2);}
  } else if(card.detail==="cross") {
    ctx.fillStyle=rgba(accent,.25);ctx.fillRect(127,80,1,160);ctx.fillRect(32,160,192,1);
  } else if(card.detail==="slider") {
    ctx.fillStyle=rgba(accent,.4);ctx.fillRect(24,215,208,1);
    const pct=Math.max(0,Math.min(100,parseFloat(card.value)||0))/100;
    ctx.beginPath();ctx.arc(28+200*pct,215,4,0,Math.PI*2);ctx.fillStyle=rgba(white);ctx.fill();
    ctx.font=`400 9px ${font}`;ctx.fillText(card.labels?.[0]||"",24,234);ctx.textAlign="right";ctx.fillText(card.labels?.[1]||"",232,234);ctx.textAlign="left";
  }
  fit(card.value,170,76,display);
  const valueFont=ctx.font, vw=ctx.measureText(card.value).width;
  ctx.font=`300 20px ${display}`;const uw=card.unit?ctx.measureText(card.unit).width+5:0;
  const x=(CW-vw-uw)/2, n0=color(card.numeral?.[0],styles),n1=color(card.numeral?.[1],styles);
  const grad=ctx.createLinearGradient(x,0,x+vw,0);grad.addColorStop(0,rgba(n0));grad.addColorStop(1,rgba(n1));
  ctx.font=valueFont;ctx.fillStyle=grad;ctx.fillText(card.value,x,185);
  if(card.unit){ctx.font=`300 20px ${display}`;ctx.fillStyle=rgba(n1);ctx.fillText(card.unit,x+vw+5,145);}
  return cv;
}

function glowShape([px,pz,ps]:Pose):[number,number,number] {
  const c=Math.cos(ps),sn=Math.sin(ps);if(c<=.02)return [0,1,0];
  const A=px,B=FOCAL+pz,tNear=B-.5*CW*Math.abs(sn);let m=0,mx=0,mxx=0;
  for(let u=-360;u<=360;u+=3){
    const h=Math.exp(-((Math.abs(u-9)/138)**4));if(h<.003)continue;
    const k=u/1.8/FOCAL,den=sn*k-c;if(Math.abs(den)<1e-4)continue;
    const s=(A-B*k)/den,t=B+s*sn;if(t<4||u/1.8/FOCAL*t*sn-t*c>=0)continue;
    const dsdk=(B*c-A*sn)/(den*den),soft=Math.min(Math.abs(dsdk/FOCAL)*2.2,40)+.5;
    const cov=Math.max(0,Math.min(1,(CW*.5-Math.abs(s))/soft+.5));if(cov<=0)continue;
    const near=Math.min(1,FOCAL/t),rel=Math.exp(-((Math.max(t-tNear,0)/36)**1.5)),w=cov*near*near*rel*c*h;
    m+=w;mx+=w*u;mxx+=w*u*u;
  }
  if(m<.5)return [0,1,0];const mu=mx/m,sd=Math.sqrt(Math.max(1,mxx/m-mu*mu)),r=Math.max(6,sd/.581);
  return [mu,r,m*3/(1.813*r)];
}

const VERT=`#version 300 es
in vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec2 uRes;
uniform float uUnit,uWarp;
uniform vec4 uPose[4];
uniform vec3 uGlowCol[4],uGlowShape[4];
uniform vec3 uBg;
out vec4 outColor;
const float F=${FOCAL.toFixed(2)},CW=256.,CH=320.,CR=10.;
float lensH(float a){
 if(a<=232.)return a;
 float k[9]=float[9](232.,238.,245.,253.,262.,275.,295.,325.,360.);
 float d[9]=float[9](1.1759,1.0671,1.0156,1.0965,.6487,.2700,-.1991,-.4782,-.0318);
 float s=232.;for(int i=0;i<8;i++){if(a<=k[i])break;float x=min(a,k[i+1]);float t=(x-k[i])/(k[i+1]-k[i]);s+=(x-k[i])*mix(1.,mix(d[i],d[i+1],t*.5),uWarp);}
 if(a>360.)s+=(a-360.)*mix(1.,d[8],uWarp);return s;
}
float lensS(float a){float t=clamp((a-262.)/93.,0.,2.);return 1.+uWarp*(.42*pow(t,1.5)+.045*smoothstep(320.,360.,a));}
float sdRound(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
vec4 shadeCard(vec4 pose,vec2 ps,float fx,float fy,out float depth){
 depth=1e9;if(pose.w<0.)return vec4(0.);
 float k=ps.x/F,c=cos(pose.z),sn=sin(pose.z),den=sn*k-c;if(abs(den)<1e-5)return vec4(0.);
 float A=pose.x,B=F+pose.y,s=(A-B*k)/den,t=B+s*sn;if(t<4.)return vec4(0.);
 float y=t*ps.y/F,dsdk=(B*c-A*sn)/(den*den),fs=min(abs(dsdk/F)*fx,48.),fyc=min(t/F*fy,48.);
 vec2 p=vec2(s,y);float d=sdRound(p,vec2(CW,CH)*.5,CR);vec2 q=abs(p)-vec2(CW,CH)*.5+CR;
 vec2 n=q.x>q.y?vec2(1.,0.):vec2(0.,1.);if(q.x>0.&&q.y>0.)n=normalize(q);
 float fp=length(vec2(fs*n.x,fyc*n.y))+1e-4;if(d>fp)return vec4(0.);
 float cov=clamp(.5-d/fp,0.,1.);if(cov<=0.)return vec4(0.);
 vec2 uv=vec2(s/CW+.5,.5-y/CH);
 vec4 tex=textureGrad(uTex,vec3(uv,pose.w),vec2(fs/CW,0.),vec2(0.,fyc/CH));depth=t;return vec4(tex.rgb,1.)*cov;
}
vec4 scene(vec2 ps,float fx,float fy){
 vec4 col[4];float dep[4];for(int i=0;i<4;i++)col[i]=shadeCard(uPose[i],ps,fx,fy,dep[i]);
 for(int i=0;i<3;i++)for(int j=0;j<3;j++)if(j<3-i&&dep[j]>dep[j+1]){float td=dep[j];dep[j]=dep[j+1];dep[j+1]=td;vec4 tc=col[j];col[j]=col[j+1];col[j+1]=tc;}
 vec4 acc=vec4(0.);for(int i=0;i<4;i++)acc+=(1.-acc.a)*col[i];return acc;
}
vec3 stage(vec2 pu,float halfH){
 vec4 sum=vec4(0.);float gH=min(halfH,288.),dy=min(abs((gH-11.)-pu.y),abs(pu.y+(gH-12.)));
 if(dy>40.)return uBg;
 for(int i=0;i<4;i++){vec3 sh=uGlowShape[i];if(sh.z<=0.)continue;float E=exp(-pow(abs(pu.x-sh.x)/sh.y,4.));if(E<.002)continue;float v=exp(-pow(dy/(18.5*(.45+.55*sqrt(E))),3.)),w=sh.z*E*v;sum+=vec4(uGlowCol[i]*w,w);}
 if(sum.a<=0.)return uBg;float I=clamp(sum.a,0.,1.);return uBg-(uBg-sum.rgb/sum.a)*pow(vec3(I),vec3(.8,1.6,1.));
}
void main(){
 vec2 pu=(gl_FragCoord.xy-.5*uRes)/uUnit;float halfH=.5*uRes.y/uUnit,au=min(abs(pu.x),360.),px=1./uUnit;vec3 bg=stage(pu,halfH);
 if(au<236.||uWarp<=0.){vec4 c=scene(pu,px,px);outColor=vec4(c.rgb+(1.-c.a)*bg,1.);return;}
 float e=.064*uWarp*smoothstep(275.,360.,au),S0=lensS(au),sg=pu.x<0.?-1.:1.;
 float blur=1.+30.*pow(smoothstep(240.,340.,au),1.5)*uWarp,fyb=1.+15.*smoothstep(280.,352.,au)*uWarp;
 float gain=1.+.17*smoothstep(285.,350.,au)*uWarp;vec3 acc;
 for(int ch=0;ch<3;ch++){
  float off=uWarp*(ch==0?-20.92:(ch==1?0.:11.91));
  float h=lensH(au)+off*smoothstep(289.8,344.9,au),h0=lensH(au-.5)+off*smoothstep(289.8,344.9,au-.5),h1=lensH(au+.5)+off*smoothstep(289.8,344.9,au+.5);
  float fx=px*max(abs(h1-h0),.02)*blur,S=S0*(ch==0?1.+e:(ch==1?1.:1.-e));
  vec4 c=scene(vec2(sg*h,pu.y/S),fx,px/S*fyb);c.rgb=min(c.rgb*gain,vec3(c.a));acc[ch]=(c.rgb+(1.-c.a)*bg)[ch];
 }
 outColor=vec4(acc,1.);
}`;

interface GLState {gl:WebGL2RenderingContext;prog:WebGLProgram;tex:WebGLTexture;buf:WebGLBuffer;loc:Record<string,WebGLUniformLocation|null>}
function createGL(canvas:HTMLCanvasElement):GLState|null {
  const gl=canvas.getContext("webgl2",{antialias:false,alpha:false,premultipliedAlpha:false});if(!gl)return null;
  const shaders:WebGLShader[]=[];
  const compile=(type:number,src:string)=>{const s=gl.createShader(type);if(!s)return null;shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);return gl.getShaderParameter(s,gl.COMPILE_STATUS)?s:null;};
  const vs=compile(gl.VERTEX_SHADER,VERT),fs=compile(gl.FRAGMENT_SHADER,FRAG),prog=gl.createProgram();
  if(!vs||!fs||!prog){shaders.forEach(s=>gl.deleteShader(s));if(prog)gl.deleteProgram(prog);return null;}
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.bindAttribLocation(prog,0,"aPos");gl.linkProgram(prog);shaders.forEach(s=>gl.deleteShader(s));
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){gl.deleteProgram(prog);return null;}
  const buf=gl.createBuffer(),tex=gl.createTexture();if(!buf||!tex){if(buf)gl.deleteBuffer(buf);if(tex)gl.deleteTexture(tex);gl.deleteProgram(prog);return null;}
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const loc:GLState["loc"]={};for(const n of ["uTex","uRes","uUnit","uPose[0]","uGlowCol[0]","uGlowShape[0]","uBg","uWarp"])loc[n]=gl.getUniformLocation(prog,n);
  return {gl,prog,tex,buf,loc};
}
function upload(st:GLState,canvases:HTMLCanvasElement[]) {
  const {gl,tex}=st,w=canvases[0].width,h=canvases[0].height;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,w,h,canvases.length,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  canvases.forEach((cv,i)=>gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,cv));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
}

export function useReducedMotion() {
  const [reduced,setReduced]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)"),change=()=>setReduced(mq.matches);change();mq.addEventListener("change",change);return()=>mq.removeEventListener("change",change);},[]);
  return reduced;
}

export function WarpCarousel({cards,index,onIndexChange,autoplay=false,interval=6,warp=1,ariaLabel=uiText("Гүйлтийн эргэдэг картууд")}:WarpCarouselProps) {
  useSiteLanguage();
  const wrap=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
  const reduced=useReducedMotion();
  const [fallback,setFallback]=useState(false);
  const props=useRef({index,onIndexChange,autoplay,interval,reduced});props.current={index,onIndexChange,autoplay,interval,reduced};
  const engine=useRef({position:index,from:index,to:index,started:0,animating:false,dragging:false,draw:()=>{},kick:()=>{}});
  const gesture=useRef<{x:number;y:number;p:number;active:boolean}|null>(null);
  const current=mod(index,Math.max(1,cards.length));

  useEffect(()=>{
    const e=engine.current;let delta=index-mod(Math.round(e.position),Math.max(1,cards.length));
    if(Math.abs(delta)>cards.length/2)delta-=Math.sign(delta)*cards.length;
    e.from=e.position;e.to=Math.round(e.position)+delta;e.started=performance.now();e.dragging=false;
    e.animating=!reduced&&Math.abs(e.to-e.position)>.001;
    if(!e.animating)e.position=e.to;e.kick();e.draw();
  },[index,cards.length,reduced]);

  useEffect(()=>{
    const root=wrap.current,cv=canvas.current;if(!root||!cv||!cards.length)return;
    let st=createGL(cv),disposed=false,raf=0,timer:ReturnType<typeof setTimeout>|undefined,inView=false;
    let W=0,H=0,unit=1,textureWidth=0,cardCanvases:HTMLCanvasElement[]=[];
    const styles=getComputedStyle(root),bg=color("--bg",styles);
    const list:Array<WarpCard>=[];while(list.length<4)list.push(...cards);
    const glows=list.map(c=>color(c.glow||"--mark",styles));
    const e=engine.current;
    setFallback(!st);
    const visible=()=>inView&&document.visibilityState==="visible";
    const poses=()=>list.map((_,c)=>({c,q:mod(c-e.position+list.length/2,list.length)-list.length/2})).sort((a,b)=>Math.abs(a.q)-Math.abs(b.q)).slice(0,4);
    const resize=()=>{
      const r=root.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5);
      W=Math.max(2,Math.round(r.width*dpr));H=Math.max(2,Math.round(r.height*dpr));
      cv.width=W;cv.height=H;unit=Math.min(W/(r.width<600?480:720),H/440);
      const want=Math.min(768,Math.max(256,Math.round(CW*unit*1.25)));
      if(st&&want!==textureWidth){cardCanvases=list.map(c=>paintCard(c,want,styles));upload(st,cardCanvases);textureWidth=want;}
    };
    const draw=()=>{
      if(disposed||!st)return;
      const {gl,prog,loc}=st,pa=new Float32Array(16),ga=new Float32Array(12),sa=new Float32Array(12);
      poses().forEach(({c,q},i)=>{
        const pose=poseAt(q),col=glows[c],shape=glowShape(pose);
        pa.set([...pose,Math.abs(q)>2.05?-1:c],i*4);ga.set(col.map(v=>v/255),i*3);sa.set(shape,i*3);
      });
      gl.viewport(0,0,W,H);gl.useProgram(prog);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,st.tex);
      gl.uniform1i(loc.uTex,0);gl.uniform2f(loc.uRes,W,H);gl.uniform1f(loc.uUnit,unit);gl.uniform4fv(loc["uPose[0]"],pa);gl.uniform3fv(loc["uGlowCol[0]"],ga);gl.uniform3fv(loc["uGlowShape[0]"],sa);gl.uniform3f(loc.uBg,bg[0]/255,bg[1]/255,bg[2]/255);gl.uniform1f(loc.uWarp,Math.max(0,Math.min(1,warp)));gl.drawArrays(gl.TRIANGLES,0,3);
    };
    const frame=(now:number)=>{
      raf=0;if(disposed||!visible())return;
      if(e.animating){const elapsed=now-e.started;e.position=e.from+(e.to-e.from)*spin(elapsed/1100*110);if(elapsed>=1100){e.position=e.to;e.animating=false;}}
      draw();if(e.animating)raf=requestAnimationFrame(frame);
    };
    const kick=()=>{if(!raf&&!disposed&&visible())raf=requestAnimationFrame(frame);};
    const schedule=()=>{
      clearTimeout(timer);
      if(visible()&&props.current.autoplay&&!props.current.reduced&&cards.length>1){
        timer=setTimeout(()=>{if(!e.dragging)props.current.onIndexChange(mod(props.current.index+1,cards.length));schedule();},Math.max(3,props.current.interval)*1000);
      }
    };
    e.draw=draw;e.kick=()=>{kick();schedule();};
    resize();draw();
    const ro=new ResizeObserver(()=>{resize();draw();});ro.observe(root);
    const io=new IntersectionObserver(entries=>{inView=entries.some(ent=>ent.isIntersecting);if(!visible()){cancelAnimationFrame(raf);raf=0;}else kick();schedule();},{threshold:.15});io.observe(root);
    const visibility=()=>{if(visible())kick();else {cancelAnimationFrame(raf);raf=0;}schedule();};document.addEventListener("visibilitychange",visibility);
    const repaint=()=>{textureWidth=0;resize();draw();};document.fonts.addEventListener("loadingdone",repaint);void document.fonts.ready.then(()=>{if(!disposed)repaint();});
    const onLost=(event:Event)=>{event.preventDefault();cancelAnimationFrame(raf);raf=0;setFallback(true);};
    const onRestored=()=>{st=createGL(cv);textureWidth=0;setFallback(!st);resize();draw();kick();};
    cv.addEventListener("webglcontextlost",onLost);cv.addEventListener("webglcontextrestored",onRestored);
    return()=>{
      disposed=true;cancelAnimationFrame(raf);clearTimeout(timer);ro.disconnect();io.disconnect();document.removeEventListener("visibilitychange",visibility);document.fonts.removeEventListener("loadingdone",repaint);cv.removeEventListener("webglcontextlost",onLost);cv.removeEventListener("webglcontextrestored",onRestored);
      e.draw=()=>{};e.kick=()=>{};
      if(st){st.gl.deleteTexture(st.tex);st.gl.deleteBuffer(st.buf);st.gl.deleteProgram(st.prog);}
    };
  },[cards,warp]);

  useEffect(()=>{engine.current.kick();},[autoplay,reduced,interval]);
  const select=(next:number)=>{if(cards.length>1)onIndexChange(mod(next,cards.length));};
  const finish=(cancelled:boolean)=>{
    const g=gesture.current,e=engine.current;if(!g)return;gesture.current=null;
    if(!g.active)return;
    e.dragging=false;
    const next=cancelled?index:Math.round(e.position);
    e.from=e.position;e.to=cancelled?g.p:next;e.started=performance.now();e.animating=!reduced;
    if(reduced)e.position=e.to;
    if(!cancelled)select(next);e.kick();e.draw();
  };
  const front=cards[current];
  return (
    <div ref={wrap} className={`warp-stage${fallback?" warp-stage--fallback":""}`} role="region"
      aria-roledescription={uiText("эргэдэг карт")} aria-label={ariaLabel} tabIndex={0}
      onKeyDown={event=>{if(event.key==="ArrowRight"||event.key==="ArrowLeft"){event.preventDefault();select(index+(event.key==="ArrowRight"?1:-1));}}}
      onPointerDown={event=>{if(event.button!==0||cards.length<2)return;gesture.current={x:event.clientX,y:event.clientY,p:engine.current.position,active:false};}}
      onPointerMove={event=>{
        const g=gesture.current;if(!g)return;
        const dx=event.clientX-g.x,dy=event.clientY-g.y;
        if(!g.active){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){gesture.current=null;return;}if(Math.abs(dx)<8)return;g.active=true;event.currentTarget.setPointerCapture(event.pointerId);engine.current.dragging=true;engine.current.animating=false;}
        const r=event.currentTarget.getBoundingClientRect(),scale=Math.min(r.width/(r.width<600?480:720),r.height/440);
        engine.current.position=g.p-dx/(scale*300);engine.current.draw();
      }}
      onPointerUp={event=>{
        const g=gesture.current;
        if(g&&!g.active&&Math.abs(event.clientX-g.x)<8){const r=event.currentTarget.getBoundingClientRect(),x=(event.clientX-r.left)/r.width;if(x>.72)select(index+1);else if(x<.28)select(index-1);}
        finish(false);
      }} onPointerCancel={()=>finish(true)}>
      <canvas ref={canvas} aria-hidden="true" />
      {fallback&&front&&<div className="warp-fallback-card" aria-hidden="true"><p>{front.title}</p><strong>{front.value}<sup>{front.unit}</sup></strong><span>{front.footer}</span></div>}
      <span className="warp-sr" aria-live={autoplay?"off":"polite"}>{front?`${front.title.replaceAll("\n"," ")}: ${front.value} ${front.unit||""}. ${front.footer||""}`:""}</span>
    </div>
  );
}
