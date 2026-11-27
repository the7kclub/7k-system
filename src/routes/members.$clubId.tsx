import {createFileRoute,Link} from "@tanstack/react-router";
import {useQuery} from "@tanstack/react-query";
import {z} from "zod";
import {getMember} from "../server/members";
import {useAuth} from "../lib/auth";
import {useLanguage,translate as t} from "../lib/i18n";
import {MembersGate} from "../components/MemberBasics";
import {MemberProfileView} from "../components/MemberProfileView";
export const Route=createFileRoute("/members/$clubId")({validateSearch:z.object({section:z.enum(["events","shared","badges","medals"]).optional().catch(undefined)}),component:MemberPage});
function MemberPage(){useLanguage();const {clubId}=Route.useParams(),{section}=Route.useSearch(),go=Route.useNavigate(),{user}=useAuth();
  const query=useQuery({queryKey:["member",clubId,user?.id],queryFn:()=>getMember({data:{clubId}}),enabled:!!user});
  return <main className="page member-page"><div className="wrap"><Link className="rc-text-link" to="/community" search={{tab:"members"}}>← {t("Гишүүд")}</Link><MembersGate>{query.isPending?<p className="member-status" role="status">{t("Ачааллаж байна…")}</p>:query.isError?<div className="member-status"><h1>{t("Гишүүний профайлыг ачаалж чадсангүй.")}</h1><button className="btn btn-quiet" onClick={()=>void query.refetch()}>{t("Дахин ачаалах")}</button></div>:<MemberProfileView key={clubId} profile={query.data} section={section??"events"} onSection={v=>void go({search:{section:v==="events"?undefined:v as "shared"|"badges"|"medals"},resetScroll:false})}/>}</MembersGate></div></main>;
}
