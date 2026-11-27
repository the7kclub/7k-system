import {AnimatedSegments} from "../components/AnimatedSegments";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useId,useState,type FormEvent,type MouseEvent} from "react";
import {Link,useNavigate,useSearch} from "@tanstack/react-router";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {useAuth} from "../lib/auth";
import {beginStravaLogin,discardStravaSignup,stravaAvailability} from "../server/strava";
import {beginGoogleLogin,discardGoogleSignup,googleAvailability} from "../server/google";
import {beginAppleLogin,discardAppleSignup,appleAvailability} from "../server/apple";
import {AppleLogo} from "../components/AppleLogo";
import {GoogleLogo} from "../components/GoogleLogo";
import {authCommunity} from "../content/auth-community";
import {ClubMark} from "../components/ClubNavigation";
import {StravaLogo} from "../components/StravaLogo";

export default function LoginPage() {
  useSiteLanguage();
  const {user,login,register}=useAuth();
  const {next,mode}=useSearch({from:"/login"});
  const navigate=useNavigate(),cache=useQueryClient(),id=useId();
  const registering=mode==="register";
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState("");
  const [showPassword,setShowPassword]=useState(false),[remember,setRemember]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const available=useQuery({queryKey:["strava-availability"],queryFn:()=>stravaAvailability(),retry:false});
  const googleStatus=useQuery({queryKey:["google-availability"],queryFn:()=>googleAvailability(),retry:false});
  const appleStatus=useQuery({queryKey:["apple-availability"],queryFn:()=>appleAvailability(),retry:false});
  const googlePending=googleStatus.data?.pending;
  const applePending=googlePending?null:appleStatus.data?.pending;
  const pending=googlePending||applePending?null:available.data?.pending;
  const back=next&&next.startsWith("/")&&!next.startsWith("//")&&!/[\\\x00-\x1f]/.test(next)?next:"/profile";
  useEffect(()=>{if(user)void navigate({href:back,replace:true});},[user,back,navigate]);
  useEffect(()=>{if(pending){setName(n=>n||pending.name);setRemember(pending.remember);}},[pending?.name,pending?.remember]);
  useEffect(()=>{if(googlePending){setName(n=>n||googlePending.name);setEmail(googlePending.email);setRemember(googlePending.remember);}},[googlePending?.email,googlePending?.name,googlePending?.remember]);
  useEffect(()=>{if(applePending){setEmail(v=>v||applePending.emailHint||"");setRemember(applePending.remember);}},[applePending?.emailHint,applePending?.remember]);
  const apple=useMutation({mutationFn:()=>beginAppleLogin({data:{next:back,remember}}),onSuccess:r=>window.location.assign(r.url),onError:e=>setError(e instanceof Error?e.message:uiText("Apple руу шилжиж чадсангүй. Дахин оролдоно уу."))});
  const discardApple=useMutation({mutationFn:()=>discardAppleSignup(),onSuccess:()=>cache.invalidateQueries({queryKey:["apple-availability"]})});
  const google=useMutation({mutationFn:()=>beginGoogleLogin({data:{next:back,remember}}),onSuccess:r=>window.location.assign(r.url),onError:e=>setError(e instanceof Error?e.message:uiText("Google руу шилжиж чадсангүй. Дахин оролдоно уу."))});
  const discardGoogle=useMutation({mutationFn:()=>discardGoogleSignup(),onSuccess:()=>cache.invalidateQueries({queryKey:["google-availability"]})});
  const strava=useMutation({mutationFn:()=>beginStravaLogin({data:{next:back,remember}}),onSuccess:r=>window.location.assign(r.url),onError:()=>setError(uiText("Strava руу шилжиж чадсангүй. Дахин оролдоно уу."))});
  const discard=useMutation({mutationFn:()=>discardStravaSignup(),onSuccess:()=>cache.invalidateQueries({queryKey:["strava-availability"]})});
  const authBusy=busy||google.isPending||apple.isPending||strava.isPending||discardGoogle.isPending||discardApple.isPending||discard.isPending;
  const switchMode=async(event:MouseEvent<HTMLAnchorElement>,toRegister:boolean)=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    if(authBusy){event.preventDefault();return;}
    setError("");setShowPassword(false);
    if(toRegister===registering||!googlePending)return;
    // Leaving Google completion starts the selected email form without linking Google.
    event.preventDefault();
    try{
      await discardGoogle.mutateAsync();
      await navigate({to:"/login",search:{next,mode:toRegister?"register":undefined},resetScroll:false});
    }catch{setError(uiText("Сонголтыг сольж чадсангүй. Дахин оролдоно уу."));}
  };
  const submit=async(event:FormEvent)=>{
    event.preventDefault();if(authBusy)return;setBusy(true);setError("");
    try{if(registering)await register(email,password,name,{remember,linkStrava:!!pending,linkGoogle:!!googlePending,linkApple:!!applePending});else await login(email,password,remember,!!googlePending,!!applePending);}
    catch(e){setError(e instanceof Error?e.message:uiText("Нэвтэрч чадсангүй. Дахин оролдоно уу."));}finally{setBusy(false);}
  };
  return <main className="auth-page" aria-label={registering?uiText("Бүртгүүлэх"):uiText("Нэвтрэх")}>
    <section className="auth-form-side">
      <Link className="auth-brand" to="/" aria-label={uiText("7K — нүүр хуудас")}><ClubMark /></Link>
      <div className="auth-form-wrap">
        <header className="auth-heading"><h1>{registering?uiText("7K-д нэгдээрэй"):uiText("Дахин тавтай морил.")}</h1><p>{registering?uiText("Өөрийн гүйлтийн түүхийг эхлүүлээрэй."):uiText("Бүртгэлдээ нэвтэрч, замаа үргэлжлүүлээрэй.")}</p></header>
        <AnimatedSegments className="auth-modes" label={uiText("Бүртгэлийн сонголт")} aria-busy={authBusy}>
          <Link to="/login" search={{next,mode:undefined}} activeOptions={{exact:true,explicitUndefined:true}} disabled={authBusy} resetScroll={false} onClick={event=>void switchMode(event,false)} aria-current={!registering?"page":undefined}>{uiText("Нэвтрэх")}</Link>
          <Link to="/login" search={{next,mode:"register"}} activeOptions={{exact:true,explicitUndefined:true}} disabled={authBusy} resetScroll={false} onClick={event=>void switchMode(event,true)} aria-current={registering?"page":undefined}>{uiText("Бүртгүүлэх")}</Link>
        </AnimatedSegments>
        {googlePending&&<div className="auth-pending auth-pending--google"><GoogleLogo/><p><b>{googlePending.name}</b> {uiText(" · Google баталгаажлаа.")}<br/>{googlePending.existing?uiText("7K нууц үгээрээ нэвтэрч Google-ээ холбоно уу."):uiText("Нэр, нууц үгээ сонгож 7K бүртгэлээ дуусгана уу.")}</p><button type="button" disabled={discardGoogle.isPending} onClick={()=>discardGoogle.mutate()}>{uiText("Болих")}</button></div>}
        {applePending&&<div className="auth-pending auth-pending--apple"><AppleLogo/><p><b>{uiText("Apple баталгаажлаа.")}</b><br/>{uiText("7K бүртгэлээ дуусгах эсвэл өмнөх бүртгэлдээ нэвтэрч холбоно уу.")}</p><button type="button" disabled={discardApple.isPending} onClick={()=>discardApple.mutate()}>{uiText("Болих")}</button></div>}
        {pending&&registering&&<div className="auth-pending"><StravaLogo /><p><b>{pending.name}</b> {uiText(" · Strava баталгаажлаа.")}<br />{uiText("Бүртгэлээ дуусгахын тулд мэдээллээ бөглөнө үү.")}</p><button type="button" disabled={discard.isPending} onClick={()=>discard.mutate()}>{uiText("Болих")}</button></div>}
        {!googlePending&&!applePending&&!pending&&<>
          <div className="auth-providers" aria-label={uiText("Өөр бүртгэлээр үргэлжлүүлэх")}>
            <button className="auth-google" type="button" aria-label={registering?uiText("Google-ээр бүртгүүлэх"):uiText("Google-ээр нэвтрэх")} disabled={!googleStatus.data?.configured||google.isPending||busy||strava.isPending||apple.isPending} onClick={()=>{setError("");google.mutate();}}><GoogleLogo/>{google.isPending?uiText("Түр хүлээнэ үү…"):"Google"}</button>
            <button className="auth-apple" type="button" aria-label={registering?uiText("Apple-ээр бүртгүүлэх"):uiText("Apple-ээр нэвтрэх")} disabled={!appleStatus.data?.configured||apple.isPending||busy||google.isPending||strava.isPending} onClick={()=>{setError("");apple.mutate();}}><AppleLogo/>{apple.isPending?uiText("Түр хүлээнэ үү…"):"Apple"}</button>
            <button className="strava-button auth-strava" type="button" aria-label={uiText("Strava-аар үргэлжлүүлэх")} disabled={!available.data?.configured||strava.isPending||busy||google.isPending||apple.isPending} onClick={()=>{setError("");strava.mutate();}}><StravaLogo/>{strava.isPending?uiText("Түр хүлээнэ үү…"):"Strava"}</button>
          </div>
          {(googleStatus.data&&!googleStatus.data.configured||appleStatus.data&&!appleStatus.data.configured||available.data&&!available.data.configured)&&<p className="auth-provider-note">{[googleStatus.data&&!googleStatus.data.configured?"Google":"",appleStatus.data&&!appleStatus.data.configured?"Apple":"",available.data&&!available.data.configured?"Strava":""].filter(Boolean).join(", ")} {uiText(" холболт одоогоор идэвхгүй.")}</p>}
          {googleStatus.isError&&<button type="button" className="link auth-provider-note" onClick={()=>void googleStatus.refetch()}>{uiText("Google нэвтрэлтийг дахин шалгах")}</button>}
          {appleStatus.isError&&<button type="button" className="link auth-provider-note" onClick={()=>void appleStatus.refetch()}>{uiText("Apple нэвтрэлтийг дахин шалгах")}</button>}
          {available.isError&&<button type="button" className="link auth-provider-note" onClick={()=>void available.refetch()}>{uiText("Strava холболтыг дахин шалгах")}</button>}
          <div className="auth-divider"><span>{uiText("эсвэл имэйлээр")}</span></div>
        </>}
        <form className="auth-form" onSubmit={submit}>
          {registering&&<label className="auth-field" htmlFor={`${id}-name`}><span>{uiText("Нэр")}</span><input id={`${id}-name`} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" maxLength={200} required placeholder={uiText("Таны нэр")} /></label>}
          <label className="auth-field" htmlFor={`${id}-email`}><span>{uiText("Имэйл")}</span><input id={`${id}-email`} type="email" readOnly={!!googlePending} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" maxLength={320} required placeholder={uiText("Таны имэйл хаяг")} /></label>
          <label className="auth-field" htmlFor={`${id}-password`}><span>{uiText("Нууц үг")}{registering&&<small>{uiText("8-аас дээш тэмдэгт")}</small>}</span><div className="auth-password"><input id={`${id}-password`} type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={registering?"new-password":"current-password"} minLength={registering?8:1} maxLength={1000} required placeholder={uiText("Нууц үгээ оруулна уу")} /><button type="button" aria-label={showPassword?uiText("Нууц үг нуух"):uiText("Нууц үг харуулах")} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword&&<path d="m3 3 18 18" />}</svg></button></div></label>
          <label className="auth-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} /><span>{uiText("Нэвтэрсэн хэвээр хадгалах")}</span></label>
          {error&&<p className="error" role="alert">{uiText(error)}</p>}
          <button className="auth-submit" type="submit" disabled={authBusy}>{busy?uiText("Түр хүлээнэ үү…"):registering?uiText("Бүртгүүлэх"):googlePending?uiText("Нэвтрээд Google холбох"):applePending?uiText("Нэвтрээд Apple холбох"):uiText("Нэвтрэх")}<span aria-hidden="true">→</span></button>
        </form>
        {pending&&!registering&&<p className="auth-provider-note">{uiText("Имэйлээрээ нэвтэрсний дараа профайлаасаа Strava холбож болно.")}</p>}
      </div>
      <Link className="auth-home" to="/">{uiText("← Нүүр хуудас")}</Link>
    </section>
    <aside className={`auth-story${authCommunity.imageUrl?" auth-story--photo":""}`} aria-label={uiText("7K хамт олон ба гишүүдийн сэтгэгдэл")}>
      {authCommunity.imageUrl&&<img className="auth-community-photo" src={authCommunity.imageUrl} alt={authCommunity.imageAlt}/>}
      <div className="auth-story-top"><ClubMark/><span>{uiText("7K · Хамт олон")}</span></div>
      {authCommunity.reviews.length>0&&<div className="auth-member-reviews">{authCommunity.reviews.map((review,i)=><figure className="auth-member-review" key={i}><blockquote>“{review.quote}”</blockquote><figcaption><strong>{review.member}</strong>{review.detail&&<span>{review.detail}</span>}</figcaption></figure>)}</div>}
    </aside>
  </main>;
}
