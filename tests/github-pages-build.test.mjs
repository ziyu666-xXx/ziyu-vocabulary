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
  await access(join(root, "pages-dist", "data", "redbook_chunks", "index.json"));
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

test("chunked vocabulary preserves all 6259 source words", async () => {
  const dataDir = join(root, "public", "data", "redbook_chunks");
  let index;

  try {
    index = JSON.parse(await readFile(join(dataDir, "index.json"), "utf8"));
  } catch {
    assert.fail("chunk index is missing");
  }

  const chunks = await Promise.all(
    index.files.map(async (file) => JSON.parse(await readFile(join(dataDir, file), "utf8"))),
  );
  const words = chunks.flat();

  assert.equal(index.total, 6259);
  assert.equal(words.length, 6259);
  assert.deepEqual(words[0].slice(0, 2), ["panorama", "n. 全景，全景图；全貌，概述"]);
  assert.deepEqual(words.at(-1).slice(0, 2), ["nasal", "adj. 鼻⼦的；带鼻⾳的；鼻腔发出的 n. 鼻⾳"]);
});
