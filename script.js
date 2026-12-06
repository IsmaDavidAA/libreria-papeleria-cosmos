function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/* El horario se lee del propio HTML: una sola fuente de verdad, la que ve
   el visitante, sin duplicar los turnos en dos archivos. */
function readSchedule() {
  const schedule = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  document.querySelectorAll("[data-day]").forEach((row) => {
    const day = Number(row.dataset.day);
    const open = row.dataset.open;
    const close = row.dataset.close;
    if (Number.isInteger(day) && open && close) {
      schedule[day].push([toMinutes(open), toMinutes(close)]);
    }
  });
  return schedule;
}

const schedule = readSchedule();

const dayName = ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"];

function clock(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

function nextOpen(day) {
  for (let i = 1; i <= 7; i++) {
    const next = (day + i) % 7;
    if (schedule[next].length) return "Abre " + dayName[next] + " a las " + clock(schedule[next][0][0]);
  }
  return "Cerrado";
}

function statusFor(day, mins) {
  const spans = schedule[day];
  if (!spans.length) return { text: "Cerrado hoy. " + nextOpen(day), open: false };
  for (const [open, close] of spans) {
    if (mins >= open && mins < close) return { text: "Abierto ahora, hasta las " + clock(close), open: true };
  }
  const upcoming = spans.find(([open]) => mins < open);
  if (upcoming) return { text: "Cerrado ahora. Abre a las " + clock(upcoming[0]), open: false };
  return { text: "Cerrado ahora. " + nextOpen(day), open: false };
}

function renderStatus() {
  const targets = document.querySelectorAll("[data-status]");
  if (!targets.length) return;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/La_Paz",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const day = days[map.weekday];
  const mins = Number(map.hour) * 60 + Number(map.minute);

  const result = statusFor(day, mins);
  targets.forEach((el) => {
    el.textContent = result.text;
    el.dataset.open = result.open ? "1" : "0";
  });

  document.querySelectorAll("[data-day]").forEach((row) => {
    const isToday = Number(row.dataset.day) === day;
    row.classList.toggle("is-today", isToday);
    if (isToday) row.setAttribute("aria-current", "date");
    else row.removeAttribute("aria-current");
    row.style.setProperty("--now", mins / 60);
    row.classList.toggle("is-open", isToday && result.open);
  });
}

/* Probador de marcadores: los trazos se guardan en proporción al ancho y
   alto de la portada para poder redibujarlos si cambia el tamaño. */
function setupPad() {
  const pad = document.querySelector(".pad");
  const ctx = pad.getContext("2d");
  const pens = [...document.querySelectorAll("[data-pen]")];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let strokes = [];
  let pen = pens.find((p) => p.getAttribute("aria-pressed") === "true");
  let active = null;
  let w = 0;
  let h = 0;

  function segment(stroke, i) {
    const p = stroke.points;
    const at = (n) => [p[n][0] * w, p[n][1] * h];
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    const now = at(i);
    const prev = at(Math.max(0, i - 1));
    const start = i > 1 ? mid(at(i - 2), prev) : prev;
    const end = i > 0 ? mid(prev, now) : now;
    ctx.moveTo(start[0], start[1]);
    ctx.quadraticCurveTo(prev[0], prev[1], end[0], end[1]);
    ctx.stroke();
  }

  function redraw() {
    const box = pad.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    w = box.width;
    h = box.height;
    pad.width = Math.round(w * ratio);
    pad.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    strokes.forEach((s) => s.points.forEach((_, i) => segment(s, i)));
  }

  /* Garabatos de muestra, como los que ya trae la hoja de prueba. */
  function samples() {
    const small = w < 760;
    const rows = small
      ? [[pens[0], 0.12, 0.55, 0.575], [pens[1], 0.46, 0.88, 0.63]]
      : [[pens[0], 0.56, 0.78, 0.57], [pens[1], 0.7, 0.95, 0.66], [pens[2], 0.54, 0.69, 0.71], [pens[5], 0.82, 0.93, 0.555]];
    return rows.map(([p, from, to, y], n) => {
      const points = [];
      const turns = small ? 3 : 5 + n;
      for (let i = 0; i <= 90; i++) {
        const t = i / 90;
        const a = t * turns * Math.PI * 2;
        points.push([from + (to - from) * t + (Math.cos(a) * 20) / w, y + (Math.sin(a) * (small ? 16 : 30)) / h]);
      }
      return { color: p.dataset.pen, width: Number(p.dataset.width), points };
    });
  }

  function play(list) {
    if (reduced) {
      strokes = list;
      redraw();
      return;
    }
    let s = 0;
    let i = 0;
    strokes = list.map((x) => ({ ...x, points: [] }));
    const mine = strokes;
    (function step() {
      if (strokes !== mine || s >= list.length) return;
      for (let k = 0; k < 3 && i < list[s].points.length; k++, i++) {
        mine[s].points.push(list[s].points[i]);
        segment(mine[s], i);
      }
      if (i >= list[s].points.length) {
        s++;
        i = 0;
      }
      requestAnimationFrame(step);
    })();
  }

  pens.forEach((p) => p.addEventListener("click", () => {
    pen = p;
    pens.forEach((other) => other.setAttribute("aria-pressed", String(other === p)));
  }));
  document.querySelector("[data-wipe]").addEventListener("click", () => {
    strokes = [];
    redraw();
  });

  const point = (e) => {
    const box = pad.getBoundingClientRect();
    return [(e.clientX - box.left) / w, (e.clientY - box.top) / h];
  };
  pad.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    active = { color: pen.dataset.pen, width: Number(pen.dataset.width), points: [point(e)] };
    strokes.push(active);
    pad.setPointerCapture(e.pointerId);
    segment(active, 0);
  });
  pad.addEventListener("pointermove", (e) => {
    if (!active) return;
    active.points.push(point(e));
    segment(active, active.points.length - 1);
  });
  ["pointerup", "pointercancel"].forEach((type) => pad.addEventListener(type, () => { active = null; }));

  redraw();
  new ResizeObserver(redraw).observe(pad);
  play(samples());
}

renderStatus();
setupPad();
setInterval(renderStatus, 60000);
