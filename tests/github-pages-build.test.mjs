import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const npm = process.platform === "win32" ? process.env.ComSpec || "cmd.exe" : "npm";
const npmArgs = process.platform === "win32"
  ? ["/d", "/s", "/c", "npm run build:pages"]
  : ["run", "build:pages"];

test("GitHub Pages build uses the repository base path", async () => {
  await execFileAsync(npm, npmArgs, {
    cwd: root,
    env: { ...process.env, GITHUB_ACTIONS: "true" },
  });

  const html = await readFile(join(root, "pages-dist", "index.html"), "utf8");
  assert.match(html, /\/ziyu-vocabulary\/assets\//);
  await access(join(root, "pages-dist", "data", "redbook_2027.json"));
});

test("Pages workflow deploys pages-dist from main", async () => {
  const workflow = await readFile(
    join(root, ".github", "workflows", "deploy-pages.yml"),
    "utf8",
  );

  assert.match(workflow, /branches:\s*\[main\]/);
  assert.match(workflow, /npm run build:pages/);
  assert.match(workflow, /path:\s*pages-dist/);
  assert.match(workflow, /NEXT_PUBLIC_SUPABASE_URL:\s*https:\/\/usakhsbjmmqahzxywbkk\.supabase\.co/);
  assert.match(workflow, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:\s*sb_publishable_/);
});
