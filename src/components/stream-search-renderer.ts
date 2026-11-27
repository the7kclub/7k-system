// Stream Search by Louis Studios — https://studios.lou15.com/?ref=21st-code
// Adapted from the supplied streams, spline sampling, Gaussian bands and glass/beam scene.
export type RGB = [number, number, number];
type ColorExpr = number | [number, number, number];
type Point = [number, number, number, number, ColorExpr?, number?];
interface Stream {pts: Point[]; rim: number; ramp?: [number, ColorExpr][]}
export interface StreamLayout {W:number;H:number;pl:number;pr:number;cx:number;cy:number;sp:number;sxL:number;sxR:number;sy:number;st:number;radius:number}
export interface StreamFrame {layout:StreamLayout;dpr:number;t:number;motion:boolean;focus:number;orb:number;keys:number[];submit:number;bg:RGB;beam:RGB;palette:RGB[]}
export interface StreamRenderer {draw:(f:StreamFrame,dirty:boolean)=>void;dispose:()=>void}
const N=64, NCH=9, CH=7;
const X0=445.5,X1=752.5,PW=X1-X0,CY=337.5;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
// Palette order: teal, lime, gold, sky, violet, indigo, pink, red, orange.
const STREAMS:Stream[]=[
  {rim:.25,pts:[[-260,30,130,36,0],[-51,58,113,27.5,0],[31,61,102,24.8,0],[86,63,58,17.4,0],[124,70,35,10.8,0,.93],[162,85,31.5,7.5,0,.86],[190,102,31.7,6.2,[0,1,.12],.86],[224.2,133,31.8,5,[0,1,.33],.89],[262.5,172,32.3,3.9,[0,1,.58],.94],[289.8,207,31.4,3.1,[0,1,.9],.98],[311,240,31.4,2.5,[1,2,.2]],[336,267,31.4,2,[1,2,.45]],[364,290,31.4,1.6,[1,2,.76]],[397,309,31.4,1.25,2],[428,318.8,31.4,1.05,[2,8,.08]],[452,324.8,34.4,1,[2,8,.14]],[468,325.6,26.8,1,[2,8,.14]]]},
  {rim:.34,pts:[[18,332.4,117.5,28,5,.92],[5,354.9,157.2,28,[5,3,.2],1.05],[-6.7,376.3,177,32.7,[5,3,.6],1.12],[-16.7,397.1,172.4,31.9,3,1.06],[-22.9,420,163.4,30.8,[4,6,.3],1.2],[-24.1,445.5,160.2,30.1,6,1.09],[-18,474.3,159.7,29.1,[6,7,.5],1.03],[-4.2,506.7,131.8,28.8,[8,6,.35],1.02],[19.1,537.9,90.6,28,[7,6,.2],1.1],[51.4,563.5,48.4,18.4,[7,6,.1],1.06],[87.8,583,41,11,7],[141.1,590,37,9.5,7],[187.4,575.9,38,7.6,7],[221.6,552.8,37.8,6,7],[244.8,527.6,36.8,5.3,[7,8,.08]],[267.8,494.5,36.3,4.5,[7,8,.16]],[289.8,457.5,36.8,3.8,[7,8,.34]],[316.8,418.6,37.3,3.1,[7,8,.55]],[348.6,386.8,36.8,2.3,[7,8,.78]],[384.4,365.1,37.6,1.6,8],[417.2,354.1,37.5,1.15,8],[448,349.1,38.4,1,8],[466,346.5,41.8,1,8]]},
  {rim:.66,ramp:[[165,4],[300,5],[340,[5,3,.5]],[382,3],[420,[4,6,.3]],[455,6]],pts:[[-78.4,417.2,87.9,28.4],[-31.8,398,84.5,25.6],[14.8,378.8,81.1,23.1],[61.1,359.6,76.1,19.4],[105.6,337.9,54.9,11.3],[135,301,50,11],[157,263,45.2,8.6],[186,222,44.2,7.4],[222,191,43.2,5.6],[264,173,43.2,4],[305,167,43.2,3],[345,173,44.2,2.1],[381,190,44.2,1.3],[411,215,43.7,1.05],[434,243,43.7,1],[450,271,43.2,1],[461.5,296,44,1],[466,309,43.7,1],[467,320,38,1]]},
];

