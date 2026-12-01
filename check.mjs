// check.mjs: the rules hall.json must pass before the hall is built.
// Run `node check.mjs` after editing hall.json. build.mjs runs it too, and stops on any problem,
// so a broken edit never reaches the live hall.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HOMES = ["claude", "vercel", "github-preview", "hall"];
// These lines must always stay on the page. Removing one fails the check.
export const REQUIRED_TEL = ["1323", "1165", "1669"];

const ID = /^[a-z][a-z0-9-]*$/;
const HTML_TAG = /<\/?[a-z][\w-]*[\s>/]/i;

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

export function checkHall(data, root) {
  const errors = [];
  const fail = (path, msg) => errors.push(`${path}: ${msg}`);
  const text = (v, path) => {
    if (typeof v !== "string" || !v.trim()) fail(path, "must be non-empty text");
  };

  if (!isObj(data)) return ["hall.json: the top level must be an object { ... }"];

  // The hall itself
  const h = data.hall;
  if (!isObj(h)) fail("hall", "missing");
  else {
    for (const key of ["name", "lede", "promise"]) {
      text(h[key]?.th, `hall.${key}.th`);
      text(h[key]?.en, `hall.${key}.en`);
    }
    text(h.keeper, "hall.keeper");
    if (typeof h.repo !== "string" || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(h.repo)) {
      fail("hall.repo", "must look like https://github.com/<owner>/<repo>");
    }
  }

  // Section headings
  for (const key of ["before", "path", "word", "help", "map"]) {
    text(data[key]?.th, `${key}.th`);
    text(data[key]?.en, `${key}.en`);
    text(data[key]?.lede, `${key}.lede`);
  }
  text(data.path?.source, "path.source");
  text(data.map?.family, "map.family");
  for (const key of ["label", "button", "after"]) text(data.word?.[key], `word.${key}`);
  for (const key of ["touch", "sound"]) text(data.scene?.[key], `scene.${key}`);

  // The moon's lines: short, kind, and the person's own
  text(data.moon?.label, "moon.label");
  text(data.moon?.hint, "moon.hint");
  if (!Array.isArray(data.moon?.whispers) || data.moon.whispers.length < 1) {
    fail("moon.whispers", "need at least one line");
  } else {
    data.moon.whispers.forEach((w, i) => {
      text(w, `moon.whispers[${i}]`);
      if (typeof w === "string" && w.length > 90) fail(`moon.whispers[${i}]`, "keep each line under 90 characters");
    });
  }

  // Stations: the six-station path, in order
  const stationIds = new Set();
  if (!Array.isArray(data.stations) || data.stations.length < 1) {
    fail("stations", "need at least one station");
  } else {
    data.stations.forEach((s, i) => {
      const p = `stations[${i}]`;
      if (!isObj(s)) return fail(p, "must be an object { ... }");
      if (typeof s.id !== "string" || !ID.test(s.id)) {
        fail(`${p}.id`, "use lowercase letters, digits and dashes, starting with a letter");
      } else if (s.id === "start" || stationIds.has(s.id)) {
        fail(`${p}.id`, `"${s.id}" is reserved or used twice`);
      } else {
        stationIds.add(s.id);
      }
      for (const f of ["th", "short", "en", "idea", "body"]) text(s[f], `${p}.${f}`);
      const q = s.quiz;
      if (!isObj(q)) return fail(`${p}.quiz`, "missing");
      text(q.q, `${p}.quiz.q`);
      text(q.why, `${p}.quiz.why`);
      if (!Array.isArray(q.options) || q.options.length < 2) {
        fail(`${p}.quiz.options`, "need at least two options");
      } else {
        q.options.forEach((o, j) => text(o, `${p}.quiz.options[${j}]`));
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
          fail(`${p}.quiz.answer`, "must be the position of the right option, counting from 0");
        }
      }
    });
  }

  // Rooms: every page that belongs to the hall
  const roomIds = new Set();
  if (!Array.isArray(data.rooms)) {
    fail("rooms", "must be a list [ ... ]");
  } else {
    data.rooms.forEach((r, i) => {
      const p = `rooms[${i}]`;
      if (!isObj(r)) return fail(p, "must be an object { ... }");
      if (typeof r.id !== "string" || !ID.test(r.id)) {
        fail(`${p}.id`, "use lowercase letters, digits and dashes, starting with a letter");
      } else if (roomIds.has(r.id)) {
        fail(`${p}.id`, `"${r.id}" is used twice`);
      } else {
        roomIds.add(r.id);
      }
      if (r.station !== "start" && !stationIds.has(r.station)) {
        fail(`${p}.station`, `must be "start" or one of: ${[...stationIds].join(", ")}`);
      }
      if (!HOMES.includes(r.home)) fail(`${p}.home`, `must be one of: ${HOMES.join(", ")}`);
      for (const f of ["th", "en", "what", "what_en"]) text(r[f], `${p}.${f}`);
      if (r.home === "hall") {
        if (typeof r.url !== "string" || !/^rooms\/[\w./-]+$/.test(r.url) || r.url.includes("..")) {
          fail(`${p}.url`, "a room inside this hall lives under rooms/, for example rooms/language/index.html");
        } else if (!existsSync(join(root, r.url))) {
          fail(`${p}.url`, `${r.url} does not exist in this repo`);
        }
      } else if (typeof r.url !== "string" || !/^https:\/\/[^\s"'<>]+$/.test(r.url)) {
        fail(`${p}.url`, "must be a full link that starts with https://");
      }
      if (!isObj(r.source)) {
        fail(`${p}.source`, "missing: say where the room's source lives and who can edit it");
      } else {
        text(r.source.where, `${p}.source.where`);
        text(r.source.edit, `${p}.source.edit`);
      }
    });
  }

  // Help: the breath and the real people. This block must stay.
  const help = data.help;
  if (isObj(help)) {
    const b = help.breath;
    if (!isObj(b)) {
      fail("help.breath", "missing");
    } else {
      for (const [key, max] of [["in", 10], ["out", 12], ["rounds", 20]]) {
        if (!Number.isInteger(b[key]) || b[key] < 1 || b[key] > max) {
          fail(`help.breath.${key}`, `must be a whole number from 1 to ${max}`);
        }
      }
      for (const key of ["note", "start", "inhale", "exhale", "done", "stop"]) text(b[key], `help.breath.${key}`);
    }
    text(help.short, "help.short");
    if (!isObj(help.doctor)) {
      fail("help.doctor", "must stay: the person's own doctor comes first");
    } else {
      text(help.doctor.th, "help.doctor.th");
      text(help.doctor.note, "help.doctor.note");
    }
    if (!Array.isArray(help.lines)) {
      fail("help.lines", "must stay");
    } else {
      help.lines.forEach((x, i) => {
        text(x?.th, `help.lines[${i}].th`);
        text(x?.note, `help.lines[${i}].note`);
        if (typeof x?.tel !== "string" || !/^\d{3,12}$/.test(x.tel)) {
          fail(`help.lines[${i}].tel`, "digits only");
        }
      });
      const tels = help.lines.map((x) => x?.tel);
      for (const t of REQUIRED_TEL) {
        if (!tels.includes(t)) fail("help.lines", `must keep the line ${t}`);
      }
    }
    text(help.line, "help.line");
  }

  // Words only: the page escapes everything, but hall.json should hold plain text, not HTML.
  const walk = (v, path) => {
    if (typeof v === "string") {
      if (HTML_TAG.test(v)) fail(path, "plain text only, no HTML tags");
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}[${i}]`));
    } else if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
    }
  };
  walk(data, "");

  return errors;
}

export function readHall(root) {
  return JSON.parse(readFileSync(join(root, "hall.json"), "utf8"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = dirname(fileURLToPath(import.meta.url));
  let data;
  try {
    data = readHall(root);
  } catch (err) {
    console.error(`hall.json is not valid JSON: ${err.message}`);
    process.exit(1);
  }
  const errors = checkHall(data, root);
  if (errors.length) {
    console.error(`hall.json has ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`hall.json is fine: ${data.stations.length} stations, ${data.rooms.length} rooms.`);
}
