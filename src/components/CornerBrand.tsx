import {useEffect, useRef} from "react";
import {Link} from "@tanstack/react-router";
import {BRAND_ASSETS} from "../lib/brand";
import {translate, useLanguage} from "../lib/i18n";

// Neon Pulse, adapted from Louis Studios' supplied effect to the official SVG mask.
// The original image remains the accessible, unmodified fallback beneath the glow.
const LEVELS = [1, 1.5, 2.25, 3.4, 5.1, 7.6, 11.4, 17.1];
const VERT = `attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*.5+.5;gl_Position=vec4(aPos,0.,1.);}`;
const FRAG = `precision highp float;
varying vec2 vUv;
uniform sampler2D uA,uB;
uniform vec2 uRes,uOrigin;
uniform vec4 uKick;
uniform float uTime,uHeight,uPeriod,uLocal,uRadius;
uniform vec3 uFill,uRim,uInner,uGlow,uHaze;
float between(float s,float lo,float hi,float a,float b){return mix(a,b,clamp((s-lo)/(hi-lo),0.,1.));}
float coverage(float s){
 vec4 a=texture2D(uA,vUv),b=texture2D(uB,vUv);
 if(s<=1.5)return between(s,1.,1.5,a.r,a.g);
 if(s<=2.25)return between(s,1.5,2.25,a.g,a.b);
 if(s<=3.4)return between(s,2.25,3.4,a.b,a.a);
 if(s<=5.1)return between(s,3.4,5.1,a.a,b.r);
 if(s<=7.6)return between(s,5.1,7.6,b.r,b.g);
 if(s<=11.4)return between(s,7.6,11.4,b.g,b.b);
 return between(s,11.4,17.1,b.b,b.a);
}
void main(){
 vec2 px=vec2(vUv.x,1.-vUv.y)*uRes;
 vec2 d=(px-uOrigin)/uHeight;
 float dist=length(vec2(d.x,d.y*1.7))*uHeight/mix(uHeight,uRadius,uLocal);
 float w=.5+.5*cos(6.2831853*(uTime/uPeriod-.3435-.157*dist));
 float kd=length((px-uKick.xy)/uHeight);
 float ring=uKick.w*exp(-pow((kd-uKick.z)*1.6,2.));
 w=clamp(max(w,ring),0.,1.);
 float b=coverage(1.+10.*w);
 vec3 col;float a=1.;
 if(b<.22){a=pow(b/.22,.75);col=uHaze;}
 else if(b<.34)col=mix(uHaze,uGlow,(b-.22)/.12);
 else if(b<.54)col=mix(uGlow,uRim,(b-.34)/.2);
 else if(b<.71)col=mix(uRim,uInner,(b-.54)/.17);
 else col=mix(uInner,uFill,pow((b-.71)/.29,1.4));
 float neon=mix(.5,1.,smoothstep(0.,.3,w));
 col=mix(uFill,col,neon);a=mix(b,a,neon);
 // The square symbol needs a local pool of light; the wide wordmark keeps its ripple.
 float local=1.-smoothstep(uRadius*.45,uRadius*1.5,length(px-uOrigin));
 a*=mix(1.,local,uLocal);
 gl_FragColor=vec4(col*a,a);
}`;

