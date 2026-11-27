import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useRef,useState} from "react";
import {createFileRoute,Link} from "@tanstack/react-router";
import {finishApple} from "../server/apple";
import {AppleLogo} from "../components/AppleLogo";
export const Route=createFileRoute("/auth/apple/callback")({component:AppleCallback});
function AppleCallback(){
  useSiteLanguage();
  const [error,setError]=useState("");const request=useRef<ReturnType<typeof finishApple>|null>(null);
  useEffect(()=>{
    let active=true;
    if(!request.current){
      const params=new URLSearchParams(window.location.search),state=params.get("state"),code=params.get("code")??undefined,denied=params.get("error")??undefined;
      window.history.replaceState(window.history.state,"",window.location.pathname);
      if(!state){setError(uiText("Apple зөвшөөрлийн холбоос хүчингүй байна. Дахин оролдоно уу."));return;}
      request.current=finishApple({data:{state,code,error:denied}});
    }
    request.current.then(result=>{if(active)window.location.replace(result.needsRegistration?`/login?mode=register&next=${encodeURIComponent(result.next)}`:result.next);}).catch(error=>{if(active)setError(error instanceof Error&&error.message.startsWith("Apple")?error.message:uiText("Apple нэвтрэлтийг дуусгаж чадсангүй. Дахин оролдоно уу."));});
    return()=>{active=false;};
  },[]);
  return <main className="auth-callback"><AppleLogo/><h1>{error?uiText("Нэвтрэлт дууссангүй"):uiText("Apple бүртгэлийг шалгаж байна…")}</h1><p role={error?"alert":"status"}>{error||uiText("Таны Apple зөвшөөрлийг баталгаажуулж байна.")}</p>{error&&<Link className="btn" to="/login">{uiText("Нэвтрэх рүү")}</Link>}</main>;
}
