import {z} from "zod";
import {useEffect, useRef, useState, type FormEvent, type ReactNode} from "react";
import {createFileRoute, Link} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {listProducts, myOrders, placeOrder} from "../server/shop";
import type {Order, Product} from "../server/types";
import {DemoChip, toast, toastError} from "../components/ui";
import {useAuth, useLoginGate} from "../lib/auth";
import {useCart} from "../lib/cart";
import {dayMonth, mapLink, mnt} from "../lib/format";

export const Route = createFileRoute("/shop")({
  validateSearch : z.object({
    item  : z.number().int().optional().catch(undefined),
    cart  : z.number().int().optional().catch(undefined),
    order : z.string().max(40).optional().catch(undefined),
  }),
  component      : ShopPage,
});

const PICKUP = {
  street : "Хан-Уул дүүрэг, 11-р хороо, Зайсангийн гудамж",
  hours  : "Даваа–Бямба 11:00–20:00",
  phone  : "7707-2026",
  tel    : "77072026",
  map    : "Зайсангийн гудамж, Хан-Уул дүүрэг, Улаанбаатар",
};

function ShopPage() {
  const search   = Route.useSearch();
  const navigate = Route.useNavigate();
  const cart     = useCart();
  const products = useQuery({queryKey: ["products"], queryFn: () => listProducts()});

  useEffect(() => { if (products.error) toastError(products.error); }, [products.error]);

  const close = () => void navigate({
    search : (s) => ({...s, item: undefined, cart: undefined, order: undefined}),
    replace: true, resetScroll: false,
  });

  const list   = products.data ?? [];
  const isDemo = list.some((p) => p.isDemo);
  const open   = search.item != null ? list.find((p) => p.id === search.item) : undefined;
  const cartLabel = cart.count > 0 ? `Сагс · ${cart.count} · ${mnt(cart.total)}` : "Сагс";

  return (
    <main className="page shop-page">
      <div className="wrap page-head shop-head">
        <div>
          <p className="label">Дэлгүүр · 7K хувцас</p>
          <h1>Хүйтэнд гүйдэг хүний <i className="serif">хувцас</i></h1>
          <p className="lead">Цамцнаас оймс хүртэл зургаа. Энд захиалаад, авах цэг дээр үзэж, төлж авна.</p>
        </div>
        <Link to="/shop" search={(s) => ({...s, item: undefined, order: undefined, cart: 1})} resetScroll={false}
          className="btn btn-quiet shop-cart-head">{cartLabel}</Link>
      </div>

      <section className="wrap shop-list" aria-label="Бараа">
        <div className="shop-grid-head">
          <p className="label">Бүх бараа{list.length ? ` · ${list.length}` : ""}</p>
          {isDemo && <DemoChip />}
        </div>
        {products.isPending ? (
          <p className="skeleton">Ачааллаж байна…</p>
        ) : products.error ? (
          <div className="empty">
            <p>Бараа ачаалж чадсангүй.</p>
            <button type="button" className="btn btn-quiet btn-small shop-retry" onClick={() => void products.refetch()}>Дахин ачаалах</button>
          </div>
        ) : list.length === 0 ? (
          <p className="empty">Одоогоор худалдаанд бараа алга. Удахгүй нэмэгдэнэ.</p>
        ) : (
          <ul className="shop-grid">
            {list.map((p) => (
              <li key={p.id}>
                <Link to="/shop" search={(s) => ({...s, cart: undefined, order: undefined, item: p.id})} resetScroll={false}
                  className="shop-tile" data-out={!p.inStock || undefined}>
                  <figure className="shop-photo">
                    {p.imageUrl
                      ? <img src={p.imageUrl} alt={p.name} loading="lazy" />
                      : <span className="label">Зураг удахгүй</span>}
                    {!p.inStock && <span className="shop-out">Дууссан</span>}
                  </figure>
                  <span className="shop-name">{p.name}</span>
                  <span className="shop-price price">{mnt(p.priceMnt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="band band--frost shop-pickup" aria-label="Авах цэг">
        <div className="wrap shop-pickup-grid">
          <div>
            <p className="label">Авах цэг</p>
            <a className="shop-addr" href={mapLink(PICKUP.map)} target="_blank" rel="noopener">
              <span>{PICKUP.street}</span>
            </a>
          </div>
          <dl className="shop-facts">
            <div><dt>Цаг</dt><dd>{PICKUP.hours}</dd></div>
            <div><dt>Утас</dt><dd><a className="link" href={`tel:${PICKUP.tel}`}>{PICKUP.phone}</a></dd></div>
            <div><dt>Төлбөр</dt><dd>Захиалгаа авах цэг дээр үзээд, тэнд төлнө.</dd></div>
          </dl>
        </div>
      </section>

      {cart.count > 0 && !search.cart && !search.item && !search.order && (
        <Link to="/shop" search={(s) => ({...s, cart: 1})} resetScroll={false}
          className="btn btn-ink shop-cart-float">{cartLabel}</Link>
      )}

      {search.item != null && (
        open
          ? <Sheet label="7K хувцас" onClose={close}><ItemView key={open.id} product={open} /></Sheet>
          : products.isPending
            ? <Sheet label="7K хувцас" onClose={close}><p className="skeleton">Ачааллаж байна…</p></Sheet>
            : <Sheet label="7K хувцас" onClose={close}><p className="empty">Энэ бараа олдсонгүй.</p></Sheet>
      )}
      {search.item == null && !!search.cart && (
        <Sheet label="Сагс" onClose={close}><CartView products={list} onClose={close} /></Sheet>
      )}
      {search.item == null && !search.cart && search.order && (
        <Sheet label="Захиалга" onClose={close}><OrderView code={search.order} onClose={close} /></Sheet>
      )}
    </main>
  );
}

// ── the sheet: full height at the side on a desk, from the bottom on a phone ──
function Sheet({label, onClose, children}: {label: string; onClose: () => void; children: ReactNode}) {
  const box = useRef<HTMLElement>(null);
  const shut = useRef(onClose);
  shut.current = onClose;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") shut.current(); };
    document.addEventListener("keydown", esc);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <div className="shop-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="shop-sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={box}>
        <div className="shop-sheet-top">
          <span className="label">{label}</span>
          <button type="button" className="btn btn-quiet btn-small" onClick={onClose}>Хаах</button>
        </div>
        <div className="shop-sheet-body">{children}</div>
      </aside>
    </div>
  );
}

// ── one product ──────────────────────────────────────────────────────
function ItemView({product: p}: {product: Product}) {
  const cart     = useCart();
  const navigate = Route.useNavigate();
  const [size, setSize]   = useState<string | null>(p.sizes.length ? null : "");
  const [error, setError] = useState("");

  const add = () => {
    if (size === null) { setError("Размераа сонгоно уу."); return; }
    cart.add(p, size);
    toast(`«${p.name}» сагсанд орлоо`);
    void navigate({search: (s) => ({...s, item: undefined, cart: 1}), resetScroll: false});
  };

  return (
    <div className="shop-item">
      <figure className="shop-photo shop-item-photo">
        {p.imageUrl
          ? <img src={p.imageUrl} alt={p.name} />
          : <span className="label">Зураг удахгүй</span>}
      </figure>
      <div className="shop-item-text">
        {p.isDemo && <DemoChip />}
        <h2>{p.name}</h2>
        <p className="shop-price price">{mnt(p.priceMnt)}</p>
        {p.description && <p className="shop-desc">{p.description}</p>}
      </div>
      {p.sizes.length > 0 && (
        <div className="shop-sizes" role="group" aria-label="Размер">
          <p className="label">Размер</p>
          <div className="shop-size-row">
            {p.sizes.map((s) => (
              <button key={s} type="button" className="shop-size" aria-pressed={size === s}
                disabled={!p.inStock} onClick={() => { setSize(s); setError(""); }}>{s}</button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {p.inStock
        ? <button type="button" className="btn shop-wide" onClick={add}>Сагсанд хийх</button>
        : <button type="button" className="btn shop-wide" disabled>Дууссан</button>}
      <p className="muted shop-small">Авах цэг дээр үзээд, тэнд төлнө · {PICKUP.hours}</p>
    </div>
  );
}

// ── the cart ─────────────────────────────────────────────────────────
function CartView({products, onClose}: {products: Product[]; onClose: () => void}) {
  const cart     = useCart();
  const gate     = useLoginGate();
  const {user}   = useAuth();
  const cache    = useQueryClient();
  const navigate = Route.useNavigate();
  const [phone, setPhone] = useState("");
  const [note, setNote]   = useState("");
  const [error, setError] = useState("");

  const byId  = new Map(products.map((p) => [p.id, p]));
  const lines = cart.lines.map((l) => {
    const p = byId.get(l.productId);
    return {...l, priceMnt: p?.priceMnt ?? l.priceMnt, gone: products.length > 0 && (!p || !p.inStock)};
  });
  const total = lines.reduce((s, l) => s + l.qty * l.priceMnt, 0);

  const order = useMutation({
    mutationFn: () => placeOrder({data: {
      items : cart.lines.map((l) => ({productId: l.productId, size: l.size, qty: l.qty})),
      phone : phone.replace(/\D/g, ""),
      note  : note.trim(),
    }}),
    onSuccess: (o: Order) => {
      cart.clear();
      cache.setQueryData<Order[]>(["orders"], (old) => [o, ...(old ?? []).filter((x) => x.id !== o.id)]);
      void cache.invalidateQueries({queryKey: ["orders"]});
      void navigate({search: (s) => ({...s, cart: undefined, item: undefined, order: o.code}), resetScroll: false});
    },
    onError: toastError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!gate()) return;
    if (!/^\d{8}$/.test(phone.replace(/\D/g, ""))) { setError("Утасны дугаараа 8 оронгоор бичнэ үү."); return; }
    setError("");
    order.mutate();
  };

  if (cart.lines.length === 0) {
    return (
      <div className="empty shop-cart-empty">
        <p>Сагс хоосон байна.</p>
        <button type="button" className="btn btn-quiet" onClick={onClose}>Бараа үзэх</button>
      </div>
    );
  }

  return (
    <div className="shop-cart">
      <ul className="shop-lines">
        {lines.map((l) => (
          <li key={`${l.productId}-${l.size}`} className="shop-line">
            <div className="shop-thumb">{l.imageUrl && <img src={l.imageUrl} alt="" />}</div>
            <div className="shop-line-main">
              <p className="shop-line-name">{l.name}</p>
              <p className="muted shop-small">
                {l.size ? `Размер ${l.size}` : "Нэг размер"}{l.gone && " · одоогоор дууссан"}
              </p>
              <div className="shop-step" role="group" aria-label={`${l.name} — тоо`}>
                <button type="button" aria-label="Нэгээр хасах"
                  onClick={() => cart.setQty(l.productId, l.size, l.qty - 1)}>−</button>
                <span className="num" aria-live="polite">{l.qty}</span>
                <button type="button" aria-label="Нэгээр нэмэх" disabled={l.qty >= cart.maxQty}
                  onClick={() => cart.setQty(l.productId, l.size, l.qty + 1)}>+</button>
                <button type="button" className="link shop-remove"
                  onClick={() => cart.remove(l.productId, l.size)}>Хасах</button>
              </div>
            </div>
            <p className="shop-line-price price">{mnt(l.qty * l.priceMnt)}</p>
          </li>
        ))}
      </ul>
      <div className="shop-total">
        <span className="label">Нийт</span>
        <span className="shop-price price">{mnt(total)}</span>
      </div>

      <form className="form shop-form" onSubmit={submit} noValidate>
        <label className="field">
          <span>Утас</span>
          <input className="input" type="tel" inputMode="numeric" autoComplete="tel" maxLength={9}
            placeholder="8 оронтой дугаар" value={phone}
            onChange={(e) => { setPhone(e.target.value.replace(/[^\d ]/g, "")); setError(""); }} />
        </label>
        <label className="field">
          <span>Тэмдэглэл</span>
          <textarea className="input" maxLength={1000} placeholder="Жишээ нь: Бямба гарагт очиж авна"
            value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="shop-pay">
          <p>Төлбөрийг авах цэг дээр төлнө</p>
          <p className="muted shop-small">{PICKUP.street} · {PICKUP.hours} · Утас {PICKUP.phone}</p>
        </div>
        <button type="submit" className="btn shop-wide" disabled={order.isPending}>
          {order.isPending ? "Илгээж байна…" : "Захиалга өгөх"}
        </button>
        {!user && <p className="muted shop-small">Захиалахын өмнө нэвтэрнэ. Сагс тань хадгалагдана.</p>}
      </form>
    </div>
  );
}

// ── the order, as a paper ticket ─────────────────────────────────────
function OrderView({code, onClose}: {code: string; onClose: () => void}) {
  const {user, loading} = useAuth();
  const orders = useQuery({queryKey: ["orders"], queryFn: () => myOrders(), enabled: !!user});

  useEffect(() => { if (orders.error) toastError(orders.error); }, [orders.error]);

  if (loading || (user && orders.isPending)) return <p className="skeleton">Ачааллаж байна…</p>;
  const o = orders.data?.find((x) => x.code === code);
  if (!o) {
    return (
      <div className="empty shop-cart-empty">
        <p>Энэ захиалга олдсонгүй.</p>
        <button type="button" className="btn btn-quiet" onClick={onClose}>Дэлгүүр рүү буцах</button>
      </div>
    );
  }

  return (
    <div className="shop-done">
      <p className="shop-done-head">Захиалга бүртгэгдлээ</p>
      <article className="shop-ticket">
        <div className="shop-ticket-top">
          <p className="label">Захиалгын код · {dayMonth(o.createdAt)}</p>
          <p className="shop-code">{o.code}</p>
        </div>
        <ul className="shop-ticket-lines">
          {o.items.map((it, i) => (
            <li key={i}>
              <span>{it.name}{it.size ? ` · ${it.size}` : ""} × {it.qty}</span>
              <span className="price">{mnt(it.qty * it.priceMnt)}</span>
            </li>
          ))}
        </ul>
        <div className="shop-ticket-total">
          <span className="label">Нийт · авах цэг дээр төлнө</span>
          <span className="shop-price price">{mnt(o.totalMnt)}</span>
        </div>
      </article>
      <div className="shop-next">
        <p className="label">Дараа нь</p>
        <ol>
          <li>{PICKUP.hours} цагт авах цэг дээр очоод энэ кодыг хэлнэ.</li>
          <li>Бараагаа үзээд төлбөрөө тэнд төлнө.</li>
          <li>Захиалгын явцыг Профайл хэсгээс харна.</li>
        </ol>
        <p className="muted shop-small">{PICKUP.street} · Утас {PICKUP.phone}</p>
      </div>
      <div className="shop-done-actions">
        <Link to="/profile" className="btn btn-quiet">Профайл руу</Link>
        <button type="button" className="btn btn-quiet" onClick={onClose}>Дэлгүүр рүү буцах</button>
      </div>
    </div>
  );
}
