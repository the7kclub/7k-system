import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {Link,createFileRoute} from '@tanstack/react-router';
import {useQuery} from '@tanstack/react-query';
import {organizerDirectory} from '../server/races';
import {useRaceLanguage} from '../lib/races/i18n';
export const Route=createFileRoute('/races/organizers')({component:Organizers});
function Organizers(){
  useSiteLanguage();const {t}=useRaceLanguage(),q=useQuery({queryKey:['race-organizers-public'],queryFn:()=>organizerDirectory()});return <section><div className="rc-row rc-section-head"><Link className="rc-button" to="/calendar">← {t('calendar')}</Link><h1>{t('organizers')}</h1></div>{q.isPending?<p className="empty">{t('loading')}</p>:q.isError?<div className="empty"><p>{t('error')}</p><button className="rc-button" onClick={()=>void q.refetch()}>{t('retry')}</button></div>:!q.data.length?<p className="empty">{t('emptyQueue')}</p>:q.data.map(o=><article className="rc-directory-row" key={o.id}><h2>{o.org_name}</h2><span className="rc-badge">{t('verified')}</span></article>)}<Link className="rc-button" to="/races/contribute">{t('apply')}</Link></section>;}