export function streamLayout(W:number,H:number,fieldMin:number):StreamLayout {
  const s0=Math.max(.001,Math.min(W/1200,H/675));
  const width=Math.min(W-72,Math.max(fieldMin,PW*s0));
  const sp=width/PW,cy=H/2,cx=W/2,pl=cx-width/2,pr=cx+width/2;
  const sy=Math.min(H/675,sp*.9),sxL=Math.max(.08,pl/X0),sxR=Math.max(.08,(W-pr)/(1200-X1));
  return {W,H,pl,pr,cx,cy,sp,sxL,sxR,sy,st:Math.sqrt(sxL*sy),radius:Math.max(26,30.5*sp)};
}
const mapX=(L:StreamLayout,x:number)=>x<X0?L.pl-(X0-x)*L.sxL:x>X1?L.pr+(x-X1)*L.sxR:L.pl+(x-X0)*L.sp;
const mapY=(L:StreamLayout,y:number)=>L.cy+(y-CY)*L.sy;
function resolve(c:ColorExpr,pal:RGB[]):RGB {return typeof c==="number"?pal[c]:pal[c[0]].map((v,i)=>mix(v,pal[c[1]][i],c[2])) as RGB;}
function rampColor(ramp:[number,ColorExpr][],y:number,pal:RGB[]):RGB {
  if(y<=ramp[0][0])return resolve(ramp[0][1],pal);
  for(let i=1;i<ramp.length;i++)if(y<=ramp[i][0]){const a=resolve(ramp[i-1][1],pal),b=resolve(ramp[i][1],pal),t=(y-ramp[i-1][0])/(ramp[i][0]-ramp[i-1][0]);return a.map((v,j)=>mix(v,b[j],t)) as RGB;}
  return resolve(ramp[ramp.length-1][1],pal);
}
function catmull(a:number,b:number,c:number,d:number,t:number){return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);}
interface Sample {x:number;y:number;s:number;h:number;sig:number;c:RGB}
function sampleStream(def:Stream,L:StreamLayout,pal:RGB[]):Sample[] {
  const pts=def.pts,cols=pts.map(p=>{const c=def.ramp?rampColor(def.ramp,p[1],pal):resolve(p[4]??0,pal);return c.map(v=>v*(p[5]??1)) as RGB;});
  const dense:Sample[]=[];
  for(let i=0;i<pts.length-1;i++)for(let k=0;k<24;k++){
    const i0=Math.max(0,i-1),i3=Math.min(pts.length-1,i+2),t=k/24;
    const at=(j:number)=>catmull(pts[i0][j] as number,pts[i][j] as number,pts[i+1][j] as number,pts[i3][j] as number,t);
    dense.push({x:mapX(L,at(0)),y:mapY(L,at(1)),s:0,h:Math.max(4,at(2))/2*L.st,sig:Math.max(.4,at(3))*L.st,c:[0,1,2].map(j=>clamp(catmull(cols[i0][j],cols[i][j],cols[i+1][j],cols[i3][j],t),0,1)) as RGB});
  }
  const p=pts[pts.length-1];dense.push({x:mapX(L,p[0]),y:mapY(L,p[1]),s:0,h:p[2]/2*L.st,sig:p[3]*L.st,c:cols[cols.length-1]});
  for(let i=1;i<dense.length;i++)dense[i].s=dense[i-1].s+Math.hypot(dense[i].x-dense[i-1].x,dense[i].y-dense[i-1].y);
  const total=dense[dense.length-1].s,out:Sample[]=[];let j=0;
  for(let n=0;n<N;n++){
    const target=n/(N-1)*total;while(j<dense.length-2&&dense[j+1].s<target)j++;
    const a=dense[j],b=dense[j+1],t=b.s>a.s?clamp((target-a.s)/(b.s-a.s),0,1):0;
    out.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),s:target,h:mix(a.h,b.h,t),sig:mix(a.sig,b.sig,t),c:a.c.map((v,i)=>mix(v,b.c[i],t)) as RGB});
  }
  return out;
}
function streamData(f:StreamFrame){
  const streams=STREAMS.map(d=>sampleStream(d,f.layout,f.palette)),data=new Float32Array(N*10*4),lens:number[]=[],starts:number[]=[],boxes:number[]=[],chunks:number[]=[];
  streams.forEach((ss,i)=>{
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    ss.forEach((p,n)=>{
      data.set([p.x,p.y,p.s,p.h],(i*3*N+n)*4);data[(i*3+1)*N*4+n*4]=p.sig;data.set([...p.c,1],((i*3+2)*N+n)*4);
      const pad=p.h+3.6*p.sig+24*f.layout.st+6;x0=Math.min(x0,p.x-pad);y0=Math.min(y0,p.y-pad);x1=Math.max(x1,p.x+pad);y1=Math.max(y1,p.y+pad);
    });
    lens.push(ss[N-1].s);starts.push((ss.find(p=>p.sig<9*f.layout.st)??ss[0]).s);boxes.push(x0,y0,x1,y1);
    for(let c=0;c<NCH;c++){
      const points=ss.slice(c*CH,c*CH+CH+1),cx=points.reduce((s,p)=>s+p.x,0)/points.length,cy=points.reduce((s,p)=>s+p.y,0)/points.length;
      let r=0,sig=0;points.forEach(p=>{r=Math.max(r,Math.hypot(p.x-cx,p.y-cy)+p.h);sig=Math.max(sig,p.sig+7*f.layout.st);});
      chunks.push(cx,cy,r+4*sig+2,r+4*Math.hypot(sig,14*f.layout.st)+2);
    }
  });
  for(let n=0;n<N;n++)data.set([...rampColor(STREAMS[2].ramp!,100+500*n/(N-1),f.palette),1],(9*N+n)*4);
  return {streams,data,lens,starts,boxes,chunks};
}

