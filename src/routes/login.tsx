import {z}               from "zod";
import {createFileRoute} from "@tanstack/react-router";
import LoginPage         from "../pages/LoginPage";

export const Route = createFileRoute("/login")({
  validateSearch : z.object({next: z.string().optional()}),
  component      : LoginPage,
});
