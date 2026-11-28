import {ClubSocialLinks} from "../components/ClubSocialLinks";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {Link, createFileRoute} from "@tanstack/react-router";
import {z} from "zod";
import {useAuth} from "../lib/auth";
import {LanguageSwitch} from "../lib/i18n";
import {SHOP_URL} from "../lib/links";
import {ServiceCard, ServiceGraphic} from "../components/ServiceCard";

export const Route = createFileRoute("/")({
  // Older links with a selected run still resolve to the navigation home.
  validateSearch: z.object({run:z.coerce.number().int().positive().optional().catch(undefined)}),
  component: Home,
});

function Home() {
  useSiteLanguage();
  const {user}=useAuth();
  const staff=!!user&&user.role!=="user";
  return (
    <main className="home-hub">
      <h1>{uiText("Өөрийн ")}<i>{uiText("замыг сонго.")}</i></h1>
      <nav className="home-grid" aria-label={uiText("Клубын хэсгүүд")} data-admin={staff||undefined}>
        <ServiceCard title={uiText("Эвентүүд")} to="/events" variant="red" graphic={<ServiceGraphic kind="events" />} />
        <ServiceCard title={uiText("Календарь")} to="/calendar" variant="blue" graphic={<ServiceGraphic kind="calendar" />} />
        <ServiceCard title={uiText("Хамт олон")} to="/community" variant="paper" graphic={<ServiceGraphic kind="community" />} />
        <ServiceCard title={uiText("Дэлгүүр")} href={SHOP_URL} variant="gray" graphic={<ServiceGraphic kind="shop" />} />
        <ServiceCard title={uiText("Профайл")} to="/profile" variant="slate" graphic={<ServiceGraphic kind="profile" />} />
        {staff&&<ServiceCard title={uiText("Удирдлага")} to="/admin" variant="gray" graphic={<ServiceGraphic kind="admin" />} />}
      </nav>
      <Link className="home-first-run" to="/first-run">{uiText("Анх удаа гүйх гэж байна уу?")} <span aria-hidden="true">→</span></Link>
      <footer className="home-base"><LanguageSwitch/><ClubSocialLinks/><span>© {new Date().getFullYear()} {uiText("7k клүб")}</span></footer>
    </main>
  );
}
