// render.mjs: turns hall.json into the hall page.
// Layout lives here and in assets/. Words live in hall.json; change words there, not here.
// The page is complete HTML without JavaScript, so any AI that fetches it can read every word.
// renderHall(data) gives a full document for Vercel; renderHall(data, { fragment: true }) gives the
// body-only version a private Claude page wraps in its own document.

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const HOME_LABEL = {
  claude: "หน้าบน Claude เปิดในแท็บใหม่",
  vercel: "แอปบน Vercel เปิดในแท็บใหม่",
  "github-preview": "พรีวิวจาก GitHub เปิดในแท็บใหม่",
  hall: "ห้องในหอนี้",
};

const num = (n) => Number(n.toFixed(2));

// A small moon whose lit part grows from a thin crescent (first station) to full (last station).
// The full moon carries the gold seam: the same bowl, mended.
export function phaseMoon(i, n) {
  const r = 18;
  const c = 22;
  const f = (i + 1) / n;
  const lit =
    f >= 0.999
      ? `<circle class="ph-lit" cx="${c}" cy="${c}" r="${r}"/>`
      : `<path class="ph-lit" d="M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${num(Math.abs(1 - 2 * f) * r)} ${r} 0 0 ${f > 0.5 ? 1 : 0} ${c} ${c - r}Z"/>`;
  const seam = f >= 0.999 ? `<path class="ph-seam" d="M33 9 28 17 31 21 23 28 25 32 16 39"/>` : "";
  return `<svg class="phase" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="ph-dark" cx="${c}" cy="${c}" r="${r}"/>${lit}${seam}</svg>`;
}

const restIcon = `<svg class="phase" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="rest-ring" cx="22" cy="22" r="17"/><circle class="rest-core" cx="22" cy="22" r="9"/></svg>`;

function heroMoon() {
  return `<svg class="moon" viewBox="0 0 240 240" role="img" aria-label="ดวงจันทร์เต็มดวงที่มีรอยร้าวต่อด้วยทอง">
  <defs>
    <radialGradient id="moon-face" cx="38%" cy="34%" r="74%">
      <stop offset="0" stop-color="#f4f6f9"/>
      <stop offset=".55" stop-color="#d8e2ee"/>
      <stop offset="1" stop-color="#93a4bb"/>
    </radialGradient>
    <radialGradient id="moon-halo" r="50%">
      <stop offset=".6" stop-color="#d8e2ee" stop-opacity=".16"/>
      <stop offset="1" stop-color="#d8e2ee" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="120" cy="120" r="120" fill="url(#moon-halo)"/>
  <circle cx="120" cy="120" r="84" fill="url(#moon-face)"/>
  <g fill="#7f90a8" opacity=".32">
    <circle cx="92" cy="98" r="12"/>
    <circle cx="149" cy="141" r="8"/>
    <circle cx="130" cy="84" r="5"/>
    <circle cx="101" cy="152" r="6"/>
    <circle cx="160" cy="104" r="4"/>
  </g>
  <path class="seam-glow" d="M174 57 152 91 161 104 136 126 144 141 113 163 120 173 92 198"/>
  <path class="seam" pathLength="1" d="M174 57 152 91 161 104 136 126 144 141 113 163 120 173 92 198"/>
  <path class="seam" pathLength="1" d="M136 126 116 121 106 131"/>
</svg>`;
}

const waveIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0M3 15c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

const outside = (r) => (r.home === "hall" ? "" : ` target="_blank" rel="noopener noreferrer"`);

function room(r) {
  return `<li class="room room-${esc(r.home)}">
        <a href="${esc(r.url)}"${outside(r)}>
          <span class="room-name">${esc(r.th)}</span>
          <span class="room-en" lang="en">${esc(r.en)}</span>
          <span class="room-what">${esc(r.what)}</span>
          <span class="room-home">${HOME_LABEL[r.home]}</span>
        </a>
      </li>`;
}

