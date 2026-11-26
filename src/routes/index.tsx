import {createFileRoute} from "@tanstack/react-router";
import {useAuth}         from "../lib/auth";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const {user} = useAuth();
  return (
    <main>
      <h1>Сайн байна уу{user?.name ? `, ${user.name}` : ""}</h1>
    </main>
  );
}
