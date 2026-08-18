import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const base = "/ai-rnd-portfolio";

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? htmlFiles(target) : target.endsWith(".html") ? [target] : [];
  }));
  return nested.flat();
}

const missing = [];
for (const file of await htmlFiles(dist)) {
  const html = await readFile(file, "utf8");
  for (const match of html.matchAll(/href=["']([^"']+)["']/g)) {
    const href = match[1];
    if (/^(?:https?:|mailto:|tel:|#)/.test(href)) continue;

    const withoutFragment = href.split("#", 1)[0].split("?", 1)[0];
    if (!withoutFragment) continue;
    let relative;
    if (withoutFragment.startsWith(base)) relative = withoutFragment.slice(base.length);
    else if (withoutFragment.startsWith("/")) relative = withoutFragment;
    else relative = path.posix.join("/", path.posix.dirname(path.relative(dist, file).replaceAll("\\", "/")), withoutFragment);

    const clean = decodeURIComponent(relative).replace(/^\/+/, "");
    const target = path.extname(clean)
      ? path.join(dist, clean)
      : path.join(dist, clean, "index.html");
    try {
      await access(target);
    } catch {
      missing.push(`${path.relative(root, file)} -> ${href}`);
    }
  }
}

if (missing.length) {
  console.error(`깨진 내부 링크 ${missing.length}개:\n${missing.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("내부 링크 검사 통과: 깨진 링크 없음");
}