function station(s, i, all, rooms) {
  const here = rooms.filter((r) => r.station === s.id);
  const next = all[i + 1];
  const q = s.quiz;
  return `<article class="station" id="${esc(s.id)}" data-name="${esc(s.th)}">
    <header class="st-head">
      ${phaseMoon(i, all.length)}
      <div>
        <p class="st-step">สถานีที่ ${i + 1} จาก ${all.length}</p>
        <h3>${esc(s.th)}</h3>
        <p class="st-en" lang="en">${esc(s.en)}</p>
      </div>
    </header>
    <p class="st-body">${esc(s.body)}</p>
    <p class="st-idea" lang="en">${esc(s.idea)}</p>
    <div class="quiz" data-station="${esc(s.id)}" data-answer="${q.answer}">
      <p class="quiz-q">${esc(q.q)}</p>
      <div class="quiz-opts">
        ${q.options.map((o, j) => `<button type="button" class="opt" data-i="${j}" aria-pressed="false">${esc(o)}</button>`).join("\n        ")}
      </div>
      <p class="quiz-why" hidden><b class="verdict"></b> ${esc(q.why)}</p>
      <noscript><p class="quiz-why">คำตอบ: ${esc(q.options[q.answer])} ${esc(q.why)}</p></noscript>
      <button type="button" class="text-btn quiz-clear" hidden>ล้างคำตอบข้อนี้</button>
    </div>${
      here.length
        ? `
    <div class="here">
      <h4>ห้องที่สถานีนี้</h4>
      <ul class="rooms">
      ${here.map(room).join("\n      ")}
      </ul>
    </div>`
        : ""
    }
    <footer class="st-foot">
      <label class="read"><input type="checkbox" data-read="${esc(s.id)}"> <span>อ่านสถานีนี้แล้ว</span></label>
      ${next ? `<a class="st-next" href="#${esc(next.id)}">สถานีถัดไป: ${esc(next.th)}</a>` : `<a class="st-next" href="#top">กลับขึ้นบนสุด</a>`}
    </footer>
  </article>`;
}

function headBits(data) {
  const { hall } = data;
  return `<meta name="claude:viewport-fit-sides" content="cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0d1424">
<meta name="robots" content="noindex">
<title>${esc(hall.name.th)}</title>
<meta name="description" content="${esc(hall.lede.th)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600&amp;family=Trirong:ital,wght@0,300;0,400;0,500;1,400&amp;display=swap">
<link rel="stylesheet" href="assets/hall.css">`;
}

