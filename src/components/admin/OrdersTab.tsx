import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminOrders, setOrderStatus} from "../../server/admin";
import type {AdminOrder, OrderStatus} from "../../server/types";
import {Confirm, toast, toastError} from "../ui";
import {mnt, shortDay, time} from "../../lib/format";
import {useRefresh, type TabProps} from "./common";

export const ORDER_STATUS: Record<OrderStatus, string> = {
  new       : "Шинэ",
  confirmed : "Баталгаажсан",
  ready     : "Бэлэн",
  picked_up : "Олгосон",
  cancelled : "Цуцалсан",
};
const NEXT: Partial<Record<OrderStatus, {to: OrderStatus; label: string}>> = {
  new       : {to: "confirmed", label: "Баталгаажуулах"},
  confirmed : {to: "ready",     label: "Бэлэн болгох"},
  ready     : {to: "picked_up", label: "Олгосон"},
};
const FILTERS: (OrderStatus | undefined)[] = [undefined, "new", "confirmed", "ready", "picked_up", "cancelled"];

export default function OrdersTab({search}: TabProps) {
  const refresh = useRefresh();
  const status  = search.status;
  const list    = useQuery({
    queryKey : ["admin", "orders", status ?? "all"],
    queryFn  : () => adminOrders({data: status ? {status} : {}}),
  });
  const [cancelling, setCancelling] = useState<AdminOrder | null>(null);

  const change = useMutation({
    mutationFn : (v: {id: number; status: OrderStatus}) => setOrderStatus({data: v}),
    onSuccess  : (_d, v) => {
      toast(`Захиалга: ${ORDER_STATUS[v.status]}`);
      refresh(["admin", "orders"], ["orders"], ["my-orders"], ["profile"]);
    },
    onError    : toastError,
    onSettled  : () => setCancelling(null),
  });

  return (
    <>
      <div className="adm-bar">
        <nav className="seg adm-filter" aria-label="Захиалгын төлөв">
          {FILTERS.map((s) => (
            <Link key={s ?? "all"} to="/admin" search={{tab: "orders", status: s}}
              aria-current={s === status ? "page" : undefined}>{s ? ORDER_STATUS[s] : "Бүгд"}</Link>
          ))}
        </nav>
      </div>

      {list.isPending ? <p className="skeleton">Ачааллаж байна…</p>
        : list.isError ? <p className="empty">Захиалгыг ачаалж чадсангүй. <button type="button" className="link" onClick={() => void list.refetch()}>Дахин ачаалах</button></p>
        : list.data.length === 0 ? (
          <p className="empty">{status
            ? <>«{ORDER_STATUS[status]}» төлөвтэй захиалга алга. <Link className="link" to="/admin" search={{tab: "orders"}}>Бүх захиалгыг харах</Link></>
            : "Захиалга одоохондоо алга. Гүйгчид дэлгүүрээс захиалахад энд гарна."}</p>
        ) : (
          <div className="adm-grid adm-grid--orders" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>Код</span><span>Гүйгч</span><span>Бараа</span><span className="adm-num">Дүн</span>
              <span>Утас</span><span>Огноо</span><span>Төлөв</span><span />
            </div>
            {list.data.map((o) => {
              const next = NEXT[o.status];
              const open = o.status !== "picked_up" && o.status !== "cancelled";
              return (
                <div className="adm-row" role="listitem" key={o.id}>
                  <span data-label="Код" className="adm-mono">{o.code}</span>
                  <span data-label="Гүйгч" className="adm-stack">
                    <span>{o.customerName}</span>
                    <span className="adm-mono muted">{o.clubId}</span>
                  </span>
                  <span data-label="Бараа" className="adm-stack">
                    {o.items.map((l, i) => (
                      <span key={i}>{l.name}{l.size ? ` · ${l.size}` : ""} × {l.qty}</span>
                    ))}
                    {o.note && <span className="muted">«{o.note}»</span>}
                  </span>
                  <span data-label="Дүн" className="adm-num price">{mnt(o.totalMnt)}</span>
                  <span data-label="Утас"><a className="link" href={`tel:${o.phone.replace(/\s/g, "")}`}>{o.phone}</a></span>
                  <span data-label="Огноо"><time>{shortDay(o.createdAt)} {time(o.createdAt)}</time></span>
                  <span data-label="Төлөв">
                    <span className={`adm-pill adm-pill--${o.status}`}>{ORDER_STATUS[o.status]}</span>
                  </span>
                  <span className="adm-actions">
                    {next && (
                      <button type="button" className="btn btn-small" disabled={change.isPending}
                        onClick={() => change.mutate({id: o.id, status: next.to})}>{next.label}</button>
                    )}
                    {open && (
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => setCancelling(o)}>Цуцлах</button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

      {cancelling && (
        <Confirm title="Захиалгыг цуцлах уу?"
          body={<>{cancelling.code} · {cancelling.customerName} · {mnt(cancelling.totalMnt)}. Цуцалсан захиалгыг буцааж сэргээхгүй. Гүйгчид {cancelling.phone} утсаар мэдэгдээрэй.</>}
          yes={change.isPending ? "Цуцалж байна…" : "Цуцлах"} no="Буцах"
          onYes={() => !change.isPending && change.mutate({id: cancelling.id, status: "cancelled"})}
          onNo={() => setCancelling(null)} />
      )}
    </>
  );
}
