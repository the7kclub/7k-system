import {createFileRoute} from "@tanstack/react-router";
import {z} from "zod";
import {useAuth} from "../lib/auth";
import {SHOP_URL} from "../lib/links";
import {ServiceCard, ServiceGraphic} from "../components/ServiceCard";

export const Route = createFileRoute("/")({
  // Older links with a selected run still resolve to the navigation home.
  validateSearch: z.object({run:z.coerce.number().int().positive().optional().catch(undefined)}),
  component: Home,
});

function Home() {
  const {user}=useAuth();
  const staff=!!user&&user.role!=="user";
  return (
    <main className="home-hub">
      <h1>Өөрийн <i>замыг сонго.</i></h1>
      <nav className="home-grid" aria-label="Клубын хэсгүүд" data-admin={staff||undefined}>
        <ServiceCard title="Арга хэмжээ" to="/events" variant="red" graphic={<ServiceGraphic kind="events" />} />
        <ServiceCard title="Календарь" to="/calendar" variant="blue" graphic={<ServiceGraphic kind="calendar" />} />
        <ServiceCard title="Хамт олон" to="/community" variant="paper" graphic={<ServiceGraphic kind="community" />} />
        <ServiceCard title="Дэлгүүр" href={SHOP_URL} variant="gray" graphic={<ServiceGraphic kind="shop" />} />
        <ServiceCard title="Профайл" to="/profile" variant="slate" graphic={<ServiceGraphic kind="profile" />} />
        {staff&&<ServiceCard title="Удирдлага" to="/admin" variant="gray" graphic={<ServiceGraphic kind="admin" />} />}
      </nav>
      <footer className="home-base"><span>© {new Date().getFullYear()} 7K</span><a href="https://www.the7k.club/">the7k.club ↗</a></footer>
    </main>
  );
}