function bodyBits(data) {
  const { hall, before, path, moon, scene, word, stations, rooms, help, map } = data;
  const raw = hall.repo.replace("https://github.com/", "https://raw.githubusercontent.com/") + "/main/hall.json";
  const startRooms = rooms.filter((r) => r.station === "start");
  const b = help.breath;

  return `<div class="hall" lang="th">
<canvas id="sky" aria-hidden="true"></canvas>
<a class="skip" href="#path">ข้ามไปที่ทางหกสถานี</a>

<header class="hero" id="top">
  <div class="hero-moon">${heroMoon()}
    <button type="button" class="moon-button" id="moon-button" aria-label="${esc(moon.label)}" aria-describedby="whisper"></button>
  </div>
  <p class="whisper" id="whisper" aria-live="polite">${esc(moon.hint)}</p>
  <ul class="whispers" hidden>
    ${moon.whispers.map((w) => `<li>${esc(w)}</li>`).join("\n    ")}
  </ul>
  <h1>${esc(hall.name.th)}</h1>
  <p class="name-en" lang="en">${esc(hall.name.en)}</p>
  <p class="lede">${esc(hall.lede.th)}</p>
  <p class="lede-en" lang="en">${esc(hall.lede.en)}</p>
  <div class="actions">
    <a class="btn btn-main" id="go-on" href="#${esc(stations[0].id)}">เริ่มที่สถานีแรก</a>
    <a class="btn btn-quiet" href="#heavy">${esc(help.th)}</a>
  </div>
  <p class="touch-hint">${esc(scene.touch)}</p>
</header>

<nav class="phases" aria-label="${stations.length} สถานีบนทางกลับบ้าน">
  <ol>
    ${stations
      .map(
        (s, i) =>
          `<li><a href="#${esc(s.id)}" data-to="${esc(s.id)}">${phaseMoon(i, stations.length)}<span class="ph-name" aria-hidden="true">${esc(s.short)}</span><span class="sr-only">สถานีที่ ${i + 1} ${esc(s.th)}</span></a></li>`,
      )
      .join("\n    ")}
    <li class="ph-rest"><a href="#heavy">${restIcon}<span class="ph-name">${esc(help.short)}</span></a></li>
  </ol>
</nav>

<main>
  <section class="before" aria-labelledby="h-before">
    <h2 id="h-before">${esc(before.th)}<span class="h-en" lang="en">${esc(before.en)}</span></h2>
    <p class="section-lede">${esc(before.lede)}</p>
    <ul class="rooms">
      ${startRooms.map(room).join("\n      ")}
    </ul>
  </section>

  <section class="path" id="path" aria-labelledby="h-path">
    <h2 id="h-path">${esc(path.th)}<span class="h-en" lang="en">${esc(path.en)}</span></h2>
    <p class="section-lede">${esc(path.lede)}</p>
    <p class="progress-line" id="progress-line" aria-live="polite"></p>
    ${stations.map((s, i, all) => station(s, i, all, rooms)).join("\n    ")}
    <p class="source">${esc(path.source)}</p>
    <button type="button" class="text-btn" id="reset">ล้างสถานะการอ่านและคำตอบทั้งหมด</button>
  </section>

  <section class="word" id="word" aria-labelledby="h-word">
    <h2 id="h-word">${esc(word.th)}<span class="h-en" lang="en">${esc(word.en)}</span></h2>
    <p class="section-lede">${esc(word.lede)}</p>
    <form id="word-form" data-after="${esc(word.after)}" autocomplete="off">
      <label for="word-input">${esc(word.label)}</label>
      <div class="word-row">
        <input id="word-input" name="word" type="text" maxlength="48" enterkeyhint="send">
        <button type="submit" class="btn btn-main">${esc(word.button)}</button>
      </div>
    </form>
    <p class="word-status" id="word-status" aria-live="polite"></p>
  </section>

  <section class="heavy" id="heavy" aria-labelledby="h-heavy">
    <h2 id="h-heavy">${esc(help.th)}<span class="h-en" lang="en">${esc(help.en)}</span></h2>
    <p class="section-lede">${esc(help.lede)}</p>
    <div class="breath" data-in="${b.in}" data-out="${b.out}" data-rounds="${b.rounds}" data-inhale="${esc(b.inhale)}" data-exhale="${esc(b.exhale)}" data-done="${esc(b.done)}">
      <div class="orb" aria-hidden="true"><span></span></div>
      <p class="breath-say" aria-live="polite">พร้อมเมื่อคุณพร้อม</p>
      <button type="button" class="btn btn-main breath-go">${esc(b.start)}</button>
      <p class="breath-note">${esc(b.note)}</p>
    </div>
    <h3>คนจริงที่ติดต่อได้</h3>
    <ul class="people">
      <li class="doctor"><b>${esc(help.doctor.th)}</b><span>${esc(help.doctor.note)}</span></li>
      ${help.lines
        .map((x) => `<li><a href="tel:${esc(x.tel)}"><b>${esc(x.th)}</b><span>${esc(x.note)}</span></a></li>`)
        .join("\n      ")}
    </ul>
    <p class="help-line">${esc(help.line)}</p>
  </section>

  <section class="map" id="map" aria-labelledby="h-map">
    <h2 id="h-map">${esc(map.th)}<span class="h-en" lang="en">${esc(map.en)}</span></h2>
    <p class="section-lede">${esc(map.lede)}</p>
    <dl class="map-list">
      ${rooms
        .map(
          (r) => `<div>
        <dt><a href="${esc(r.url)}"${outside(r)}>${esc(r.th)}</a></dt>
        <dd lang="en">${esc(r.what_en)}</dd>
        <dd>ต้นฉบับ: ${esc(r.source.where)}</dd>
        <dd>ใครแก้ได้: ${esc(r.source.edit)}</dd>
      </div>`,
        )
        .join("\n      ")}
    </dl>
    <div class="family">
      <p>${esc(map.family)}</p>
      <ul class="family-links">
        <li><a href="${esc(hall.repo)}/blob/main/AGENTS.md">AGENTS.md กติกาสำหรับ AI ที่จะแก้หอ</a></li>
        <li><a href="${esc(hall.repo)}/blob/main/hall.json">hall.json เนื้อหาทั้งหอ</a></li>
        <li><a href="${esc(raw)}">hall.json แบบเปิดอ่านได้โดยไม่ต้องล็อกอิน</a></li>
        <li><a href="${esc(hall.repo)}/blob/main/HANDOFF.md">HANDOFF.md สำหรับ AI ที่เข้า GitHub ไม่ได้</a></li>
      </ul>
    </div>
  </section>
</main>

<footer class="foot">
  <p>${esc(hall.promise.th)}</p>
  <p lang="en">${esc(hall.promise.en)}</p>
  <p>สิทธิ์ตัดสินใจสุดท้ายอยู่ที่ ${esc(hall.keeper)}</p>
</footer>

<div class="stage" id="stage" hidden>
  <p class="stage-say" aria-live="polite"></p>
  <p class="stage-count"></p>
  <button type="button" class="btn btn-quiet stage-stop">${esc(b.stop)}</button>
</div>

<button type="button" class="sound" aria-pressed="false" hidden>${waveIcon}<span>${esc(scene.sound)}</span></button>
</div>
<script src="assets/scene.js"></script>
<script src="assets/hall.js"></script>`;
}

export function renderHall(data, { fragment = false } = {}) {
  if (fragment) return `${headBits(data)}\n${bodyBits(data)}\n`;
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${headBits(data)}
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/json" href="hall.json" title="hall.json">
</head>
<body>
${bodyBits(data)}
</body>
</html>
`;
}