const VERT=`#version 300 es
in vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uData;
uniform vec2 uSize;
uniform float uDpr,uT,uMotion,uFocus,uOrb,uKeys[6],uSubmit;
uniform vec3 uBg,uBeam,uLen,uS0,uRimK;
uniform vec4 uPill,uMap,uBox[3],uChunk[27];
uniform float uSt;
out vec4 frag;
float erfA(float x){float x2=x*x,ax=.147*x2;float r=sqrt(max(0.,1.-exp(-x2*(1.2732395+ax)/(1.+ax))));return x<0.?-r:r;}
float band(float d,float h,float s){float k=.70710678/max(s,.35/uDpr);return .5*(erfA((h-d)*k)+erfA((h+d)*k));}
float edgeBand(float sd,float h,float s){float k=.70710678/max(s,.35/uDpr);return .5*(erfA(-sd*k)+erfA((sd+2.*h)*k));}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
struct Hit{vec2 off;float sd;float d;float s;float h;float sig;vec3 c;};
Hit nearest(int i,vec2 p,float tau,bool glass){
 int row=i*3;float m=1e20,W=0.,S=0.;vec2 Q=vec2(0.);
 for(int c=0;c<9;c++){
  vec4 C=uChunk[i*9+c];if(length(p-C.xy)>(glass?C.w:C.z)+8.*tau)continue;
  int j0=c*7;vec4 a=texelFetch(uData,ivec2(j0,row),0);
  for(int j=j0+1;j<=j0+7;j++){
   vec4 b=texelFetch(uData,ivec2(j,row),0);vec2 ab=b.xy-a.xy,ap=p-a.xy;
   float u=clamp(dot(ap,ab)/max(dot(ab,ab),1e-6),0.,1.);vec2 q=a.xy+ab*u;float sd=length(p-q)-mix(a.w,b.w,u);
   if(sd<m){float r=exp((sd-m)/tau);W*=r;S*=r;Q*=r;m=sd;}
   float w=exp((m-sd)/tau);W+=w;S+=w*mix(a.z,b.z,u);Q+=w*q;a=b;
  }
 }
 Hit H;H.sd=min(m,1e4);H.s=S/max(W,1e-6);H.off=p-Q/max(W,1e-6);H.d=length(H.off);
 float f=clamp(H.s/uLen[i],0.,1.)*63.;int k0=int(floor(f)),k1=min(k0+1,63);float t=fract(f);
 H.h=mix(texelFetch(uData,ivec2(k0,row),0).w,texelFetch(uData,ivec2(k1,row),0).w,t);
 H.sig=mix(texelFetch(uData,ivec2(k0,row+1),0).x,texelFetch(uData,ivec2(k1,row+1),0).x,t);
 H.c=mix(texelFetch(uData,ivec2(k0,row+2),0).rgb,texelFetch(uData,ivec2(k1,row+2),0).rgb,t);return H;
}
float comet(float d,float w){float g=d>0.?d/(.6*w):d/(2.2*w);return exp(-g*g);}
float idleU(int i){return fract(uT/10.+.13-.16*float(i))*1.9-.4;}
float keyU(float age){return -.1+age/.45;}
float sendU(float age){return -.15+age/.45;}
float flow(int i,float s){
 if(uMotion<.5)return 0.;float w=60.*uSt,s0=uS0[i],run=uLen[i]-s0,u=idleU(i);
 float e=.6*smoothstep(-.12,.05,u)*(1.-smoothstep(1.,1.12,u))*comet(s-(s0+u*run),w);
 for(int k=0;k<6;k++)if(uKeys[k]>=0.)e+=.6*comet(s-(s0+keyU(uKeys[k])*run),w)*smoothstep(0.,.05,uKeys[k]);
 if(uSubmit>=0.)e+=2.*comet(s-(s0+sendU(uSubmit)*run),w*1.7);return e;
}
vec3 arrivals(float dx,float sp){
 vec3 r=vec3(0.);if(uMotion<.5)return r;vec3 runs=uLen-uS0;float runMax=max(runs.x,max(runs.y,runs.z));
 for(int k=0;k<6;k++)if(uKeys[k]>=0.){
  float past=(keyU(uKeys[k])-1.)*runMax,gp=past/(80.*sp),gg=(dx-past*3.2)/(70.*sp);
  r.x+=.42*exp(-gp*gp);r.y+=.55*exp(-gg*gg)*step(-30.*sp,past)*exp(-max(past,0.)/(900.*sp));r.z+=.35*exp(-gp*gp);
 }
 if(uSubmit>=0.){
  float past=(sendU(uSubmit)-1.)*runMax,gp=past/(140.*sp),front=past*3.4,gg=(dx-front)/(110.*sp);
  r.x+=1.1*exp(-gp*gp);r.y+=1.6*exp(-gg*gg)*step(-40.*sp,past);r.y+=.9*(1.-smoothstep(front-60.*sp,front+40.*sp,dx))*step(0.,past)*exp(-max(uSubmit-.55,0.)/.45);r.z+=1.2*exp(-gp*gp);
 }return r;
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;
 float sp=uMap.x,sxL=uMap.y,sxR=uMap.z,sy=uMap.w;vec2 pc=uPill.xy;float halfL=uPill.z,rad=uPill.w,plx=pc.x-halfL,prx=pc.x+halfL;
 float xd=p.x<plx?445.5-(plx-p.x)/sxL:(p.x>prx?752.5+(p.x-prx)/sxR:445.5+(p.x-plx)/sp),yd=337.5+(p.y-pc.y)/sy;
 float spill=.06*exp(-pow((xd+20.)/300.,2.))*smoothstep(-160.,20.,yd)*(1.-smoothstep(655.,835.,yd));vec3 col=mix(uBg,uBeam,spill);
 vec2 q=abs(p-pc)-vec2(halfL-rad,0.);float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;bool nearPill=sd<2.;vec3 fCol=vec3(0.);float fA=0.;
 for(int i=0;i<3;i++){
  vec4 bx=uBox[i];if(p.x<bx.x||p.y<bx.y||p.x>bx.z||p.y>bx.w)continue;
  Hit H=nearest(i,p,(2.+9.*(1.-smoothstep(0.,300.,xd)))*uSt,nearPill);if(H.sd>9e3)continue;
  if(i==2){float fy=clamp((yd-100.)/500.,0.,1.)*63.;int r0=int(floor(fy));H.c=mix(texelFetch(uData,ivec2(r0,9),0).rgb,texelFetch(uData,ivec2(min(r0+1,63),9),0).rgb,fract(fy));}
  float a=edgeBand(H.sd,H.h,H.sig),up=dot(H.off,vec2(.39,-.92))/(H.h+.6*H.sig),soft=H.h/(H.h+1.4*H.sig);
  float rim=clamp(smoothstep(-.1,.85,up)*uRimK[i]*soft+smoothstep(.55,1.05,H.d/(H.h+H.sig))*.1*soft,0.,.85)*(1.-.8*smoothstep(8.*uSt,20.*uSt,H.sig));
  vec3 c=mix(H.c,uBeam,rim);float sharp=1.-.85*smoothstep(7.*uSt,14.*uSt,H.sig),e=1.-exp(-flow(i,H.s)*sharp*(1.+.6*uFocus));
  c=c*(1.+.08*uFocus+.32*e)+uBeam*(.07*e);a+=(1.-a)*edgeBand(H.sd,H.h,H.sig+7.*uSt)*.25*e;col=mix(col,c,a);
  if(nearPill){float fa=edgeBand(H.sd,H.h,length(vec2(H.sig,14.*uSt)));fCol=mix(fCol,c,fa);fA+=fa*(1.-fA);}
 }
 float dx=p.x-prx;vec3 arr=arrivals(dx,sp);
 if(nearPill){
  float xp=445.5+(p.x-plx)/sp,vy=(p.y-pc.y)/rad;
  float g=min(-.5+1.0753*exp(-(xp-445.5)/64.09)+.9495*exp(-(752.5-xp)/373.1),.86)*(1.+.1115*vy*vy);
  g*=1.+.1*uFocus+arr.x*.6*exp(-(xp-445.5)/80.);
  vec3 body=mix(uBg,uBeam,clamp(g,0.,1.)*.43),frost=fA>1e-4?mix(fCol/fA,uBeam,.2):body,pcol=mix(body,frost,clamp(fA,0.,1.)*.42);
  float rimW=max(1.2,1.35*sp),rimMask=smoothstep(-rimW-1./uDpr,-.4/uDpr,sd)*(1.-smoothstep(-.4/uDpr,.6/uDpr,sd));
  pcol=mix(pcol,uBeam,rimMask*(.08+.24*fA+.3*uFocus));col=mix(col,pcol,clamp(.5-sd*uDpr,0.,1.));
 }
 if(uFocus>0.&&sd>0.)col=mix(col,uBeam,uFocus*.1*exp(-sd/(7.*sp)));
 vec2 od=p-vec2(prx,pc.y);float orr=length(od)/sp,rr=max(orr-12.4,0.),pillCov=clamp(.5-sd*uDpr,0.,1.);
 float halo=(.331*exp(-rr/5.4)+.343*exp(-rr/13.1))*(1.+.3*uFocus+.5*uOrb+arr.z);
 halo=halo*(1.-pillCov)+pillCov*1.2271*exp(-orr/17.894)*(1.+.3*uFocus+.5*uOrb+arr.z);
 float bxd=752.5+dx/sxR,dyb=(p.y-pc.y)/sp,bsig=.6+5.7e-4*pow(max(bxd-810.,0.),1.722);
 float bI=clamp(1.-.00177*(bxd-770.)+.00014*max(bxd-880.,0.),0.,1.)*(1.+.12*uFocus);
 float beam=bI*(1.+arr.y*2.2)*band(abs(dyb),5.5*(1.+.25*min(arr.y,2.)),bsig+arr.y*1.5)*smoothstep(-2.*sp,4.*sp,dx);
 float cone=.065*smoothstep(800.,1250.,bxd)*exp(-pow(yd-337.5,2.)/11250.)*(1.+.4*uFocus+arr.y*.5);
 float glow=clamp(halo+beam+cone+.02*exp(-rr/25.)*(1.-pillCov),0.,1.);col=1.-(1.-col)*(1.-uBeam*glow);
 float disc=.5*(1.-erfA((orr-12.4*(1.+.08*arr.z))/(1.41421*1.19)));col=mix(col,min(uBeam*(1.+.04*uOrb),vec3(1.)),disc);
 col+=(hash(gl_FragCoord.xy)+hash(gl_FragCoord.xy+19.19)-1.)/255.;frag=vec4(clamp(col,0.,1.),1.);
}`;

