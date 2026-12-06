import { createHash } from "node:crypto";

/**
 * Content Security Policy for the static export.
 *
 * Directives that do not depend on the build output are sent as an HTTP header
 * (see vercel.json; tests keep both in sync). `script-src` and `style-src` need
 * SHA-256 hashes of the inline code Next.js emits, so they are written into a
 * per-page <meta> policy after `next build`. Browsers enforce both policies.
 */
export const headerDirectives = [
  "base-uri 'none'",
  "object-src 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  // Preview and export use blob: URLs; logos are embedded as data: PNGs.
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "manifest-src 'self'",
];

export const headerPolicy = headerDirectives.join("; ");

const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const styleAttributePattern = /<[a-z][^>]*?\sstyle="([^"]*)"/gi;
const entities: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&lt;": "<", "&gt;": ">" };

function sha256(value: string) {
  return `'sha256-${createHash("sha256").update(value, "utf8").digest("base64")}'`;
}

export function inlineHashes(html: string) {
  const scripts = new Set<string>();
  for (const [, attributes, body] of html.matchAll(scriptPattern)) {
    if (!/\ssrc\s*=/i.test(attributes) && body) scripts.add(sha256(body));
  }
  // React renders a few CSS custom properties (range progress) as style attributes.
  const markup = html.replace(scriptPattern, "");
  if (/\sstyle='/i.test(markup)) throw new Error("Single-quoted style attributes are not supported.");
  const styles = new Set<string>();
  for (const [, value] of markup.matchAll(styleAttributePattern)) {
    styles.add(sha256(value.replace(/&(?:amp|quot|#x27|#39|lt|gt);/g, (entity) => entities[entity])));
  }
  return { scripts: [...scripts], styles: [...styles] };
}

export function pagePolicy(html: string) {
  const { scripts, styles } = inlineHashes(html);
  return [
    "default-src 'self'",
    ["script-src 'self'", ...scripts].join(" "),
    // 'unsafe-hashes' only admits the exact style attribute values hashed here.
    ["style-src 'self'", ...(styles.length ? ["'unsafe-hashes'", ...styles] : [])].join(" "),
    // frame-ancestors is ignored in <meta> policies; the header enforces it.
    ...headerDirectives.filter((directive) => !directive.startsWith("frame-ancestors")),
  ].join("; ");
}

export function injectPolicy(html: string) {
  if (/http-equiv="Content-Security-Policy"/i.test(html)) throw new Error("This page already has a CSP meta tag.");
  const anchor = /<meta charSet="utf-8"\/>/i.exec(html) ?? /<head[^>]*>/i.exec(html);
  if (!anchor) throw new Error("This page has no <head> element.");
  const at = anchor.index + anchor[0].length;
  const firstResource = html.search(/<(?:script|link|style)\b/i);
  if (firstResource !== -1 && firstResource < at) throw new Error("The CSP meta tag would follow a script or stylesheet.");
  const meta = `<meta http-equiv="Content-Security-Policy" content="${pagePolicy(html)}"/>`;
  return html.slice(0, at) + meta + html.slice(at);
}
