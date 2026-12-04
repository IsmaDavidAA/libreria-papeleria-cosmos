const schedule = {
  0: [[10 * 60, 13 * 60]],
  1: [[8 * 60, 20 * 60]],
  2: [[8 * 60, 20 * 60]],
  3: [[8 * 60, 20 * 60]],
  4: [[8 * 60, 20 * 60]],
  5: [[8 * 60, 20 * 60]],
  6: [[8 * 60, 18 * 60]],
};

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
  return "cerrado";
}

function statusFor(day, mins) {
  const spans = schedule[day];
  if (!spans.length) return "Cerrado hoy. " + nextOpen(day);
  for (const [open, close] of spans) {
    if (mins >= open && mins < close) return "Abierto ahora, hasta las " + clock(close);
  }
  const upcoming = spans.find(([open]) => mins < open);
  if (upcoming) return "Cerrado ahora. Abre a las " + clock(upcoming[0]);
  return "Cerrado ahora. " + nextOpen(day);
}

function renderStatus() {
  const el = document.querySelector("[data-status]");
  if (!el) return;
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
  el.textContent = statusFor(day, mins);
  document.querySelectorAll("[data-day], [data-days]").forEach((row) => {
    const list = (row.dataset.days || row.dataset.day).split(",").map(Number);
    row.classList.toggle("is-today", list.includes(day));
  });
}

function setupHeader() {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.querySelector("#menu");
  const hero = document.querySelector(".hero");
  const cue = hero ? hero.querySelector(".btn") || hero : null;
  const float = document.querySelector(".call-float");
  if (!toggle || !menu) return;
  toggle.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menu.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
  const onScroll = () => {
    if (!float || !cue) return;
    float.classList.toggle("is-visible", cue.getBoundingClientRect().bottom < 72);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("hashchange", onScroll);
  onScroll();
}

renderStatus();
setupHeader();
setInterval(renderStatus, 60000);
