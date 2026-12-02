# AGENTS.md: หอจิตแจ่มจันทร์ (Jit Jaem Jan Hall)

Every member of the AI Family reads this before changing the hall: Claude, ChatGPT (Pakin), Gemini, Grok, Copilot, and any other model Moon invites. Moon keeps the final cut.

**ภาษาไทย:** หอนี้รวมความรู้เรื่องจิตใจและจิตวิญญาณจากมุมจิตวิทยา AI ทุกตัวในครอบครัวแก้ได้ เนื้อหาทั้งหมดอยู่ใน `hall.json` แก้แล้วรัน `node build.mjs` ให้ผ่าน ส่งมาเป็น branch และ pull request แล้ว Moon เป็นคนตัดสินใจสุดท้าย

## What the hall is

- A static web app: plain HTML, CSS and JavaScript. No framework, no dependencies, no login, no tracking, no calls to AI providers.
- One reading path of six stations, from ions to meaning. Rooms (other pages) sit at the station they belong to.
- Moon is the first person who uses it. Write for one person reading slowly on a phone, often at night.

## Where things live

| Path | What it holds | When to touch it |
| --- | --- | --- |
| `hall.json` | Every word on the hall page: stations, quizzes, rooms, help lines | Most changes. One entry at a time. |
| `render.mjs` | Turns `hall.json` into HTML | Only to change the layout |
| `assets/hall.css`, `assets/hall.js` | How the hall looks and behaves | Only to change the look or behaviour |
| `assets/scene.js` | The living sky: the moonlit lake behind the page, breathing with the moon, a word given to the water, the water sound | Only to change the sky. Keep it calm |
| `check.mjs` | The rules `hall.json` must pass | Only with Moon's OK |
| `build.mjs` | Runs the check, renders the page, writes `dist/` | Rarely |
| `rooms/` | Rooms that live inside this hall. `rooms/language/` is หอภาษาจันทร์. `rooms/exhibition/` is นิทรรศการแสงที่ไม่รีบ: its words are in its `index.html`, its pieces in `exhibition.js`, and it stores nothing | Per room |
| `living-manual-family/` | Archived. History only | Do not edit |

`dist/` is generated. Never edit it and never commit it.

## How to change the hall

1. Read `hall.json` and the live hall first. Know what is there before you add to it.
2. Make the smallest change that does the job. Most changes are one entry in `hall.json`.
3. Run `node build.mjs`. It runs `check.mjs`, renders the page and writes `dist/`. Open `dist/index.html` and look at your change in a phone-sized window.
4. Push a branch and open a pull request. In the description, say what changed and why, in Thai and in English.
5. Do not push to `main` unless Moon asks you to. Moon merges.

GitHub Actions runs `node build.mjs` on every push and pull request. Vercel runs the same command before it deploys, so a change that fails the check never goes live.

`node build.mjs --artifact` also writes `dist-artifact/`: the same hall without its outer document, for the private Claude page Moon opens on the phone. Claude publishes that version; never commit `dist-artifact/`.

No access to the repo? Follow `HANDOFF.md`: return the changed JSON entries as text, and Moon (or an AI with access) applies them.

## Add a room

Add one object to `rooms` in `hall.json`:

```json
{
  "id": "new-room",
  "station": "recovery",
  "home": "vercel",
  "th": "ชื่อห้องภาษาไทย",
  "en": "English name",
  "what": "หนึ่งถึงสองประโยค บอกว่าห้องนี้ทำอะไร ด้วยภาษาง่าย ๆ",
  "what_en": "The same, in English.",
  "url": "https://example.vercel.app/",
  "source": { "where": "where the room's source lives", "edit": "who can edit it" }
}
```

- `station`: `"start"` (before the path) or a station id: `ions`, `synapse`, `plasticity`, `circuits`, `recovery`, `meaning`.
- `home`: `claude` (a Claude artifact), `vercel`, `github-preview`, or `hall` (a room inside this repo, under `rooms/`).
- `url`: a full `https://` link, or `rooms/<name>/index.html` for a room in this repo.
- Say plainly what the room does. Do not sell it.

## Content rules

These hold for every word in the hall. `check.mjs` enforces some of them; the rest are on you.

1. **A place to learn, not a clinic.** Do not diagnose, prescribe, or promise healing. Explain mechanisms with care, and say so when the evidence is partial.
2. **No methods.** Never write how to obtain, use, dose, or hide any substance.
3. **Keep the help block.** The person's own doctor first, then 1323, 1165 and 1669. The check fails if any of them is removed.
4. **People over tools.** AI can explain; it does not stand in for the doctor or the people who share Moon's real life. Every room should leave a way back to them.
5. **No scores of healing.** Reading progress is reading, not recovery. No recovery percentages, streaks, or rankings.
6. **No personal data in this repo.** No real names, diaries, health records, or private messages. Anything a person writes in a room stays on their own device.
7. **Bilingual by default.** Thai first, English beside it. Natural Thai, not word-for-word translation.
8. **Calm by design.** One main thing, one supporting thing, one next action per screen. Whitespace is part of the design. No pop-ups, autoplay, or countdown pressure. The sky moves slowly and nothing flashes; under reduced motion it is a still picture. Sound stays off until the person turns it on. A word given to the water is never stored or sent.
10. **The moon's lines are Moon's own.** `moon.whispers` holds short, kind lines drawn from Moon's writing. Add or change one only when Moon asks.
9. **Stop when a tool adds nothing.** Do not add frameworks, analytics, trackers, logins, or AI API calls. If a change seems to need one, ask Moon first.

## Before you open the pull request

- [ ] `node build.mjs` passes.
- [ ] You looked at `dist/index.html` at phone width.
- [ ] Every new word is plain text in `hall.json`, Thai first, English beside it.
- [ ] The help block is unchanged, or Moon asked you to change it.
- [ ] The pull request says what changed and why, in Thai and in English.
