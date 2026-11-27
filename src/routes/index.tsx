import {createFileRoute, Link} from "@tanstack/react-router";
import {z} from "zod";
import {useAuth} from "../lib/auth";
import {ClubMark, ClubRouteMenu} from "../components/ClubNavigation";

export const Route = createFileRoute("/")({
  // Older links with a selected run still resolve to the navigation home.
  validateSearch: z.object({run:z.coerce.number().int().positive().optional().catch(undefined)}),
  component: Home,
});

function Home() {
  const {user,loading}=useAuth();
  return (
    <main className="home-hub">
      <header className="home-top">
        <Link className="home-brand" to="/" aria-label="7K — нүүр хуудас"><ClubMark /><span>Гүйгчдийн клуб</span></Link>
        <div className="home-top-links">
        {user ? <Link className="home-account" to="/profile">Миний 7K <span aria-hidden="true">↗</span></Link>
          : !loading&&<Link className="home-account" to="/login">Нэвтрэх <span aria-hidden="true">↗</span></Link>}</div>
      </header>
      <h1>Өөрийн <i>замыг сонго.</i></h1>
      <div className="home-soft-stage"><ClubRouteMenu className="soft-tabs--home"/></div>
      <footer className="home-base"><span>© {new Date().getFullYear()} 7K</span><a href="https://www.the7k.club/">the7k.club ↗</a></footer>
    </main>
  );
}
