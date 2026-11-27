import {useQuery} from "@tanstack/react-query";
import {Link} from "@tanstack/react-router";
import {listMembers} from "../server/members";
import {useAuth} from "../lib/auth";
import {useLanguage,translate as t} from "../lib/i18n";
import {fullDate as fullDay} from "../lib/format";
import {MemberAvatar,MemberLink,MembersGate} from "./MemberBasics";
export function MemberDirectory({q,page,onQuery}:{q:string;page:number;onQuery:(value:string)=>void}){
  useLanguage();const {user}=useAuth();const query=useQuery({queryKey:["members",user?.id,q,page],queryFn:()=>listMembers({data:{q,page}}),enabled:!!user});
  return <div className="wrap member-directory"><MembersGate><label className="field member-find"><span>{t("Гишүүн хайх")}</span><input className="input" type="search" placeholder={t("Нэр эсвэл 7K ID")} value={q} maxLength={120} onChange={e=>onQuery(e.target.value)}/></label>
    {query.isPending?<p role="status">{t("Ачааллаж байна…")}</p>:query.isError?<div className="member-status"><p>{t("Гишүүдийг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void query.refetch()}>{t("Дахин ачаалах")}</button></div>:<><ul className="member-directory-grid">{query.data.members.map(m=><li key={m.clubId}><MemberLink clubId={m.clubId} className="member-person-card"><MemberAvatar name={m.name} src={m.avatarUrl}/><span><strong>{m.name}</strong><small>{m.clubId}</small><small>{t("Гишүүн болсон")} · {fullDay(m.joinedAt)}</small></span><span aria-hidden="true">↗</span></MemberLink></li>)}</ul>{query.data.members.length===0&&<p className="member-status">{t("Гишүүн олдсонгүй.")}</p>}<nav className="member-pagination" aria-label={t("Хуудас")}>
      {page>1&&<Link className="btn btn-quiet" to="/community" search={{tab:"members",q:q||undefined,page:page-1}} resetScroll={false}>{t("Өмнөх")}</Link>}
      {page*24<query.data.total&&<Link className="btn btn-quiet" to="/community" search={{tab:"members",q:q||undefined,page:page+1}} resetScroll={false}>{t("Дараах")}</Link>}
    </nav></>}
  </MembersGate></div>;
}
