import path                    from "node:path";
import {pathToFileURL}         from "node:url";
import {readFile, rm, stat}    from "node:fs/promises";
import {createAdaptorServer}   from "@hono/node-server";
import {migrate}               from "./migrate";

// Production: ONE node process. The built client is plain files and is
// served as such; everything else (the page shell, server functions) goes
// to TanStack Start. Behind nginx it listens on UNIX_SOCKET, else on PORT.
await migrate();
const stopReminders=(await import("../src/server/event-notifications")).startEventReminders((await import("../src/server/db")).db());
const entry = await import(
  pathToFileURL(path.resolve("dist/server/server.js")).href);
const root  = path.resolve("dist/client");
const TYPES: Record<string, string> = {
  ".js"    : "text/javascript; charset=utf-8",
  ".css"   : "text/css; charset=utf-8",
  ".svg"   : "image/svg+xml",
  ".png"   : "image/png",
  ".jpg"   : "image/jpeg",
  ".webp"  : "image/webp",
  ".ico"   : "image/x-icon",
  ".json"  : "application/json",
  ".woff2" : "font/woff2",
};

async function asset(request: Request): Promise<Response | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return new Response("Bad request", {status: 400});
  }
  const file = path.resolve(root, "." + pathname);
  if (!file.startsWith(root + path.sep)) return null;
  try {
    if (!(await stat(file)).isFile()) return null;
  } catch {
    return null;
  }
  const body = request.method === "HEAD" ? null : await readFile(file);
  return new Response(body, {headers: {
    "Content-Type"  : TYPES[path.extname(file)] ?? "application/octet-stream",
    // Hashed build output never changes under its name.
    "Cache-Control" : pathname.startsWith("/assets/")
      ? "public, max-age=31536000, immutable" : "no-cache",
  }});
}

const server = createAdaptorServer({
  fetch: async (request: Request) =>
    (await asset(request)) ?? entry.default.fetch(request),
});
server.on("error", (e) => {
  console.error(e);
  process.exitCode = 1;
});

const socket = process.env.UNIX_SOCKET;
const port   = Number(process.env.PORT || 4000);
if (socket) {
  // A socket left by the previous process refuses the bind.
  await rm(socket, {force: true});
  server.listen(socket, () => console.log(`listening on ${socket}`));
} else {
  server.listen(port, "0.0.0.0",
    () => console.log(`listening on port ${port}`));
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    stopReminders();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  });
}
