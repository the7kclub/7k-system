// Louis Studios Soft Tabs glass: the supplied lens, frost, rim and stationary colour lobes.
const VERT=`attribute vec2 aPos;uniform vec2 uFull;varying vec2 vP;void main(){vP=vec2(aPos.x,-aPos.y)*.5*uFull;gl_Position=vec4(aPos,0.,1.);}`;
const FRAG=`precision highp float;
varying vec2 vP;
uniform vec2 uHalf;uniform float uRad;uniform float uPx;uniform float uIris;uniform float uPress;uniform float uGrain;uniform float uGlow;uniform vec2 uSheen;uniform vec4 uDrift;
uniform vec3 uMistCol;uniform vec3 uSkyCol;uniform vec3 uPeriCol;uniform vec3 uRoseCol;uniform vec3 uTealCol;uniform vec3 uSlateCol;uniform vec3 uDeepCol;uniform vec3 uShadowCol;
float sdBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float blob(vec2 p,vec2 c,vec2 h,float r,float soft){return 1.-smoothstep(-soft,soft,sdBox(p-c,h,r));}
vec3 satb(vec3 c,float k){float l=dot(c,vec3(.2126,.7152,.0722));return clamp(vec3(l)+(c-vec3(l))*k,0.,1.);}
vec4 over(vec4 top,vec4 under){return top+under*(1.-top.a);}
void main(){
 vec2 p=vP;float d=sdBox(p,uHalf,uRad);vec2 u=p/uHalf;
 float ds=sdBox(p-vec2(0.,12.),uHalf-vec2(4.,6.),uRad-6.);
 float sh=(1.-smoothstep(-10.,16.,ds))*.55*(1.-.25*uPress);vec4 res=vec4(uShadowCol*sh,sh);
 float ang=atan(p.y/uHalf.y,p.x/uHalf.x)-uIris;
 float wRose=pow(max(cos(ang-.1),0.),1.75),wMist=pow(max(cos(ang+2.25),0.),1.6),wTop=pow(max(-sin(ang),0.),2.),wLeft=pow(max(-cos(ang),0.),2.),wCy=pow(max(cos(ang+2.),0.),1.5);
 vec3 cyanCol=satb(uMistCol,2.);vec3 rimCol=mix(vec3(1.),mix(uSkyCol,uPeriCol,.5),.4);rimCol=mix(rimCol,uRoseCol,wRose);rimCol=mix(rimCol,uMistCol,wMist*.9);
 float rimStr=(1.-.6*wTop*(1.-wRose))*(1.+.22*uGlow),rimW=13.+12.*wRose+12.*wLeft;
 float og=exp(-max(d,0.)/3.6)*step(0.,d);vec3 glowCol=mix(rimCol,cyanCol,wCy*.6);glowCol=mix(glowCol,mix(uPeriCol,uRoseCol,.4),max(sin(ang),0.)*.6);
 float ga=min(og*(.55*wRose+.25*(1.-wRose))*rimStr,1.);res=over(vec4(glowCol*ga,ga),res);
 vec3 col=mix(uSkyCol,uPeriCol,smoothstep(-.55,.53,u.y));float hl=1.-smoothstep(0.,1.,length((u-vec2(-.98,-.6))*vec2(.95,1.3)));col=mix(col,uMistCol,hl*.85);
 col=mix(col,cyanCol,(1.-smoothstep(0.,.55,length((u-vec2(-.62,-.05))*vec2(1.,.8))))*.35);col=mix(col,satb(uSkyCol,2.2),(1.-smoothstep(0.,.5,length((u-vec2(0.,-.1))*.8)))*.8);
 float lensE=smoothstep(-17.6,0.,d);vec2 pl=p*(.95*(1.-.28*lensE*lensE));vec2 q=pl*vec2(111./uHalf.x,1.);
 vec2 cl=vec2(-52.,16.5)+uDrift.xy;float bL=blob(q,cl,vec2(25.,40.),22.,14.);vec3 lobe=satb(uPeriCol*.78,1.24);vec3 cL=mix(uTealCol,lobe,smoothstep(-14.,34.,q.y-cl.y));cL=mix(cL,lobe,smoothstep(4.,26.,q.x-cl.x)*smoothstep(0.,30.,q.y-cl.y)*.85);col=mix(col,cL,bL*.874);
 vec2 cs=vec2(49.,-19.5)+uDrift.zw;col=mix(col,uSlateCol,blob(q,cs,vec2(27.,24.),14.,15.)*.9);
 vec2 cd=vec2(54.,2.)+uDrift.zw*1.15;float notch=-6.*exp(-pow((q.x-cd.x+15.4)/8.,2.));float bD=blob(q,cd,vec2(28.5,32.),13.5,5.)*smoothstep(-21.+notch,3.+notch,q.y-cd.y);vec3 cD=mix(mix(uDeepCol,uTealCol,.5),uDeepCol*.8,smoothstep(-15.,21.8,q.y-cd.y));col=mix(col,cD,bD);
 vec3 mistLight=mix(uMistCol,vec3(1.),.45);col=mix(col,mistLight,uGlow*.07);
 float sa=u.x*.86+u.y*.42;float sw=exp(-pow((sa-uSheen.x)/.34,2.))*uSheen.y*smoothstep(1.,-6.,d)*(1.-.8*bD)*(1.-.5*bL);col=mix(col,mistLight,clamp(sw*.3,0.,1.));
 float band=exp(-pow(max(-d-1.5,0.)/rimW,2.2));col=mix(col,rimCol,band*rimStr);
 float wc=pow(max(cos(ang-3.3416),0.),3.);float cres=exp(-pow(max(-d-2.,0.)/16.,2.5))*wc;col=mix(col,vec3(1.),clamp(cres,0.,1.));
 float cyb=exp(-pow((d+2.)/6.,2.))*wCy;col=mix(col,cyanCol,clamp(cyb*.6,0.,1.));
 float line=exp(-pow((d+4.7)/3.,2.))*smoothstep(.15,.75,u.y)*(1.-wRose*.6);col=mix(col,vec3(1.),line*.4);
 col=mix(col,uPeriCol,uPress*.2*smoothstep(-26.,-2.,d)*smoothstep(.4,-.9,u.y));col+=(hash(floor(gl_FragCoord.xy))-.5)*.018*uGrain;
 float e=max(3.-1.5*wLeft,.75/uPx);float cov=smoothstep(e,-e,d);res=over(vec4(clamp(col,0.,1.)*cov,cov),res);gl_FragColor=res;
}`;
const NAMES=['uFull','uHalf','uRad','uPx','uIris','uPress','uGrain','uGlow','uSheen','uDrift','uMistCol','uSkyCol','uPeriCol','uRoseCol','uTealCol','uSlateCol','uDeepCol','uShadowCol'];
function rgb(value:string){const h=value.trim().replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);}
export function createSoftGlass(canvas:HTMLCanvasElement,root:HTMLElement){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});if(!gl)return null;
 const shader=(type:number,src:string)=>{const s=gl.createShader(type);if(!s)return null;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;};
 const vs=shader(gl.VERTEX_SHADER,VERT),fs=shader(gl.FRAGMENT_SHADER,FRAG);if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return null;}
 const program=gl.createProgram()!;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.useProgram(program);const a=gl.getAttribLocation(program,'aPos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const uniforms=Object.fromEntries(NAMES.map(n=>[n,gl.getUniformLocation(program,n)]));const style=getComputedStyle(root);
 for(const [uniform,token] of [['uMistCol','mist'],['uSkyCol','sky'],['uPeriCol','peri'],['uRoseCol','rose'],['uTealCol','teal'],['uSlateCol','slate'],['uDeepCol','deep'],['uShadowCol','shadow']]){const c=rgb(style.getPropertyValue('--soft-'+token));gl.uniform3f(uniforms[uniform],c[0],c[1],c[2]);}
 return {draw(t:number,press:number,glow:number,sheen:number){
  if(gl.isContextLost())return;
  const dpr=Math.min(window.devicePixelRatio||1,2),box=canvas.getBoundingClientRect(),cap=canvas.parentElement!.getBoundingClientRect(),k=cap.height/154;
  const w=Math.round(box.width*dpr),h=Math.round(box.height*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.useProgram(program);gl.uniform2f(uniforms.uFull,box.width/k,box.height/k);gl.uniform2f(uniforms.uHalf,cap.width/k/2,77);gl.uniform1f(uniforms.uRad,75);gl.uniform1f(uniforms.uPx,k*dpr);
  const ph=2*Math.PI*t/10;gl.uniform1f(uniforms.uIris,.32*Math.sin(ph));gl.uniform1f(uniforms.uPress,press);gl.uniform1f(uniforms.uGlow,glow);gl.uniform1f(uniforms.uGrain,1);
  const x=sheen/1.6,valid=x>=0&&x<=1,smooth=x*x*x*(x*(x*6-15)+10);gl.uniform2f(uniforms.uSheen,valid?-1.5+3*smooth:0,valid?Math.sin(Math.PI*x)**2:0);gl.uniform4f(uniforms.uDrift,2.5*Math.sin(ph),2*Math.sin(2*ph+.6)-2*Math.sin(.6),-1.5*Math.sin(ph+.9)+1.5*Math.sin(.9),Math.sin(2*ph));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 },destroy(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}};
}
