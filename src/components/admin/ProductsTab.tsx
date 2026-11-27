import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useState} from "react";
import {useMutation, useQuery} from "@tanstack/react-query";
import {adminProducts, saveProduct} from "../../server/admin";
import type {AdminProduct, ProductInput} from "../../server/types";
import {DemoChip, toast, toastError} from "../ui";
import {mnt} from "../../lib/format";
import {Field, Sheet, Switch, isUrl, toNumber, useRefresh, type TabProps} from "./common";

const KEYS = [["admin", "products"], ["products"]];

export default function ProductsTab({search, go}: TabProps) {
  useSiteLanguage();
  const list    = useQuery({queryKey: ["admin", "products"], queryFn: () => adminProducts()});
  const editing = search.edit === "new" ? null : list.data?.find((p) => String(p.id) === search.edit);

  return (
    <>
      <div className="adm-bar">
        <p className="adm-count">{list.data ? uiText("{0} бараа", list.data.length) : ""}</p>
        {!search.edit && <button type="button" className="btn" onClick={() => go({edit: "new"})}>{uiText("Бараа нэмэх")}</button>}
      </div>

      {search.edit && (search.edit === "new" || editing) && (
        <ProductForm key={search.edit} product={editing ?? null}
          nextSort={(list.data?.reduce((m, p) => Math.max(m, p.sort), 0) ?? 0) + 10}
          onDone={() => go({edit: undefined})} />
      )}
      {search.edit && search.edit !== "new" && list.data && !editing && (
        <p className="empty">{uiText("Ийм бараа олдсонгүй. ")}<button type="button" className="link" onClick={() => go({edit: undefined})}>{uiText("Жагсаалт руу буцах")}</button></p>
      )}

      {list.isPending ? <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
        : list.isError ? <p className="empty">{uiText("Барааг ачаалж чадсангүй. ")}<button type="button" className="link" onClick={() => void list.refetch()}>{uiText("Дахин ачаалах")}</button></p>
        : list.data.length === 0 ? <p className="empty">{uiText("Бараа алга. «Бараа нэмэх» дээр дарж дэлгүүрт эхний бараагаа нэмнэ үү.")}</p>
        : (
          <div className="adm-grid adm-grid--products" role="list">
            <div className="adm-row adm-row--head" aria-hidden="true">
              <span /><span>{uiText("Нэр")}</span><span className="adm-num">{uiText("Үнэ")}</span><span>{uiText("Хэмжээ")}</span>
              <span>{uiText("Нөөц")}</span><span>{uiText("Төлөв")}</span><span className="adm-num">{uiText("Дараалал")}</span><span />
            </div>
            {list.data.map((p) => (
              <div className="adm-row" role="listitem" key={p.id}>
                <span className="adm-thumb">{p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : null}</span>
                <span data-label={uiText("Нэр")} className="adm-strong"><span>{p.name}</span>{p.isDemo && <DemoChip />}</span>
                <span data-label={uiText("Үнэ")} className="adm-num price">{mnt(p.priceMnt)}</span>
                <span data-label={uiText("Хэмжээ")}>{p.sizes.length ? p.sizes.join(", ") : <span className="muted">{uiText("Нэг хэмжээ")}</span>}</span>
                <span data-label={uiText("Нөөц")}><span className={`adm-pill${p.inStock ? " adm-pill--on" : ""}`}>{p.inStock ? uiText("Бэлэн байгаа") : uiText("Дууссан")}</span></span>
                <span data-label={uiText("Төлөв")}><span className={`adm-pill${p.published ? " adm-pill--on" : ""}`}>{p.published ? uiText("Нийтэлсэн") : uiText("Ноорог")}</span></span>
                <span data-label={uiText("Дараалал")} className="adm-num">{p.sort}</span>
                <span className="adm-actions">
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => go({edit: String(p.id)})}>{uiText("Засах")}</button>
                </span>
              </div>
            ))}
          </div>
        )}
    </>
  );
}

interface Draft {
  name: string; description: string; price: string; imageUrl: string;
  sizes: string; inStock: boolean; published: boolean; sort: string;
}

