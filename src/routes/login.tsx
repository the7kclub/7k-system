import {z}               from "zod";
import {createFileRoute} from "@tanstack/react-router";
import LoginPage         from "../pages/LoginPage";

export const Route = createFileRoute("/login")({
  validateSearch : z.object({next: z.string().max(2048).optional().catch(undefined), mode: z.enum(["register"]).optional().catch(undefined)}),
  component      : LoginPage,
});
