import react          from "@vitejs/plugin-react";
import {defineConfig} from "vite";
import {tanstackStart} from "@tanstack/react-start/plugin/vite";

// Node-only packages: never scanned or prebundled for the browser. knex's
// optional dialects otherwise make the dev server hunt for mysql and sqlite.
const SERVER_ONLY = ["knex", "pg"];

export default defineConfig({
  optimizeDeps : {exclude: SERVER_ONLY},
  ssr          : {external: SERVER_ONLY},
  plugins      : [tanstackStart(), react()],
  server       : {
    host         : "0.0.0.0",
    allowedHosts : true,
    // .git and the pnpm store are not source: watching them runs the box
    // out of inotify watches, and a commit red-screens the app.
    watch        : {
      ignored: ["**/.git/**", "**/.pnpm-store/**", "**/dist/**"],
    },
  },
});
