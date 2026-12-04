import {z} from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {HomeSettings} from "../lib/homepage";

export const publicHome=createServerFn({method:"GET"}).handler(async():Promise<HomeSettings>=>{
  const {db}=await import("./db");
  const {defaultHome,homeSchema}=await import("../lib/homepage");
  const row=await db()("home_settings").where({id:"home"}).first("settings");
  const settings=row?homeSchema.parse(row.settings):defaultHome;
  return {...settings,cards:settings.cards.filter(c=>c.enabled)};
});
export const adminHome=createServerFn({method:"GET"}).handler(async():Promise<{settings:HomeSettings;revision:number}>=>{
  const user=await (await import("./session")).requireUser();
  if(user.role!=="admin")throw new Error("Эрх хүрэхгүй байна");
  const {db}=await import("./db");
  const {defaultHome,homeSchema}=await import("../lib/homepage");
  const row=await db()("home_settings").where({id:"home"}).first("settings","revision");
  return {settings:row?homeSchema.parse(row.settings):defaultHome,revision:row?.revision??0};
});
export const saveHome=createServerFn({method:"POST"})
  .inputValidator(z.object({settings:z.unknown(),revision:z.number().int().min(0)}))
  .handler(async({data}):Promise<{settings:HomeSettings;revision:number}>=>{
    const user=await (await import("./session")).requireUser();
    if(user.role!=="admin")throw new Error("Эрх хүрэхгүй байна");
    const {db}=await import("./db");
    const {defaultHome,homeSchema}=await import("../lib/homepage");
    const settings=homeSchema.parse(data.settings);
    return db().transaction(async trx=>{
      await trx("home_settings").insert({id:"home",settings:JSON.stringify(defaultHome),revision:0}).onConflict("id").ignore();
      const row=await trx("home_settings").where({id:"home"}).forUpdate().first("revision");
      if(row.revision!==data.revision)throw new Error("Нүүр хуудас өөрчлөгдсөн байна. Шинэчилж дахин засна уу.");
      const revision=row.revision+1;
      await trx("home_settings").where({id:"home"}).update({settings:JSON.stringify(settings),revision,updated_by:user.id,updated_at:trx.fn.now()});
      return {settings,revision};
    });
  });
