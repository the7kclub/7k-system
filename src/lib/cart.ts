// The shop cart: kept in localStorage, so it survives sign-in and a reload.
// Prices here are only for showing — the server takes them from the database.
import {useSyncExternalStore} from "react";

export interface CartLine {
  productId : number;
  name      : string;
  size      : string;                 // "" = one size
  qty       : number;
  priceMnt  : number;
  imageUrl  : string | null;
}

const KEY     = "7k-cart";
const MAX_QTY = 10;
const EMPTY: CartLine[] = [];

let cache: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw  = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as unknown;
    cache = Array.isArray(raw)
      ? raw.filter((l): l is CartLine =>
          !!l && typeof l === "object" && typeof (l as CartLine).productId === "number"
          && typeof (l as CartLine).qty === "number")
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(lines: CartLine[]): void {
  cache = lines;
  try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // another tab changed the cart
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const same = (l: CartLine, productId: number, size: string) =>
  l.productId === productId && l.size === size;

export function addToCart(p: {id: number; name: string; priceMnt: number; imageUrl: string | null}, size: string): void {
  const lines = read();
  const found = lines.find((l) => same(l, p.id, size));
  write(found
    ? lines.map((l) => (l === found ? {...l, qty: Math.min(MAX_QTY, l.qty + 1), priceMnt: p.priceMnt} : l))
    : [...lines, {productId: p.id, name: p.name, size, qty: 1, priceMnt: p.priceMnt, imageUrl: p.imageUrl}]);
}

export function setCartQty(productId: number, size: string, qty: number): void {
  const n = Math.min(MAX_QTY, Math.floor(qty));
  write(n < 1
    ? read().filter((l) => !same(l, productId, size))
    : read().map((l) => (same(l, productId, size) ? {...l, qty: n} : l)));
}

export function removeFromCart(productId: number, size: string): void {
  write(read().filter((l) => !same(l, productId, size)));
}

export function clearCart(): void {
  write([]);
}

export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    lines,
    count  : lines.reduce((s, l) => s + l.qty, 0),
    total  : lines.reduce((s, l) => s + l.qty * l.priceMnt, 0),
    maxQty : MAX_QTY,
    add    : addToCart,
    setQty : setCartQty,
    remove : removeFromCart,
    clear  : clearCart,
  };
}
