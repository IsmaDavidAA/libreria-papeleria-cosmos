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
  });
}

function setupHeader() {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.querySelector("#menu");
  const top = document.querySelector(".top");
  const hero = document.querySelector(".hero");
  const cue = hero ? hero.querySelector(".hero-cta") : null;
  const float = document.querySelector(".call-float");

  if (toggle && menu) {
    const setOpen = (open) => {
      menu.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
    menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 860) setOpen(false);
    });
  }

  const onScroll = () => {
    if (top) top.classList.toggle("is-stuck", window.scrollY > 8);
    if (float && cue) {
      float.classList.toggle("is-visible", cue.getBoundingClientRect().bottom < 72);
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("hashchange", onScroll);
  onScroll();
}

function setupReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });

  items.forEach((el) => io.observe(el));
}

renderStatus();
setupHeader();
setupReveal();
setInterval(renderStatus, 60000);
