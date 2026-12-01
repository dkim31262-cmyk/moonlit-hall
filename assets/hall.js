// หอจิตแจ่มจันทร์: small behaviours on top of a page that already works without JavaScript.
// Reading marks and quiz answers stay in this browser only (localStorage). Nothing is sent anywhere.
(() => {
  "use strict";

  const KEY = { read: "jitjaemjan:read", quiz: "jitjaemjan:quiz" };
  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or blocked storage: the marks last for this visit only.
    }
  };

  // ---------- reading marks ----------
  const stations = Array.from(document.querySelectorAll(".station"));
  const ids = stations.map((s) => s.id);
  const storedRead = load(KEY.read, []);
  let read = new Set(Array.isArray(storedRead) ? storedRead.filter((id) => ids.includes(id)) : []);

  const goOn = document.getElementById("go-on");
  const progressLine = document.getElementById("progress-line");

  function paintRead() {
    for (const box of document.querySelectorAll("[data-read]")) box.checked = read.has(box.dataset.read);
    for (const link of document.querySelectorAll(".phases a[data-to]")) {
      link.classList.toggle("is-read", read.has(link.dataset.to));
    }
    const next = stations.find((s) => !read.has(s.id));
    if (goOn && ids.length) {
      if (!read.size) {
        goOn.textContent = "เริ่มที่สถานีแรก";
        goOn.href = `#${ids[0]}`;
      } else if (next) {
        goOn.textContent = `อ่านต่อ: ${next.dataset.name}`;
        goOn.href = `#${next.id}`;
      } else {
        goOn.textContent = "อ่านครบทุกสถานีแล้ว";
        goOn.href = "#path";
      }
    }
    if (progressLine) progressLine.textContent = `อ่านแล้ว ${read.size} จาก ${ids.length} สถานี`;
  }

  document.addEventListener("change", (event) => {
    const box = event.target.closest && event.target.closest("[data-read]");
    if (!box) return;
    if (box.checked) read.add(box.dataset.read);
    else read.delete(box.dataset.read);
    save(KEY.read, [...read]);
    paintRead();
  });

  // ---------- quiz ----------
  const storedAnswers = load(KEY.quiz, {});
  let answers = storedAnswers && typeof storedAnswers === "object" && !Array.isArray(storedAnswers) ? storedAnswers : {};
  const quizzes = Array.from(document.querySelectorAll(".quiz"));

  function paintQuiz(quiz) {
    const id = quiz.dataset.station;
    const right = Number(quiz.dataset.answer);
    const options = quiz.querySelectorAll(".opt");
    const pick = Number.isInteger(answers[id]) && answers[id] < options.length ? answers[id] : null;
    options.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(pick === i));
      button.classList.toggle("is-right", pick !== null && i === right);
      button.classList.toggle("is-wrong", pick !== null && pick === i && i !== right);
    });
    quiz.classList.toggle("missed", pick !== null && pick !== right);
    quiz.querySelector(".quiz-why").hidden = pick === null;
    quiz.querySelector(".quiz-clear").hidden = pick === null;
    quiz.querySelector(".verdict").textContent = pick === null ? "" : pick === right ? "ใช่แล้ว" : "ยังไม่ใช่";
  }

  for (const quiz of quizzes) {
    quiz.addEventListener("click", (event) => {
      const id = quiz.dataset.station;
      const option = event.target.closest(".opt");
      if (option) answers[id] = Number(option.dataset.i);
      else if (event.target.closest(".quiz-clear")) delete answers[id];
      else return;
      save(KEY.quiz, answers);
      paintQuiz(quiz);
    });
    paintQuiz(quiz);
  }

  const reset = document.getElementById("reset");
  if (reset) {
    reset.addEventListener("click", () => {
      read = new Set();
      answers = {};
      save(KEY.read, []);
      save(KEY.quiz, {});
      paintRead();
      quizzes.forEach(paintQuiz);
    });
  }

  paintRead();

  // ---------- one minute of breath ----------
  const breath = document.querySelector(".breath");
  if (breath) {
    const orb = breath.querySelector(".orb span");
    const say = breath.querySelector(".breath-say");
    const go = breath.querySelector(".breath-go");
    const inSec = Number(breath.dataset.in) || 4;
    const outSec = Number(breath.dataset.out) || 6;
    const rounds = Number(breath.dataset.rounds) || 6;
    const idleText = say.textContent;
    const idleButton = go.textContent;
    let timer = null;

    const stop = (message) => {
      clearTimeout(timer);
      timer = null;
      orb.style.transitionDuration = `${outSec}s`;
      orb.classList.remove("is-in");
      go.textContent = idleButton;
      say.textContent = message || idleText;
    };

    const step = (round, inhale) => {
      if (round > rounds) {
        stop("ครบหนึ่งนาทีแล้ว อยู่ตรงนี้ต่ออีกนิดก็ได้");
        return;
      }
      orb.style.transitionDuration = `${inhale ? inSec : outSec}s`;
      orb.classList.toggle("is-in", inhale);
      say.textContent = inhale ? `หายใจเข้า รอบ ${round} จาก ${rounds}` : `หายใจออกช้า ๆ รอบ ${round} จาก ${rounds}`;
      timer = setTimeout(() => step(inhale ? round : round + 1, !inhale), (inhale ? inSec : outSec) * 1000);
    };

    go.addEventListener("click", () => {
      if (timer) {
        stop();
        return;
      }
      go.textContent = "หยุด";
      step(1, true);
    });
  }
})();