export function createStreamGL(canvas:HTMLCanvasElement):StreamRenderer|null {
  let gl:WebGL2RenderingContext|null=null;
  try{gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"low-power"});}catch{return null;}
  if(!gl)return null;const g=gl,shaders:WebGLShader[]=[];
  const shader=(type:number,src:string)=>{const s=g.createShader(type);if(!s)return null;shaders.push(s);g.shaderSource(s,src);g.compileShader(s);return g.getShaderParameter(s,g.COMPILE_STATUS)?s:null;};
  const vs=shader(g.VERTEX_SHADER,VERT),fs=shader(g.FRAGMENT_SHADER,FRAG),prog=g.createProgram();
  if(!vs||!fs||!prog){shaders.forEach(s=>g.deleteShader(s));if(prog)g.deleteProgram(prog);return null;}
  g.attachShader(prog,vs);g.attachShader(prog,fs);g.bindAttribLocation(prog,0,"aPos");g.linkProgram(prog);shaders.forEach(s=>g.deleteShader(s));
  if(!g.getProgramParameter(prog,g.LINK_STATUS)){g.deleteProgram(prog);return null;}
  const buf=g.createBuffer(),vao=g.createVertexArray(),tex=g.createTexture();
  if(!buf||!vao||!tex){if(buf)g.deleteBuffer(buf);if(vao)g.deleteVertexArray(vao);if(tex)g.deleteTexture(tex);g.deleteProgram(prog);return null;}
  g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
  g.bindTexture(g.TEXTURE_2D,tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  const u:Record<string,WebGLUniformLocation|null>={};for(const key of ["uData","uSize","uDpr","uT","uMotion","uFocus","uOrb","uKeys[0]","uSubmit","uBg","uBeam","uPill","uMap","uSt","uLen","uS0","uRimK","uBox[0]","uChunk[0]"])u[key]=g.getUniformLocation(prog,key);
  let data:ReturnType<typeof streamData>|null=null;
  return {
    draw(f,dirty){
      if(g.isContextLost())return;const L=f.layout,w=Math.max(1,Math.round(L.W*f.dpr)),h=Math.max(1,Math.round(L.H*f.dpr));if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
      g.useProgram(prog);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
      if(dirty||!data){data=streamData(f);g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,N,10,0,g.RGBA,g.FLOAT,data.data);}
      g.viewport(0,0,w,h);g.uniform1i(u.uData,0);g.uniform2f(u.uSize,L.W,L.H);g.uniform1f(u.uDpr,f.dpr);g.uniform1f(u.uT,f.t);g.uniform1f(u.uMotion,f.motion?1:0);g.uniform1f(u.uFocus,f.focus);g.uniform1f(u.uOrb,f.orb);g.uniform1fv(u["uKeys[0]"],new Float32Array(f.keys));g.uniform1f(u.uSubmit,f.submit);
      g.uniform3fv(u.uBg,f.bg);g.uniform3fv(u.uBeam,f.beam);g.uniform4f(u.uPill,L.cx,L.cy,(L.pr-L.pl)/2,L.radius);g.uniform4f(u.uMap,L.sp,L.sxL,L.sxR,L.sy);g.uniform1f(u.uSt,L.st);g.uniform3fv(u.uLen,data.lens);g.uniform3fv(u.uS0,data.starts);g.uniform3fv(u.uRimK,STREAMS.map(s=>s.rim));g.uniform4fv(u["uBox[0]"],new Float32Array(data.boxes));g.uniform4fv(u["uChunk[0]"],new Float32Array(data.chunks));g.bindVertexArray(vao);g.drawArrays(g.TRIANGLES,0,3);
    },
    dispose(){g.deleteBuffer(buf);g.deleteTexture(tex);g.deleteVertexArray(vao);g.deleteProgram(prog);},
  };
}

