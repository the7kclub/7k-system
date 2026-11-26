// A static file server for the preview: plain files, no dependencies.
import {createServer}             from "node:http";
import {readFile, stat}           from "node:fs/promises";
import {extname, join, normalize} from "node:path";

const ROOT = process.cwd();
const TYPE = {
  ".html" : "text/html; charset=utf-8",
  ".css"  : "text/css; charset=utf-8",
  ".js"   : "text/javascript; charset=utf-8",
  ".mjs"  : "text/javascript; charset=utf-8",
  ".json" : "application/json; charset=utf-8",
  ".jpg"  : "image/jpeg",
  ".jpeg" : "image/jpeg",
  ".png"  : "image/png",
  ".webp" : "image/webp",
  ".gif"  : "image/gif",
  ".svg"  : "image/svg+xml",
  ".ico"  : "image/x-icon",
  ".woff2": "font/woff2",
};

// --port N (what the preview passes), else PORT, else 5173.
const flag = process.argv.indexOf("--port");
const port = Number(flag >= 0 ? process.argv[flag + 1] : process.env.PORT)
  || 5173;

/** The file a request means, or null: never outside ROOT. */
async function fileOf(url) {
  let path = decodeURIComponent((url || "/").split("?")[0].split("#")[0]);
  path = normalize(path).replace(/^(\.\.[/\\])+/, "");
  let file = join(ROOT, path);
  if (!file.startsWith(ROOT)) return null;
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    await stat(file);
    return file;
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  let status = 200;
  let type   = "text/plain; charset=utf-8";
  let body   = "";
  try {
    const file = await fileOf(req.url);
    if (file) {
      body = await readFile(file);
      type = TYPE[extname(file).toLowerCase()] ?? "application/octet-stream";
    } else {
      status = 404;
      body   = "not found";
    }
  } catch {
    status = 500;
    body   = "error";
  }
  if (res.headersSent) return;
  res.writeHead(status, {"content-type": type, "cache-control": "no-store"});
  res.end(body);
}).listen(port, "0.0.0.0", () => console.log(`listening on port ${port}`));

process.on("uncaughtException", (e) => console.error(e));
