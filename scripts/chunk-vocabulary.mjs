import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, "public", "data", "redbook_2027.json");
const output = join(root, "public", "data", "redbook_chunks");
const chunkCount = 32;
const words = JSON.parse(await readFile(source, "utf8"));
const tuples = words.map((word) => [
  word.英文 || "",
  word.中文释义 || "",
  word.词性 || "",
  word.音标 || "",
  word.例句 || "",
]);
const chunkSize = Math.ceil(tuples.length / chunkCount);
const files = [];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (let start = 0, part = 1; start < tuples.length; start += chunkSize, part += 1) {
  const file = `words-${String(part).padStart(2, "0")}.json`;
  files.push(file);
  await writeFile(join(output, file), JSON.stringify(tuples.slice(start, start + chunkSize)));
}

await writeFile(join(output, "index.json"), JSON.stringify({ total: tuples.length, files }));
