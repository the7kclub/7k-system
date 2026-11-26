import {useState} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {adminUsers, clearDemo, setUserRole} from "../../server/admin";
import type {AdminUser, Role} from "../../server/types";
import {Confirm, DemoChip, Select, toast, toastError} from "../ui";
import {useDebounced, useRefresh, type TabProps} from "./common";

const ROLE: Record<Role, string> = {
  user      : "Гүйгч",
  organizer : "Зохион байгуулагч",
  admin     : "Админ",
};
const ROLE_OPTS = (["user", "organizer", "admin"] as Role[]).map((r) => ({value: r, label: ROLE[r]}));

export default function UsersTab({search, go, isAdmin, meId}: TabProps) {
  const qc      = useQueryClient();
  const refresh = useRefresh();
  const q       = search.q ?? "";
  const term    = useDebounced(q.trim());
  const list    = useQuery({
    queryKey : ["admin", "users", term],
    queryFn  : () => adminUsers({data: term ? {q: term} : {}}),
    placeholderData : (prev) => prev,
  });
  const [pending, setPending] = useState<{user: AdminUser; role: Role} | null>(null);
  const [clearing, setClearing] = useState(false);

  const change = useMutation({
    mutationFn : (v: {userId: number; role: Role}) => setUserRole({data: v}),
    onSuccess  : (_d, v) => { toast(`Эрх: ${ROLE[v.role]}`); refresh(["admin", "users"]); },
    onError    : toastError,
    onSettled  : () => setPending(null),
  });

  const wipe = useMutation({
    mutationFn : () => clearDemo(),
    onSuccess  : () => { toast("Жишээ өгөгдлийг устгалаа"); void qc.invalidateQueries(); },
    onError    : toastError,
    onSettled  : () => setClearing(false),
  });

  return (
    <>
      <div className="adm-bar">
        <input className="input adm-search" type="search" value={q} placeholder="Нэр, 7K ID эсвэл и-мэйлээр хайх"
          aria-label="Гүйгч хайх" onChange={(e) => go({q: e.target.value || undefined}, {replace: true})} />
        <p className="adm-count">{list.data ? `${list.data.length} хүн` : ""}</p>
      </div>

      {list.isPending ? <p className="skeleton">Ачааллаж байна…</p>
        : list.isError ? <p className="empty">Жагсаалтыг ачаалж чадсангүй. <button type="button" className="link" onClick={() => void list.refetch()}>Дахин ачаалах</button></p>
        : list.data.length === 0 ? (
          <p className="empty">{term
            ? <>«{term}» гэсэн хүн олдсонгүй. <button type="button" className="link" onClick={() => go({q: undefined})}>Хайлтыг арилгах</button></>
            : "Бүртгүүлсэн хүн алга."}</p>
        ) : (
          <div className="adm-grid adm-grid--users" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span>Нэр</span><span>7K ID</span><span>И-мэйл</span><span>Эрх</span>
            </div>
            {list.data.map((u) => (
              <div className="adm-row" role="listitem" key={u.id}>
                <span data-label="Нэр" className="adm-strong"><span>{u.name}</span>{u.isDemo && <DemoChip />}</span>
                <span data-label="7K ID" className="adm-mono">{u.clubId}</span>
                <span data-label="И-мэйл" className="muted adm-ellipsis">{u.email}</span>
                <span data-label="Эрх" className="adm-role">
                  {u.id === meId || !isAdmin
                    ? <span className="adm-role-fixed">{ROLE[u.role]}{u.id === meId ? " · Та" : ""}</span>
                    : <Select label={`${u.name}: эрх`} value={u.role} options={ROLE_OPTS}
                        onChange={(role) => role !== u.role && setPending({user: u, role})} />}
                </span>
              </div>
            ))}
          </div>
        )}

      {isAdmin && (
        <section className="adm-danger" aria-label="Жишээ өгөгдөл">
          <div>
            <p className="label">Жишээ өгөгдөл</p>
            <p className="muted">Сайтыг жинхэнэ гүйгчдэд нээхээс өмнө жишээ гүйгч, гүйлт, бараа, уралдааныг нэг дор устгана.</p>
          </div>
          <button type="button" className="btn btn-quiet" onClick={() => setClearing(true)}>Жишээ өгөгдлийг устгах</button>
        </section>
      )}

      {pending && (
        <Confirm title="Эрхийг өөрчлөх үү?"
          body={<>{pending.user.name} ({pending.user.clubId}): {ROLE[pending.user.role]} → <b>{ROLE[pending.role]}</b>.
            {pending.role === "admin" ? " Админ бүх хэсгийг, захиалга, гүйгчдийн эрхийг удирдана."
              : pending.role === "organizer" ? " Зохион байгуулагч арга хэмжээ, ирцийг удирдана." : " Удирдлагын хэсэгт орохгүй болно."}</>}
          yes={change.isPending ? "Хадгалж байна…" : "Эрхийг өөрчлөх"}
          onYes={() => !change.isPending && change.mutate({userId: pending.user.id, role: pending.role})}
          onNo={() => setPending(null)} />
      )}

      {clearing && (
        <Confirm title="Жишээ өгөгдлийг устгах уу?"
          body={<>«Жишээ өгөгдөл» гэж тэмдэглэсэн бүгд устана: жишээ гүйгчид болон тэдний бүртгэл, ирц, сэтгэгдэл; жишээ гүйлт, уралдаан, сорил, бараа. Жинхэнэ гүйгчид, тэдний захиалга хэвээр үлдэнэ. Устгасныг буцааж сэргээхгүй, жишээ өгөгдөл дахин нэмэгдэхгүй.</>}
          yes={wipe.isPending ? "Устгаж байна…" : "Бүгдийг устгах"}
          onYes={() => !wipe.isPending && wipe.mutate()}
          onNo={() => setClearing(false)} />
      )}
    </>
  );
}
