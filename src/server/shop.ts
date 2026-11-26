import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {Order, OrderLine, OrderStatus, Product} from "./types";

// The 7K shop: runwear ordered here, paid and picked up at the pickup point.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

interface ProductRow {
  id          : number;
  name        : string;
  description : string;
  price_mnt   : number;
  image_url   : string | null;
  sizes       : unknown;
  in_stock    : boolean;
  published   : boolean;
  sort        : number;
  is_demo     : boolean;
}

interface OrderRow {
  id         : number;
  code       : string;
  user_id    : number;
  status     : string;
  total_mnt  : number;
  phone      : string;
  note       : string | null;
  created_at : Date | string;
}

interface OrderItemRow {
  order_id  : number;
  name      : string;
  size      : string | null;
  qty       : number;
  price_mnt : number;
}

const iso = (d: Date | string) =>
  d instanceof Date ? d.toISOString() : new Date(d).toISOString();

const sizesOf = (v: unknown): string[] => {
  const a = typeof v === "string" ? (() => {
    try { return JSON.parse(v) as unknown; } catch { return []; }
  })() : v;
  return Array.isArray(a) ? a.map(String) : [];
};

const toProduct = (r: ProductRow): Product => ({
  id          : r.id,
  name        : r.name,
  description : r.description ?? "",
  priceMnt    : Number(r.price_mnt),
  imageUrl    : r.image_url,
  sizes       : sizesOf(r.sizes),
  inStock     : !!r.in_stock,
  isDemo      : !!r.is_demo,
});

const toOrder = (r: OrderRow, items: OrderItemRow[]): Order => ({
  id        : r.id,
  code      : r.code,
  status    : r.status as OrderStatus,
  totalMnt  : Number(r.total_mnt),
  createdAt : iso(r.created_at),
  phone     : r.phone,
  note      : r.note ?? "",
  items     : items.filter((i) => i.order_id === r.id).map((i): OrderLine => ({
    name     : i.name,
    size     : i.size ?? "",
    qty      : Number(i.qty),
    priceMnt : Number(i.price_mnt),
  })),
});

export const listProducts = createServerFn({method: "GET"})
  .handler(async (): Promise<Product[]> => {
    const {db} = await import("./db");
    const rows = await db()<ProductRow>("products")
      .where({published: true})
      .orderBy([{column: "sort"}, {column: "id"}]);
    return rows.map(toProduct);
  });

export const placeOrder = createServerFn({method: "POST"})
  .inputValidator(z.object({
    items : z.array(z.object({
      productId : z.number().int().positive(),
      size      : z.string().max(40),
      qty       : z.number().int(),
    })).max(100),
    phone : z.string().max(40),
    note  : z.string().max(1000).default(""),
  }))
  .handler(async ({data}): Promise<Order> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");

    if (data.items.length === 0) throw new Error("Сагс хоосон байна.");
    if (data.items.length > 20)
      throw new Error("Нэг захиалгад 20-иос олон бараа оруулах боломжгүй.");
    for (const it of data.items)
      if (it.qty < 1 || it.qty > 10)
        throw new Error("Нэг барааны тоо 1-ээс 10 хүртэл байна.");
    const phone = data.phone.replace(/[\s-]/g, "");
    if (!/^\d{8}$/.test(phone))
      throw new Error("Утасны дугаараа 8 оронгоор бичнэ үү.");
    const note = data.note.trim();

    return db().transaction(async (trx) => {
      const ids      = [...new Set(data.items.map((i) => i.productId))];
      const products = await trx<ProductRow>("products").whereIn("id", ids);
      const byId     = new Map(products.map((p) => [p.id, p]));

      const lines = data.items.map((it) => {
        const p = byId.get(it.productId);
        if (!p || !p.published)
          throw new Error("Сагсанд байгаа бараа худалдаанаас гарсан байна.");
        if (!p.in_stock)
          throw new Error(`«${p.name}» одоогоор дууссан байна.`);
        const sizes = sizesOf(p.sizes);
        const size  = it.size.trim();
        if (sizes.length ? !sizes.includes(size) : size !== "")
          throw new Error(`«${p.name}»-ийн размераа сонгоно уу.`);
        return {
          product_id : p.id,
          name       : p.name,
          size,
          qty        : it.qty,
          price_mnt  : Number(p.price_mnt),
        };
      });
      const total = lines.reduce((s, l) => s + l.qty * l.price_mnt, 0);

      let code = "";
      for (let i = 0; i < 50 && !code; i++) {
        const c = "7K-A" + String(Math.floor(Math.random() * 10_000))
          .padStart(4, "0");
        if (!(await trx("orders").where({code: c}).first("id"))) code = c;
      }
      if (!code)
        throw new Error("Захиалгын код үүсгэж чадсангүй, дахин оролдоно уу.");

      const [order] = await trx<OrderRow>("orders").insert({
        code,
        user_id   : user.id,
        status    : "new",
        total_mnt : total,
        phone,
        note,
      }).returning("*");
      const items = await trx<OrderItemRow>("order_items")
        .insert(lines.map((l) => ({...l, order_id: order.id})))
        .returning("*");
      return toOrder(order, items);
    });
  });

export const myOrders = createServerFn({method: "GET"})
  .handler(async (): Promise<Order[]> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const orders = await db()<OrderRow>("orders")
      .where({user_id: user.id})
      .orderBy([{column: "created_at", order: "desc"}, {column: "id", order: "desc"}]);
    if (!orders.length) return [];
    const items = await db()<OrderItemRow>("order_items")
      .whereIn("order_id", orders.map((o) => o.id))
      .orderBy("id");
    return orders.map((o) => toOrder(o, items));
  });