const css=(c:RGB,a=1)=>`rgba(${c.map(v=>Math.round(clamp(v,0,1)*255)).join(",")},${a})`;
export function createStream2D(canvas:HTMLCanvasElement):StreamRenderer|null {
  const ctx=canvas.getContext("2d");if(!ctx)return null;
  let streams:Sample[][]=[];
  return {draw(f,dirty){
    const L=f.layout,w=Math.max(1,Math.round(L.W*f.dpr)),h=Math.max(1,Math.round(L.H*f.dpr));if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    ctx.setTransform(f.dpr,0,0,f.dpr,0,0);ctx.filter="none";ctx.fillStyle=css(f.bg);ctx.fillRect(0,0,L.W,L.H);
    if(dirty||!streams.length)streams=streamData(f).streams;
    streams.forEach(ss=>{ctx.lineCap="round";for(let i=1;i<ss.length;i++){
      const a=ss[i-1],b=ss[i];ctx.filter=`blur(${(a.sig+b.sig)/2}px)`;ctx.strokeStyle=css(a.c);ctx.lineWidth=a.h+b.h;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }});
    ctx.filter="none";const grad=ctx.createLinearGradient(L.pl,0,L.pr,0);
    grad.addColorStop(0,css(f.palette[8],.7));grad.addColorStop(.25,css(f.bg,.95));grad.addColorStop(.75,css(f.bg,.95));grad.addColorStop(1,css(f.beam,.5));
    ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(L.pl,L.cy-L.radius,L.pr-L.pl,L.radius*2,L.radius);ctx.fill();ctx.strokeStyle=css(f.beam,.2+.35*f.focus);ctx.lineWidth=1;ctx.stroke();
    const beam=ctx.createLinearGradient(L.pr,0,L.W,0);beam.addColorStop(0,css(f.beam,.95));beam.addColorStop(1,css(f.beam,.05));ctx.fillStyle=beam;ctx.fillRect(L.pr,L.cy-5.5*L.sp,L.W-L.pr,11*L.sp);
    const halo=ctx.createRadialGradient(L.pr,L.cy,0,L.pr,L.cy,44*L.sp);halo.addColorStop(0,css(f.beam,.8));halo.addColorStop(1,css(f.beam,0));ctx.fillStyle=halo;ctx.fillRect(L.pr-44*L.sp,L.cy-44*L.sp,88*L.sp,88*L.sp);ctx.fillStyle=css(f.beam);ctx.beginPath();ctx.arc(L.pr,L.cy,10*L.sp,0,Math.PI*2);ctx.fill();
  },dispose(){}};
}
