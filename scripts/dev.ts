import {createServer} from "vite";
import {migrate}      from "./migrate";

// The dev server — hot reload, server functions and all, in ONE process.
// Port: --port N, else PORT, else 5173.
const flag = process.argv.indexOf("--port");
const port = Number(flag >= 0 ? process.argv[flag + 1] : process.env.PORT)
  || 5173;

await migrate();
const stopReminders=(await import("../src/server/event-notifications")).startEventReminders((await import("../src/server/db")).db());
const server = await createServer({
  server: {host: "0.0.0.0", port, strictPort: true},
});
await server.listen();
server.printUrls();
console.log(`listening on port ${port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    stopReminders();
    await server.close();
    process.exit(0);
  });
}
