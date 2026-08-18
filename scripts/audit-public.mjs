import { readdir, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ignored = new Set([".git", ".astro", "dist", "node_modules"]);
const allowedText = new Set([".astro", ".css", ".html", ".js", ".json", ".md", ".mjs", ".ts", ".yml", ".yaml"]);
const forbiddenFiles = new Set([".sqlite", ".sqlite3", ".db", ".csv", ".tsv", ".xlsx", ".xls", ".parquet", ".pem", ".p12", ".pfx", ".zip", ".7z", ".tar", ".gz"]);
const findings = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = resolve(directory, entry.name);
    const rel = relative(root, path).replaceAll("\\", "/");
    if (entry.isDirectory()) await walk(path);
    else {
      if (forbiddenFiles.has(extname(entry.name).toLowerCase()) || entry.name === ".env" || entry.name.startsWith(".env.")) findings.push(`${rel}: 공개 금지 파일 형식`);
      if (allowedText.has(extname(entry.name).toLowerCase()) && rel !== "scripts/audit-public.mjs") await inspect(path, rel);
    }
  }
}

async function inspect(path, rel) {
  const text = await readFile(path, "utf8");
  const rules = [
    [/LITERATURE_CONTACT_EMAIL/gi, "연락 이메일 환경변수"],
    [/delivery_token/gi, "전달 토큰"],
    [/[A-Z]:[\\/]Users[\\/]Jimin/gi, "사용자 로컬 경로"],
    [/(?:api[_-]?key|secret|token)\s*[:=]\s*(?:["'][^"']{8,}["']|[A-Za-z0-9_./+=-]{8,})/gi, "비밀값 후보"],
    [/(?:github_pat_[A-Za-z0-9_]{20,}|gh[oprsu]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]+PRIVATE KEY-----)/g, "토큰·개인키 서명"],
    [/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "이메일 주소"],
  ];
  for (const [pattern, label] of rules) {
    for (const match of text.matchAll(pattern)) {
      if (label === "이메일 주소" && (match[0].endsWith("@example.com") || match[0].endsWith("@users.noreply.github.com"))) continue;
      findings.push(`${rel}: ${label}`);
    }
  }
}

try {
  const emails = execFileSync("git", ["log", "--format=%ae%n%ce"], { cwd: root, encoding: "utf8" })
    .split(/\r?\n/).filter(Boolean);
  for (const email of new Set(emails)) {
    if (!email.endsWith("@users.noreply.github.com")) findings.push(`git: 공개 커밋 이메일 (${email})`);
  }
} catch {
  findings.push("git: 커밋 메타데이터를 검사할 수 없음");
}

await walk(root);
if (findings.length) {
  console.error(["공개 안전성 검사 실패:", ...findings.map((item) => `- ${item}`)].join("\n"));
  process.exit(1);
}
console.log("공개 안전성 검사 통과: 민감 경로, 비밀값, 원본 데이터 파일 없음");
