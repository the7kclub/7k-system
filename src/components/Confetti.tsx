import {useEffect, useRef, type RefObject} from "react";

/* A tiny confetti burst on its own canvas, in the brand's token colours.
   Off under prefers-reduced-motion. `burst()` from anywhere, or <Confetti fire />. */

interface Bit {
  x: number; y: number; vx: number; vy: number;
  rot: number; spin: number; w: number; h: number;
  colour: string; round: boolean; life: number; age: number;
}

const COLOURS = ["--accent", "--paper", "--field", "--mark", "--frost", "--theme-ember-bg"];

let canvas: HTMLCanvasElement | null = null;
let bits: Bit[] = [];
let frame = 0;

function calm(): boolean {
  return typeof window === "undefined"
    || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "fixed", inset: "0", width: "100%", height: "100%",
      pointerEvents: "none", zIndex: "80",
    });
    document.body.appendChild(canvas);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function tick(): void {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  bits = bits.filter((b) => b.age < b.life && b.y < window.innerHeight + 40);
  for (const b of bits) {
    b.age += 1;
    b.vx *= 0.985;
    b.vy = b.vy * 0.985 + 0.32;
    b.x += b.vx + Math.sin(b.age / 7) * 0.6;
    b.y += b.vy;
    b.rot += b.spin;
    const fade = Math.min(1, (b.life - b.age) / 24);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.fillStyle = b.colour;
    if (b.round) {
      ctx.beginPath();
      ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // a ribbon that turns: its height follows the spin
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.age / 6)));
    }
    ctx.restore();
  }
  if (bits.length) {
    frame = requestAnimationFrame(tick);
  } else {
    canvas.remove();
    canvas = null;
    frame = 0;
  }
}

/** Throw confetti from an element (its centre), a point, or the top of the screen. */
export function burst(from?: Element | {x: number; y: number} | null, amount = 110): void {
  if (calm()) return;
  const ctx = ensureCanvas();
  if (!ctx) return;
  const css = getComputedStyle(document.documentElement);
  const colours = COLOURS.map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
  if (!colours.length) colours.push("orange");

  let x = window.innerWidth / 2, y = window.innerHeight * 0.35;
  if (from instanceof Element) {
    const r = from.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  } else if (from) {
    x = from.x;
    y = from.y;
  }

  for (let i = 0; i < amount; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
    const speed = 6 + Math.random() * 8;
    const size = 6 + Math.random() * 6;
    bits.push({
      x, y,
      vx    : Math.cos(angle) * speed,
      vy    : Math.sin(angle) * speed,
      rot   : Math.random() * Math.PI,
      spin  : (Math.random() - 0.5) * 0.3,
      w     : size,
      h     : size * (1.4 + Math.random()),
      colour: colours[i % colours.length],
      round : Math.random() < 0.3,
      life  : 90 + Math.random() * 60,
      age   : 0,
    });
  }
  if (!frame) frame = requestAnimationFrame(tick);
}

/** Fires one burst each time `fire` turns true. */
export function Confetti({fire, from}: {fire: boolean; from?: RefObject<Element | null>}) {
  const was = useRef(false);
  useEffect(() => {
    if (fire && !was.current) burst(from?.current ?? null);
    was.current = fire;
  }, [fire, from]);
  return null;
}
