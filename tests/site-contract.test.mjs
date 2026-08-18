import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("the homepage communicates the R&D and AI workflow thesis", async () => {
  const source = await read("src/pages/index.astro");
  assert.match(source, /도메인 전문성/);
  assert.match(source, /문제 정의/);
  assert.match(source, /AI/);
  assert.match(source, /검증/);
});

test("case studies use the shared decision-oriented schema", async () => {
  const config = await read("src/content.config.ts");
  for (const field of ["context", "domainKnowledge", "bottleneck", "initialHypothesis", "planDiscovery", "superpowersChange", "humanJudgment", "outcome", "limitation", "learning"]) {
    assert.match(config, new RegExp(`${field}:`));
  }
  const files = await readdir(new URL("src/content/cases/", root));
  assert.deepEqual(files.sort(), ["experiment-lab.md", "paper-trading.md"]);
});

test("navigation exposes projects, experience, reflection and capability map", async () => {
  const layout = await read("src/layouts/BaseLayout.astro");
  for (const destination of ["/projects", "/experience", "/reflection", "/capabilities"]) {
    assert.ok(layout.includes(`href={\`${"${base}"}${destination.slice(1)}\`}`), `missing navigation destination ${destination}`);
  }
});

test("the public repository has deployment and sensitive-data audit automation", async () => {
  const workflow = await read(".github/workflows/deploy.yml");
  assert.match(workflow, /actions\/deploy-pages/);
  assert.match(workflow, /pnpm run audit:public/);
  const audit = await read("scripts/audit-public.mjs");
  assert.ok(audit.includes("LITERATURE_" + "CONTACT_EMAIL"));
  assert.ok(audit.includes("delivery_" + "token"));
  assert.match(audit, /Users/);
  assert.match(audit, /Jimin/);
});

test("pages declare responsive viewport and a skip link", async () => {
  const layout = await read("src/layouts/BaseLayout.astro");
  assert.match(layout, /name="viewport"/);
  assert.match(layout, /class="skip-link"/);
  assert.match(layout, /id="main-content"/);
});

test("dependencies use patched Astro and Sharp releases and CI calls the public audit script", async () => {
  const packageJson = JSON.parse(await read("package.json"));
  assert.match(packageJson.dependencies.astro, /\^(?:7|[89])\./);
  assert.match(packageJson.dependencies.sharp, /\^(?:0\.3[5-9]|[1-9])\./);
  assert.equal(packageJson.scripts["audit:public"], "node scripts/audit-public.mjs");
  const workflow = await read(".github/workflows/deploy.yml");
  assert.match(workflow, /pnpm run audit:public/);
  assert.match(workflow, /version: 11/);
});

test("the public audit runs from a Windows path containing spaces", () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("scripts/audit-public.mjs", root))], {
    cwd: fileURLToPath(root),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /공개 안전성 검사 통과/);
});

test("the production build has an automated internal-link check", async () => {
  const packageJson = JSON.parse(await read("package.json"));
  assert.equal(packageJson.scripts["check:links"], "node scripts/check-links.mjs");
  const checker = await read("scripts/check-links.mjs");
  assert.match(checker, /dist/);
  assert.match(checker, /href/);
  const workflow = await read(".github/workflows/deploy.yml");
  assert.match(workflow, /pnpm run check:links/);
});

test("visible editorial labels are Korean and small accent text uses accessible contrast", async () => {
  const visibleSources = [
    "src/pages/index.astro", "src/pages/projects/index.astro", "src/pages/experience.astro",
    "src/pages/reflection.astro", "src/pages/capabilities.astro",
    "src/components/ExperimentArchitecture.astro", "src/components/CaseComparison.astro",
    "src/content/cases/experiment-lab.md", "src/content/cases/paper-trading.md",
  ];
  const text = (await Promise.all(visibleSources.map(read))).join("\n");
  for (const label of ["R&D DOMAIN EXPERTISE", "THE CORE CAPABILITY", "CASE STUDIES", "EXPERIENCE", "REFLECTION", "CAPABILITY MAP", "INPUT", "INDEX", "AGENTS", "MEMORY", "LITERATURE", "REPORT", "Context", "Framing", "Orchestration", "Governance", "Verification", "Experiment Lab", "Data Analysis"]) {
    assert.ok(!text.includes(label), `English-only visible label remains: ${label}`);
  }
  const css = await read("src/styles/global.css");
  assert.ok(!css.includes("--accent:#d65332"), "low-contrast accent color remains");
});

test("the public audit covers commit identity, broad raw-data formats, env files and token signatures", async () => {
  const audit = await read("scripts/audit-public.mjs");
  for (const marker of ["git", ".xlsx", ".parquet", ".pem", ".env", "users.noreply.github.com", "github_pat_", "sk-"]) {
    assert.ok(audit.includes(marker), `audit coverage missing ${marker}`);
  }
  assert.ok(audit.includes("[A-Za-z0-9_./+=-]{8,}"), "unquoted generic secrets are not covered");
});
