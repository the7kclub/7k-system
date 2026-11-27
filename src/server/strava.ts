import {z} from "zod";
import {createServerFn} from "@tanstack/react-start";

async function safely<T>(operation:()=>Promise<T>):Promise<T> {
  try{return await operation();}catch(error){
    const message=error instanceof Error?error.message:"";
    if(/^(Strava|Энэ Strava|Өмнөх Strava|Нэвтэрсэн бүртгэл|Нэвтрэх шаардлагатай)/.test(message)&&message.length<=240)throw new Error(message);
    throw new Error("Strava хүсэлтийг гүйцэтгэж чадсангүй. Дахин оролдоно уу.");
  }
}

export const stravaAvailability=createServerFn({method:"GET"}).handler(async()=>
  safely(async()=>(await import("./strava-service")).availability()));

export const beginStravaLogin=createServerFn({method:"POST"})
  .inputValidator(z.object({next:z.string().max(2048).optional(),remember:z.boolean().default(true)}))
  .handler(async({data})=>safely(async()=>(await import("./strava-service")).begin(null,data.next,data.remember)));

export const beginStravaLink=createServerFn({method:"POST"})
  .handler(async()=>{
    const user=await (await import("./session")).requireUser();
    return safely(async()=>(await import("./strava-service")).begin(user.id,"/profile"));
  });

export const finishStrava=createServerFn({method:"POST"})
  .inputValidator(z.object({state:z.string().min(20).max(256),code:z.string().max(2048).optional(),error:z.string().max(200).optional()}))
  .handler(async({data})=>safely(async()=>(await import("./strava-service")).finish(data)));

export const discardStravaSignup=createServerFn({method:"POST"})
  .handler(async()=>{await (await import("./strava-service")).discardSignup();return true;});

export const myStrava=createServerFn({method:"GET"}).handler(async()=>{
  const user=await (await import("./session")).requireUser();
  return safely(async()=>(await import("./strava-service")).status(user.id));
});

export const disconnectStrava=createServerFn({method:"POST"}).handler(async()=>{
  const user=await (await import("./session")).requireUser();
  await safely(async()=>(await import("./strava-service")).disconnect(user.id));
  return true;
});
