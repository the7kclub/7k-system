import {useEffect,useId,useState,type FormEvent} from "react";
import {Link,useNavigate,useSearch} from "@tanstack/react-router";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {useAuth} from "../lib/auth";
import {beginStravaLogin,discardStravaSignup,stravaAvailability} from "../server/strava";
import {ClubMark} from "../components/ClubNavigation";
import {StravaLogo} from "../components/StravaLogo";

export default function LoginPage() {
  const {user,login,register}=useAuth();
  const {next,mode}=useSearch({from:"/login"});
  const navigate=useNavigate(),cache=useQueryClient(),id=useId();
  const registering=mode==="register";
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState("");
  const [showPassword,setShowPassword]=useState(false),[remember,setRemember]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const available=useQuery({queryKey:["strava-availability"],queryFn:()=>stravaAvailability(),retry:false});
  const pending=available.data?.pending;
  const back=next&&next.startsWith("/")&&!next.startsWith("//")&&!/[\\\x00-\x1f]/.test(next)?next:"/profile";
  useEffect(()=>{if(user)void navigate({href:back,replace:true});},[user,back,navigate]);
  useEffect(()=>{if(pending){setName(n=>n||pending.name);setRemember(pending.remember);}},[pending?.name,pending?.remember]);
  const strava=useMutation({mutationFn:()=>beginStravaLogin({data:{next:back,remember}}),onSuccess:r=>window.location.assign(r.url),onError:()=>setError("Strava руу шилжиж чадсангүй. Дахин оролдоно уу.")});
  const discard=useMutation({mutationFn:()=>discardStravaSignup(),onSuccess:()=>cache.invalidateQueries({queryKey:["strava-availability"]})});
  const submit=async(event:FormEvent)=>{
    event.preventDefault();setBusy(true);setError("");
    try{if(registering)await register(email,password,name,{remember,linkStrava:!!pending});else await login(email,password,remember);}
    catch(e){setError(e instanceof Error?e.message:"Нэвтэрч чадсангүй. Дахин оролдоно уу.");}finally{setBusy(false);}
  };
  return <main className="auth-page" aria-label={registering?"Бүртгүүлэх":"Нэвтрэх"}>
    <section className="auth-form-side">
      <Link className="auth-brand" to="/" aria-label="7K — нүүр хуудас"><ClubMark /></Link>
      <div className="auth-form-wrap">
        <div className="auth-user-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 22v-2a8 8 0 0 1 16 0v2" /></svg></div>
        <header className="auth-heading"><h1>{registering?"7K-д нэгдээрэй":"Дахин тавтай морил."}</h1><p>{registering?"Өөрийн гүйлтийн түүхийг эхлүүлээрэй.":"Бүртгэлдээ нэвтэрч, замаа үргэлжлүүлээрэй."}</p></header>
        {pending&&registering&&<div className="auth-pending"><StravaLogo /><p><b>{pending.name}</b> · Strava баталгаажлаа.<br />Бүртгэлээ дуусгахын тулд мэдээллээ бөглөнө үү.</p><button type="button" disabled={discard.isPending} onClick={()=>discard.mutate()}>Болих</button></div>}
        <form className="auth-form" onSubmit={submit}>
          {registering&&<label className="auth-field" htmlFor={`${id}-name`}><span>Нэр</span><input id={`${id}-name`} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" maxLength={200} required placeholder="Таны нэр" /></label>}
          <label className="auth-field" htmlFor={`${id}-email`}><span>Имэйл</span><input id={`${id}-email`} type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" maxLength={320} required placeholder="Таны имэйл хаяг" /></label>
          <label className="auth-field" htmlFor={`${id}-password`}><span>Нууц үг{registering&&<small>8-аас дээш тэмдэгт</small>}</span><div className="auth-password"><input id={`${id}-password`} type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={registering?"new-password":"current-password"} minLength={registering?8:1} maxLength={1000} required placeholder="Нууц үгээ оруулна уу" /><button type="button" aria-label={showPassword?"Нууц үг нуух":"Нууц үг харуулах"} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword&&<path d="m3 3 18 18" />}</svg></button></div></label>
          <label className="auth-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} /><span>Нэвтэрсэн хэвээр хадгалах</span></label>
          {error&&<p className="error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy||strava.isPending}>{busy?"Түр хүлээнэ үү…":registering?"Бүртгэл үүсгэх":"Нэвтрэх"}<span aria-hidden="true">→</span></button>
        </form>
        {!pending&&<><div className="auth-divider"><span>эсвэл</span></div><button className="strava-button auth-strava" type="button" disabled={!available.data?.configured||strava.isPending||busy} onClick={()=>{setError("");strava.mutate();}}><StravaLogo />{strava.isPending?"Strava руу шилжиж байна…":"Strava-аар үргэлжлүүлэх"}</button>{available.data&&!available.data.configured&&<p className="auth-provider-note">Strava холболт хараахан тохируулагдаагүй байна.</p>}{available.isError&&<button type="button" className="link auth-provider-note" onClick={()=>void available.refetch()}>Strava холболтыг дахин шалгах</button>}</>}
        <p className="auth-swap">{registering?"Бүртгэлтэй юу? ":"Анх удаа юу? "}<Link to="/login" search={{next,mode:registering?undefined:"register"}} onClick={()=>setError("")}>{registering?"Нэвтрэх":"Клубт нэгдэх"}</Link></p>
        {pending&&!registering&&<p className="auth-provider-note">Имэйлээрээ нэвтэрсний дараа профайлаасаа Strava холбож болно.</p>}
      </div>
      <Link className="auth-home" to="/">← Нүүр хуудас</Link>
    </section>
    <aside className="auth-story" aria-label="7K гүйгчдийн клуб">
      <div className="auth-story-top"><ClubMark /><span>Улаанбаатар · Гүйгчдийн клуб</span></div>
      <svg className="auth-track" viewBox="0 0 500 650" fill="none" aria-hidden="true">{[0,1,2,3].map(i=><rect key={i} x={30+i*28} y={30+i*28} width={440-i*56} height={590-i*56} rx={220-i*28} />)}<path d="M250 30v170" /></svg>
      <div className="auth-story-words"><span className="label">Нэг клуб. Олон хэмнэл.</span><h2>Замд гар.<br /><i>Хамтдаа гүй.</i></h2><p>Гүйлт, хамт олон, таны 7K түүх —<br />нэг бүртгэлээр.</p><div className="auth-story-sign"><ClubMark /><span>7K гүйгчдийн хамт олон</span></div></div>
    </aside>
  </main>;
}
