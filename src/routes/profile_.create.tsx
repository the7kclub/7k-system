import {createFileRoute,Link} from '@tanstack/react-router';
import {z} from 'zod';
import {PostStudio} from '../components/post-studio/PostStudio';
import {useAuth} from '../lib/auth';
import {useLanguage} from '../lib/i18n';
export const Route=createFileRoute('/profile_/create')({
 validateSearch:z.object({aspect:z.enum(['post','story']).optional().catch(undefined),panel:z.enum(['photo','background','player','earbuds','aspect','strava']).optional().catch(undefined)}),
 component:PostStudioPage,
});
function PostStudioPage(){
 const {t}=useLanguage(),{user,loading}=useAuth(),search=Route.useSearch(),navigate=Route.useNavigate();
 if(loading)return <main className="page wrap"><p className="skeleton">{t('Ачааллаж байна…')}</p></main>;
 if(!user)return <main className="page wrap page-head"><h1>{t('Пост / Стори')}</h1><p className="lead">{t('Нэвтэрч үргэлжлүүлнэ үү.')}</p><Link className="btn" to="/login" search={{next:'/profile/create'}}>{t('Нэвтрэх')}</Link></main>;
 return <main className="page ps-page"><header className="ps-page-head"><Link className="rc-text-link" to="/profile">← {t('Миний профайл')}</Link><h1>{t('Пост / Стори')}</h1><span>7k club</span></header><PostStudio aspect={search.aspect??'post'} panel={search.panel??'background'} onAspect={aspect=>void navigate({search:old=>({...old,aspect:aspect==='post'?undefined:aspect}),replace:true,resetScroll:false})} onPanel={panel=>void navigate({search:old=>({...old,panel:panel==='background'?undefined:panel}),replace:true,resetScroll:false})}/></main>;
}