export function CornerBrand({footer = false}: {footer?: boolean}) {
  useLanguage();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const link = linkRef.current, canvas = canvasRef.current, image = imageRef.current;
    if (!link || !canvas || !image) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let hovered = false, focused = false, visible = !document.hidden, disposed = false;
    let frameId = 0, last = 0, time = 0, dirty = true;
    let gl: WebGLRenderingContext | null = null, program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    const textures: WebGLTexture[] = [];
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    let width = 1, height = 1, unitHeight = 1, dpr = 1;
    const origin = {x: 0, y: 0, tx: 0, ty: 0};
    const kick = {x: 0, y: 0, age: 99};
    let pointer: {x: number; y: number} | null = null;
    let failed = false;
    const active = () => (hovered || focused) && visible && !document.hidden;
    const stop = () => { cancelAnimationFrame(frameId); frameId = 0; last = 0; };
    const fallback = () => { failed = true; link.dataset.renderer = "fallback"; stop(); };

    const init = () => {
      if (program) return true;
      if (failed) return false;
      gl = canvas.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false});
      if (!gl) { fallback(); return false; }
      const shaders: WebGLShader[] = [];
      program = gl.createProgram();
      if (!program) { fallback(); return false; }
      for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
        const shader = gl.createShader(type);
        if (!shader) { fallback(); return false; }
        shaders.push(shader);
        gl.shaderSource(shader, source); gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.bindAttribLocation(program, 0, "aPos"); gl.linkProgram(program);
      for (const shader of shaders) gl.deleteShader(shader);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { fallback(); return false; }
      buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      for (const name of ["uA", "uB", "uRes", "uOrigin", "uKick", "uTime", "uHeight", "uPeriod", "uLocal", "uRadius", "uFill", "uRim", "uInner", "uGlow", "uHaze"]) uniforms[name] = gl.getUniformLocation(program, name);
      for (let i = 0; i < 2; i++) {
        const texture = gl.createTexture();
        if (!texture) { fallback(); return false; }
        textures.push(texture); gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      return true;
    };

    const rebuild = () => {
      if (!gl || !program || !image.complete || !image.naturalWidth) return false;
      const canvasStyle = getComputedStyle(canvas), imageStyle = getComputedStyle(image);
      const inkWidth = parseFloat(imageStyle.width), inkHeight = parseFloat(imageStyle.height);
      dpr = Math.min(2, devicePixelRatio || 1);
      width = canvas.width = Math.max(1, Math.round(parseFloat(canvasStyle.width) * dpr));
      height = canvas.height = Math.max(1, Math.round(parseFloat(canvasStyle.height) * dpr));
      unitHeight = Math.max(1, inkHeight * dpr);
      const mask = document.createElement("canvas"); mask.width = width; mask.height = height;
      const ctx = mask.getContext("2d", {willReadFrequently: true});
      if (!ctx) return false;
      const x = (image.offsetLeft - canvas.offsetLeft) * dpr, y = (image.offsetTop - canvas.offsetTop) * dpr;
      // Precompute the supplied effect's eight blur levels from the SVG's alpha,
      // packed into two RGBA textures. No font replacement or path modification.
      for (let half = 0; half < 2; half++) {
        const packed = new Uint8Array(width * height * 4);
        for (let channel = 0; channel < 4; channel++) {
          ctx.clearRect(0, 0, width, height);
          ctx.filter = `blur(${LEVELS[half * 4 + channel] * unitHeight / 88}px)`;
          ctx.drawImage(image, x, y, inkWidth * dpr, inkHeight * dpr);
          const pixels = ctx.getImageData(0, 0, width, height).data;
          for (let i = 0; i < pixels.length; i += 4) packed[i + channel] = pixels[i + 3];
        }
        gl.activeTexture(gl.TEXTURE0 + half); gl.bindTexture(gl.TEXTURE_2D, textures[half]);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        // Use one explicit row reversal from canvas top-down pixels to texture coordinates.
        const flipped = new Uint8Array(packed.length), stride = width * 4;
        for (let row = 0; row < height; row++) flipped.set(packed.subarray(row * stride, (row + 1) * stride), (height - row - 1) * stride);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, flipped);
      }
      gl.useProgram(program); gl.viewport(0, 0, width, height);
      gl.uniform1i(uniforms.uA, 0); gl.uniform1i(uniforms.uB, 1);
      gl.uniform2f(uniforms.uRes, width, height); gl.uniform1f(uniforms.uHeight, unitHeight);
      const styles = getComputedStyle(link);
      const period = styles.getPropertyValue("--club-logo-neon-period").trim();
      gl.uniform1f(uniforms.uLocal, footer ? 1 : 0);
      gl.uniform1f(uniforms.uRadius, footer ? parseFloat(styles.getPropertyValue("--club-footer-neon-reach")) * inkWidth * dpr : unitHeight);
      gl.uniform1f(uniforms.uPeriod, Math.max(.1, parseFloat(period) / (period.endsWith("ms") ? 1000 : 1)));
      const swatch = document.createElement("canvas").getContext("2d")!;
      for (const [name, token] of [["uFill", "fill"], ["uRim", "rim"], ["uInner", "inner"], ["uGlow", "glow"], ["uHaze", "haze"]]) {
        swatch.fillStyle = styles.getPropertyValue(`--club-logo-neon-${token}`).trim();
        swatch.fillRect(0, 0, 1, 1);
        const c = swatch.getImageData(0, 0, 1, 1).data;
        gl.uniform3f(uniforms[name], c[0] / 255, c[1] / 255, c[2] / 255);
      }
      origin.x = origin.tx = hovered && pointer ? pointer.x * dpr : width / 2;
      origin.y = origin.ty = hovered && pointer ? pointer.y * dpr : height / 2;
      dirty = false;
      return true;
    };

    const frame = (now: number) => {
      frameId = 0;
      if (disposed || !active() || motion.matches || failed) return;
      if (!init()) return;
      try { if (dirty && !rebuild()) return; } catch { fallback(); return; }
      if (!gl || !program) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
      last = now; time += dt; kick.age += dt;
      const ease = 1 - Math.exp(-dt * 8);
      origin.x += (origin.tx - origin.x) * ease; origin.y += (origin.ty - origin.y) * ease;
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform2f(uniforms.uOrigin, origin.x, origin.y);
      gl.uniform4f(uniforms.uKick, kick.x, kick.y, kick.age * 2.2, Math.max(0, 1 - kick.age / 1.6));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      link.dataset.renderer = "webgl";
      frameId = requestAnimationFrame(frame);
    };
    const start = () => { if (!frameId && !disposed && active() && !motion.matches && !failed) frameId = requestAnimationFrame(frame); };
    const update = () => {
      link.dataset.active = String(active());
      if (active()) start(); else { stop(); time = 0; kick.age = 99; }
    };
    const point = (e: PointerEvent) => {
      const bounds = link.getBoundingClientRect();
      const transform = getComputedStyle(link).transform;
      const matrix = transform === "none" ? new DOMMatrix() : new DOMMatrix(transform);
      const local = matrix.inverse().transformPoint(new DOMPoint(e.clientX - bounds.left - bounds.width / 2, e.clientY - bounds.top - bounds.height / 2));
      pointer = {x: local.x + link.clientWidth / 2 - canvas.offsetLeft, y: local.y + link.clientHeight / 2 - canvas.offsetTop};
      origin.tx = pointer.x * dpr; origin.ty = pointer.y * dpr;
      if (footer) {
        link.style.setProperty("--club-logo-pointer-x", `${pointer.x}px`);
        link.style.setProperty("--club-logo-pointer-y", `${pointer.y}px`);
      }
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "touch") return; hovered = true; point(e); origin.x = origin.tx; origin.y = origin.ty; update(); };
    const move = (e: PointerEvent) => { if (hovered) point(e); };
    const leave = () => {
      hovered = false; pointer = null; origin.tx = width / 2; origin.ty = height / 2;
      link.style.removeProperty("--club-logo-pointer-x"); link.style.removeProperty("--club-logo-pointer-y"); update();
    };
    const down = (e: PointerEvent) => { if (e.pointerType === "touch") return; point(e); kick.x = origin.tx; kick.y = origin.ty; kick.age = 0; };
    const focus = () => { focused = link.matches(":focus-visible"); update(); };
    const blur = () => { focused = false; update(); };
    const visibility = () => { visible = !document.hidden; update(); };
    const reduced = () => { if (motion.matches) stop(); update(); };
    const lost = (e: Event) => { e.preventDefault(); fallback(); };
    const resize = new ResizeObserver(() => { dirty = true; start(); });
    resize.observe(link);
    const intersection = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; update(); });
    intersection.observe(link);
    image.addEventListener("load", start);
    link.addEventListener("pointerenter", enter); link.addEventListener("pointermove", move);
    link.addEventListener("pointerleave", leave); link.addEventListener("pointercancel", leave);
    link.addEventListener("pointerdown", down); link.addEventListener("focus", focus); link.addEventListener("blur", blur);
    canvas.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", visibility); motion.addEventListener("change", reduced);
    return () => {
      disposed = true; stop(); resize.disconnect(); intersection.disconnect();
      image.removeEventListener("load", start);
      link.removeEventListener("pointerenter", enter); link.removeEventListener("pointermove", move);
      link.removeEventListener("pointerleave", leave); link.removeEventListener("pointercancel", leave);
      link.removeEventListener("pointerdown", down); link.removeEventListener("focus", focus); link.removeEventListener("blur", blur);
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", visibility); motion.removeEventListener("change", reduced);
      if (gl) { for (const texture of textures) gl.deleteTexture(texture); if (buffer) gl.deleteBuffer(buffer); if (program) gl.deleteProgram(program); }
    };
  }, [footer]);

  return <Link ref={linkRef} className={`club-neon-brand ${footer ? "club-finish-mark" : "club-corner-brand"}`} to="/" aria-label={translate("7k клүб — нүүр хуудас")} data-active="false" data-renderer="fallback">
    <img ref={imageRef} className={footer ? "club-mark" : undefined} src={footer ? BRAND_ASSETS.symbol : BRAND_ASSETS.club} width={1000} height={footer ? 1000 : 300} alt=""/>
    {footer && <span className="club-logo-local-fallback" aria-hidden="true"><img src={BRAND_ASSETS.symbol} width={1000} height={1000} alt=""/></span>}
    <canvas ref={canvasRef} className="club-logo-neon" aria-hidden="true"/>
  </Link>;
}
