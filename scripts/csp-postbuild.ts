import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { injectPolicy } from "./csp.ts";

const outDir = fileURLToPath(new URL("../out", import.meta.url));

async function* htmlFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith(".html")) yield path;
  }
}

let pages = 0;
for await (const file of htmlFiles(outDir)) {
  await writeFile(file, injectPolicy(await readFile(file, "utf8")), "utf8");
  pages += 1;
}
if (!pages) throw new Error("No exported HTML pages found in out/.");
console.log(`Added a hash-based Content Security Policy to ${pages} page(s).`);
