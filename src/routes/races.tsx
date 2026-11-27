import {createFileRoute,Outlet} from '@tanstack/react-router';
export const Route=createFileRoute('/races')({component:()=> <main className="page rc"><div className="wrap rc-wrap"><Outlet/></div></main>});
