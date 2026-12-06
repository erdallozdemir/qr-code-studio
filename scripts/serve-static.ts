/**
 * Serves the static export in out/ with the response headers from vercel.json,
 * so browser tests run against the production build and its security policy.
 * Usage: node scripts/serve-static.ts [--port 3000]
 */
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

const root = fileURLToPath(new URL("../out", import.meta.url));
const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8")) as { headers: HeaderRule[] };
const portFlag = process.argv.indexOf("--port");
const port = Number(portFlag === -1 ? process.env.PORT ?? 3000 : process.argv[portFlag + 1]);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8", ".json": "application/json", ".ico": "image/x-icon",
};

async function resolveFile(pathname: string) {
  const path = normalize(join(root, decodeURIComponent(pathname)));
  if (path !== root && !path.startsWith(root + sep)) return;
  for (const candidate of [path, join(path, "index.html")]) {
    if ((await stat(candidate).catch(() => undefined))?.isFile()) return candidate;
  }
}

createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    for (const rule of config.headers) {
      if (new RegExp(`^${rule.source}$`).test(pathname)) for (const { key, value } of rule.headers) response.setHeader(key, value);
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const file = await resolveFile(pathname);
    const body = await readFile(file ?? join(root, "404.html"));
    response.writeHead(file ? 200 : 404, { "Content-Type": types[file ? extname(file) : ".html"] ?? "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, "localhost", () => console.log(`Serving out/ at http://localhost:${port}`));
