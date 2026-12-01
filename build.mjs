// build.mjs: check hall.json, render the hall, write dist/.
// Vercel and GitHub Actions both run `node build.mjs`. If any check fails, nothing is built,
// so a broken edit never reaches the live hall. No dependencies: plain Node 18 or newer.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REQUIRED_TEL, checkHall, readHall } from "./check.mjs";
import { renderHall } from "./render.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "dist");

const stop = (title, problems) => {
  console.error(`Build stopped. ${title}`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
};

let data;
try {
  data = readHall(root);
} catch (err) {
  stop("hall.json is not valid JSON:", [err.message]);
}

const errors = checkHall(data, root);
if (errors.length) stop(`hall.json has ${errors.length} problem(s):`, errors);

const html = renderHall(data);

// The rendered page must still carry what matters, whatever changed in render.mjs.
const missing = [];
for (const t of REQUIRED_TEL) if (!html.includes(`href="tel:${t}"`)) missing.push(`the line ${t}`);
for (const s of data.stations) if (!html.includes(`id="${s.id}"`)) missing.push(`station ${s.id}`);
for (const r of data.rooms) if (!html.includes(`href="${r.url.replace(/&/g, "&amp;")}"`)) missing.push(`room ${r.id}`);
for (const junk of ["undefined", "[object Object]", "NaN"]) if (html.includes(junk)) missing.push(`"${junk}" leaked into the page`);
if (missing.length) stop("The rendered page lost something:", missing);

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
writeFileSync(join(out, "index.html"), html);
for (const dir of ["assets", "rooms"]) cpSync(join(root, dir), join(out, dir), { recursive: true });
for (const file of ["hall.json", "favicon.svg", "robots.txt"]) cpSync(join(root, file), join(out, file));

console.log(`Built dist/: ${data.stations.length} stations, ${data.rooms.length} rooms. Open dist/index.html to see it.`);

// `node build.mjs --artifact` also writes dist-artifact/: the same hall, body only,
// for a private Claude page (Claude wraps it in its own document).
if (process.argv.includes("--artifact")) {
  const art = join(root, "dist-artifact");
  rmSync(art, { recursive: true, force: true });
  mkdirSync(art);
  writeFileSync(join(art, "index.html"), renderHall(data, { fragment: true }));
  for (const dir of ["assets", "rooms"]) cpSync(join(root, dir), join(art, dir), { recursive: true });
  console.log("Built dist-artifact/ for a private Claude page.");
}
