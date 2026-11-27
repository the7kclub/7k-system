import {z} from "zod";
import {createServerFn} from "@tanstack/react-start";
async function safely<T>(action:()=>Promise<T>):Promise<T>{try{return await action();}catch(error){const message=error instanceof Error?error.message:"";throw new Error(message.startsWith("Apple")&&message.length<240?message:"Apple хүсэлтийг гүйцэтгэж чадсангүй. Дахин оролдоно уу.");}}
export const appleAvailability=createServerFn({method:"GET"}).handler(async()=>safely(async()=>(await import("./apple-service")).availability()));
export const beginAppleLogin=createServerFn({method:"POST"}).inputValidator(z.object({next:z.string().max(2048).optional(),remember:z.boolean().default(true)})).handler(async({data})=>safely(async()=>(await import("./apple-service")).begin(data.next,data.remember)));
export const finishApple=createServerFn({method:"POST"}).inputValidator(z.object({state:z.string().min(20).max(256),code:z.string().max(4096).optional(),error:z.string().max(200).optional()})).handler(async({data})=>safely(async()=>(await import("./apple-service")).finish(data)));
export const discardAppleSignup=createServerFn({method:"POST"}).handler(async()=>{await (await import("./apple-service")).discardSignup();return true;});