function ProductForm({product, nextSort, onDone}: {product: AdminProduct | null; nextSort: number; onDone: () => void}) {
  useSiteLanguage();
  const refresh = useRefresh();
  const [d, setD] = useState<Draft>(() => product ? {
    name: product.name, description: product.description, price: String(product.priceMnt),
    imageUrl: product.imageUrl ?? "", sizes: product.sizes.join(", "),
    inStock: product.inStock, published: product.published, sort: String(product.sort),
  } : {
    name: "", description: "", price: "", imageUrl: "", sizes: "S, M, L, XL",
    inStock: true, published: true, sort: String(nextSort),
  });
  const [errs, setErrs] = useState<Partial<Record<keyof Draft, string>>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({...x, [k]: v}));
    if (errs[k]) setErrs((x) => ({...x, [k]: undefined}));
  };

  const save = useMutation({
    mutationFn : (input: ProductInput) => saveProduct({data: input}),
    onSuccess  : () => { toast(product ? uiText("Өөрчлөлтийг хадгаллаа") : uiText("Бараа нэмэгдлээ")); refresh(...KEYS); onDone(); },
    onError    : toastError,
  });

  const sizes = d.sizes.split(",").map((s) => s.trim()).filter(Boolean);
  const submit = () => {
    const e: Partial<Record<keyof Draft, string>> = {};
    const price = toNumber(d.price);
    const sort  = toNumber(d.sort);
    if (!d.name.trim()) e.name = uiText("Барааны нэрээ бичнэ үү");
    if (price == null || price < 0 || !Number.isInteger(price)) e.price = uiText("Үнийг төгрөгөөр бичнэ үү, жишээ нь 89000");
    if (d.imageUrl.trim() && !isUrl(d.imageUrl.trim())) e.imageUrl = uiText("https://… эсвэл /img/… хэлбэрээр бичнэ үү");
    if (sizes.some((s) => s.length > 40) || sizes.length > 20) e.sizes = uiText("Хэмжээ бүрийг таслалаар тусгаарлана уу");
    if (d.sort.trim() && (sort == null || !Number.isInteger(sort))) e.sort = uiText("Бүхэл тоо бичнэ үү");
    setErrs(e);
    if (Object.keys(e).length) { toast(uiText("Талбаруудаа шалгана уу"), "error"); return; }
    save.mutate({
      ...(product ? {id: product.id} : {}),
      name        : d.name.trim(),
      description : d.description,
      priceMnt    : price!,
      imageUrl    : d.imageUrl.trim() || null,
      sizes,
      inStock     : d.inStock,
      published   : d.published,
      sort        : sort ?? 0,
    });
  };

  const priceNow = toNumber(d.price);
  return (
    <Sheet title={product ? uiText("«{0}» засах", product.name) : uiText("Шинэ бараа")} onSubmit={submit} onCancel={onDone} busy={save.isPending}>
      <Field as="label" label={uiText("Нэр")} error={errs.name} wide>
        <input className="input" value={d.name} onChange={(x) => set("name", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Тайлбар")} wide>
        <textarea className="input" rows={3} value={d.description} onChange={(x) => set("description", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Үнэ, ₮{0}", priceNow ? ` · ${mnt(priceNow)}` : "")} error={errs.price}>
        <input className="input" inputMode="numeric" value={d.price} placeholder="89000" onChange={(x) => set("price", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Зургийн хаяг")} error={errs.imageUrl}>
        <input className="input" value={d.imageUrl} placeholder="/img/p-tee.png" onChange={(x) => set("imageUrl", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Хэмжээ (таслалаар, нэг хэмжээтэй бол хоосон)")} error={errs.sizes}>
        <input className="input" value={d.sizes} placeholder="S, M, L, XL" onChange={(x) => set("sizes", x.target.value)} />
      </Field>
      <Field as="label" label={uiText("Дараалал (бага нь түрүүнд)")} error={errs.sort}>
        <input className="input" inputMode="numeric" value={d.sort} onChange={(x) => set("sort", x.target.value)} />
      </Field>
      <Field label={uiText("Нөөц")}>
        <Switch on={d.inStock} onChange={(v) => set("inStock", v)} yes={uiText("Бэлэн байгаа")} no={uiText("Дууссан")} label={uiText("Нөөц")} />
      </Field>
      <Field label={uiText("Нийтлэх эсэх")}>
        <Switch on={d.published} onChange={(v) => set("published", v)} yes={uiText("Нийтэлсэн")} no={uiText("Ноорог")} label={uiText("Нийтлэх эсэх")} />
      </Field>
    </Sheet>
  );
}
