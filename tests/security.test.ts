import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { headerPolicy, injectPolicy, inlineHashes, pagePolicy } from "../scripts/csp.ts";
import { siteUrl } from "../src/lib/site.ts";

type Vercel = { framework: null; outputDirectory: string; headers: { source: string; headers: { key: string; value: string }[] }[] };
const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8")) as Vercel;
const headers = new Map(vercel.headers.find(({ source }) => source === "/(.*)")!.headers.map(({ key, value }) => [key, value]));
const hash = (value: string) => `'sha256-${createHash("sha256").update(value).digest("base64")}'`;
const unsafeSources = /'unsafe-inline'|'unsafe-eval'|'wasm-unsafe-eval'|(?:^|\s)(?:\*|https?:|https?:\/\/\*)(?:\s|;|$)/;

test("serves the static export with every security header", () => {
  assert.equal(vercel.outputDirectory, "out");
  assert.equal(headers.get("Content-Security-Policy"), headerPolicy);
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("X-Frame-Options"), "DENY");
  assert.equal(headers.get("Referrer-Policy"), "no-referrer");
  assert.equal(headers.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(headers.get("Cross-Origin-Resource-Policy"), "same-origin");
  assert.match(headers.get("Strict-Transport-Security")!, /^max-age=(\d+); includeSubDomains$/);
  assert.ok(Number(/max-age=(\d+)/.exec(headers.get("Strict-Transport-Security")!)![1]) >= 31536000);
  for (const feature of ["camera", "microphone", "geolocation", "payment"]) {
    assert.match(headers.get("Permissions-Policy")!, new RegExp(`(^|, )${feature}=\\(\\)`));
  }
  assert.doesNotMatch(headers.get("Permissions-Policy")!, /clipboard-write/);
});

test("keeps the header policy free of inline, eval and wildcard sources", () => {
  assert.doesNotMatch(headerPolicy, unsafeSources);
  for (const directive of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(headerPolicy.split("; ").includes(directive), directive);
  }
  assert.doesNotMatch(headerPolicy, /(?:^|; )(?:default|script|style)-src/);
});

const page = `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><link rel="stylesheet" href="/a.css"/>
<script src="/a.js" async=""></script><script>alert("theme")</script><script id="_R_">self.x=1</script></head>
<body><input style="--range-progress:0.25"/><div data-style="x"></div><span style="a:&quot;b&quot;"></span>
<script>self.__next_f.push([1,"<input style=\\"--fake:1\\">"])</script></body></html>`;

test("hashes inline scripts and style attributes but never external or quoted-in-script markup", () => {
  assert.deepEqual(inlineHashes(page), {
    scripts: [hash('alert("theme")'), hash("self.x=1"), hash('self.__next_f.push([1,"<input style=\\"--fake:1\\">"])')],
    styles: [hash("--range-progress:0.25"), hash('a:"b"')],
  });
  assert.throws(() => inlineHashes("<div style='a:b'></div>"));
});

test("injects a strict per-page policy before any script or stylesheet", () => {
  const html = injectPolicy(page);
  const policy = pagePolicy(page);
  assert.ok(html.startsWith(`<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><meta http-equiv="Content-Security-Policy" content="${policy}"/><link`));
  assert.doesNotMatch(policy, unsafeSources);
  assert.match(policy, /^default-src 'self'; script-src 'self' 'sha256-[^;]+; style-src 'self' 'unsafe-hashes' 'sha256-/);
  assert.doesNotMatch(policy, /frame-ancestors/);
  assert.equal(pagePolicy("<head></head>").split("; ")[2], "style-src 'self'");
  assert.throws(() => injectPolicy(html), /already/);
  assert.throws(() => injectPolicy("<script>x</script><head></head>"), /follow/);
  assert.throws(() => injectPolicy("<html></html>"), /head/);
});

test("ships a 1200x630 social image whose QR code opens the production site", async () => {
  const { data, width, height } = PNG.sync.read(await readFile(new URL("../public/og-image.png", import.meta.url)));
  assert.deepEqual([width, height], [1200, 630]);
  assert.equal(jsQR(new Uint8ClampedArray(data), width, height)?.data, siteUrl);
  assert.match(siteUrl, /^https:\/\/[^/]+$/);
});
