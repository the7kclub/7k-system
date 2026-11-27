import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useRef,useState} from "react";
import {createFileRoute,Link} from "@tanstack/react-router";
import {finishGoogle} from "../server/google";
import {GoogleLogo} from "../components/GoogleLogo";
export const Route=createFileRoute("/auth/google/callback")({component:GoogleCallback});
function GoogleCallback(){
  useSiteLanguage();
  const [error,setError]=useState("");const request=useRef<ReturnType<typeof finishGoogle>|null>(null);
  useEffect(()=>{
    let active=true;
    if(!request.current){
      const params=new URLSearchParams(window.location.search),state=params.get("state"),code=params.get("code")??undefined,denied=params.get("error")??undefined;
      window.history.replaceState(window.history.state,"",window.location.pathname);
      if(!state){setError(uiText("Google зөвшөөрлийн холбоос хүчингүй байна. Дахин оролдоно уу."));return;}
      request.current=finishGoogle({data:{state,code,error:denied}});
    }
    request.current.then(result=>{if(active)window.location.replace(result.needsRegistration||result.needsPassword?`/login?${result.needsRegistration?"mode=register&":""}next=${encodeURIComponent(result.next)}`:result.next);}).catch(error=>{if(active)setError(error instanceof Error&&error.message.startsWith("Google")?error.message:uiText("Google нэвтрэлтийг дуусгаж чадсангүй. Дахин оролдоно уу."));});
    return()=>{active=false;};
  },[]);
  return <main className="auth-callback"><GoogleLogo/><h1>{error?uiText("Нэвтрэлт дууссангүй"):uiText("Google бүртгэлийг шалгаж байна…")}</h1><p role={error?"alert":"status"}>{error||uiText("Таны Google зөвшөөрлийг баталгаажуулж байна.")}</p>{error&&<Link className="btn" to="/login">{uiText("Нэвтрэх рүү")}</Link>}</main>;
}
