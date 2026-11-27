import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useRef,useState} from "react";
import {createFileRoute,Link} from "@tanstack/react-router";
import {finishStrava} from "../server/strava";
import {StravaLogo} from "../components/StravaLogo";

export const Route=createFileRoute("/auth/strava/callback")({component:StravaCallback});
function StravaCallback() {
  useSiteLanguage();
  const [error,setError]=useState("");
  const request=useRef<ReturnType<typeof finishStrava>|null>(null);
  useEffect(()=>{
    let active=true;
    if(!request.current){
      const params=new URLSearchParams(window.location.search),state=params.get("state"),code=params.get("code")??undefined,denied=params.get("error")??undefined;
      // OAuth codes are single-use credentials: remove them from the visible address immediately.
      window.history.replaceState(window.history.state,"",window.location.pathname);
      if(!state){setError(uiText("Strava зөвшөөрлийн холбоос хүчингүй байна. Дахин холбоно уу."));return;}
      request.current=finishStrava({data:{state,code,error:denied}});
    }
    request.current.then(result=>{
      if(!active)return;
      window.location.replace(result.needsRegistration?`/login?mode=register&next=${encodeURIComponent(result.next)}`:result.next);
    }).catch(error=>{if(active)setError(error instanceof Error&&/^(Strava|Энэ Strava|Өмнөх Strava|Нэвтэрсэн бүртгэл|Нэвтрэх шаардлагатай)/.test(error.message)?error.message:uiText("Strava холболтыг дуусгаж чадсангүй. Дахин оролдоно уу."));});
    return()=>{active=false;};
  },[]);
  return <main className="auth-callback"><StravaLogo /><h1>{error?uiText("Холболт дууссангүй"):uiText("Strava-г холбож байна…")}</h1><p role={error?"alert":"status"}>{error||uiText("Таны Strava зөвшөөрлийг баталгаажуулж байна.")}</p>{error&&<div><Link className="btn" to="/login">{uiText("Нэвтрэх рүү")}</Link><Link className="link" to="/profile">{uiText("Профайл руу")}</Link></div>}</main>;
}
