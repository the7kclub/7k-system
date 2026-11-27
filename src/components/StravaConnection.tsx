import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {beginStravaLink,disconnectStrava,myStrava} from "../server/strava";
import {StravaLogo} from "./StravaLogo";
import {Confirm,toast,toastError} from "./ui";

export function StravaConnection({own}:{own:boolean}) {
  useSiteLanguage();
  const cache=useQueryClient(),[confirm,setConfirm]=useState(false);
  const status=useQuery({queryKey:["strava"],queryFn:()=>myStrava(),enabled:own,retry:false});
  const connect=useMutation({mutationFn:()=>beginStravaLink(),onSuccess:result=>window.location.assign(result.url),onError:toastError});
  const disconnect=useMutation({mutationFn:()=>disconnectStrava(),onSuccess:async()=>{setConfirm(false);await Promise.all([cache.invalidateQueries({queryKey:["strava"]}),cache.invalidateQueries({queryKey:["profile"]})]);toast(uiText("Strava холболт салгагдлаа"));},onError:toastError});
  const data=status.data;
  return <section className="pro-sec pro-strava" aria-label={uiText("Strava холболт")}>
    <div className="pro-strava-brand"><StravaLogo /><h2>Strava</h2></div>
    <div className="pro-strava-content">
      <h3>{data?.connected?uiText("Strava холбогдсон"):uiText("Гүйлтийн бүртгэлээ холбоорой")}</h3>
      <p className="muted">{data?.athlete?uiText("{0} · Таны Strava бүртгэл энэ 7K ID-тай холбогдсон.", data.athlete.name):uiText("Имэйлээр бүртгүүлсэн бол Strava-гаа эндээс холбоод, дараагийн удаа Strava-аар нэвтрэх боломжтой.")}</p>
      <p className="pro-strava-note">{uiText("Клубын км, амжилт одоогоор 7K ирцээс тооцогдоно.")}</p>
      {!own?<Link className="strava-button" to="/login" search={{next:"/profile"}}><StravaLogo />{uiText("Нэвтэрч Strava холбох")}</Link>
        : status.isPending?<p role="status" className="muted">{uiText("Холболтыг шалгаж байна…")}</p>
        : status.isError?<button className="btn btn-quiet" type="button" onClick={()=>void status.refetch()}>{uiText("Дахин шалгах")}</button>
        : <>
          {!data?.configured&&<p className="pro-strava-note">{uiText("Strava холболт хараахан тохируулагдаагүй байна.")}</p>}
          <div className="pro-strava-actions">
            {data?.athlete?<><a className="link" href={`https://www.strava.com/athletes/${data.athlete.id}`} target="_blank" rel="noopener noreferrer">{uiText("Strava профайл нээх ↗")}</a><button className="btn btn-quiet" type="button" disabled={!data.configured||disconnect.isPending} onClick={()=>setConfirm(true)}>{uiText("Холболт салгах")}</button></>
              : <button className="strava-button" type="button" disabled={!data?.configured||connect.isPending} onClick={()=>connect.mutate()}><StravaLogo />{connect.isPending?uiText("Strava руу шилжиж байна…"):uiText("Strava холбох")}</button>}
          </div>
        </>}
    </div>
    {confirm&&<Confirm title={uiText("Strava холболтыг салгах уу?")} body={uiText("7K бүртгэл, ирц тань хадгалагдана. Дараа нь имэйл, нууц үгээрээ нэвтэрч болно.")} yes={disconnect.isPending?uiText("Салгаж байна…"):uiText("Холболт салгах")} onYes={()=>{if(!disconnect.isPending)disconnect.mutate();}} onNo={()=>{if(!disconnect.isPending)setConfirm(false);}} />}
  </section>;
}
