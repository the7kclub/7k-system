import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminOrders, setOrderStatus} from "../../server/admin";
import type {AdminOrder, OrderStatus} from "../../server/types";
import {Confirm, toast, toastError} from "../ui";
import {mnt, shortDay, time} from "../../lib/format";
import {useRefresh, type TabProps} from "./common";

export const ORDER_STATUS: Record<OrderStatus, string> = {
  get new(){return uiText("Шинэ");},
  get confirmed(){return uiText("Баталгаажсан");},
  get ready(){return uiText("Бэлэн");},
  get picked_up(){return uiText("Олгосон");},
  get cancelled(){return uiText("Цуцалсан");},
};
const NEXT: Partial<Record<OrderStatus, {to: OrderStatus; label: string}>> = {
  new       : {to: "confirmed", get label(){return uiText("Баталгаажуулах");}},
  confirmed : {to: "ready",     get label(){return uiText("Бэлэн болгох");}},
  ready     : {to: "picked_up", get label(){return uiText("Олгосон");}},
};
const FILTERS: (OrderStatus | undefined)[] = [undefined, "new", "confirmed", "ready", "picked_up", "cancelled"];

export default function OrdersTab({search}: TabProps) {
  useSiteLanguage();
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
      toast(uiText("Захиалга: {0}", ORDER_STATUS[v.status]));
      refresh(["admin", "orders"], ["orders"], ["my-orders"], ["profile"]);
    },
    onError    : toastError,
    onSettled  : () => setCancelling(null),
  });

  return (
    <>
      <div className="adm-bar">
        <nav className="seg adm-filter" aria-label={uiText("Захиалгын төлөв")}>
          {FILTERS.map((s) => (
            <Link key={s ?? "all"} to="/admin" search={{tab: "orders", status: s}}
              aria-current={s === status ? "page" : undefined}>{s ? ORDER_STATUS[s] : uiText("Бүгд")}</Link>
          ))}
        </nav>
      </div>

      {list.isPending ? <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
        : list.isError ? <p className="empty">{uiText("Захиалгыг ачаалж чадсангүй. ")}<button type="button" className="link" onClick={() => void list.refetch()}>{uiText("Дахин ачаалах")}</button></p>
        : list.data.length === 0 ? (
          <p className="empty">{status
            ? <>«{ORDER_STATUS[status]}{uiText("» төлөвтэй захиалга алга. ")}<Link className="link" to="/admin" search={{tab: "orders"}}>{uiText("Бүх захиалгыг харах")}</Link></>
            : uiText("Захиалга одоохондоо алга. Гүйгчид дэлгүүрээс захиалахад энд гарна.")}</p>
        ) : (
          <div className="adm-grid adm-grid--orders" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>{uiText("Код")}</span><span>{uiText("Гүйгч")}</span><span>{uiText("Бараа")}</span><span className="adm-num">{uiText("Дүн")}</span>
              <span>{uiText("Утас")}</span><span>{uiText("Огноо")}</span><span>{uiText("Төлөв")}</span><span />
            </div>
            {list.data.map((o) => {
              const next = NEXT[o.status];
              const open = o.status !== "picked_up" && o.status !== "cancelled";
              return (
                <div className="adm-row" role="listitem" key={o.id}>
                  <span data-label={uiText("Код")} className="adm-mono">{o.code}</span>
                  <span data-label={uiText("Гүйгч")} className="adm-stack">
                    <span>{o.customerName}</span>
                    <span className="adm-mono muted">{o.clubId}</span>
                  </span>
                  <span data-label={uiText("Бараа")} className="adm-stack">
                    {o.items.map((l, i) => (
                      <span key={i}>{l.name}{l.size ? ` · ${l.size}` : ""} × {l.qty}</span>
                    ))}
                    {o.note && <span className="muted">«{o.note}»</span>}
                  </span>
                  <span data-label={uiText("Дүн")} className="adm-num price">{mnt(o.totalMnt)}</span>
                  <span data-label={uiText("Утас")}><a className="link" href={`tel:${o.phone.replace(/\s/g, "")}`}>{o.phone}</a></span>
                  <span data-label={uiText("Огноо")}><time>{shortDay(o.createdAt)} {time(o.createdAt)}</time></span>
                  <span data-label={uiText("Төлөв")}>
                    <span className={`adm-pill adm-pill--${o.status}`}>{ORDER_STATUS[o.status]}</span>
                  </span>
                  <span className="adm-actions">
                    {next && (
                      <button type="button" className="btn btn-small" disabled={change.isPending}
                        onClick={() => change.mutate({id: o.id, status: next.to})}>{next.label}</button>
                    )}
                    {open && (
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => setCancelling(o)}>{uiText("Цуцлах")}</button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

      {cancelling && (
        <Confirm title={uiText("Захиалгыг цуцлах уу?")}
          body={<>{cancelling.code} · {cancelling.customerName} · {mnt(cancelling.totalMnt)}{uiText(". Цуцалсан захиалгыг буцааж сэргээхгүй. Гүйгчид ")}{cancelling.phone} {uiText(" утсаар мэдэгдээрэй.")}</>}
          yes={change.isPending ? uiText("Цуцалж байна…") : uiText("Цуцлах")} no={uiText("Буцах")}
          onYes={() => !change.isPending && change.mutate({id: cancelling.id, status: "cancelled"})}
          onNo={() => setCancelling(null)} />
      )}
    </>
  );
}
