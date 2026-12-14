import { calculateMealTotal, countMatchingDishes, matchesDish, validateContact, validateReservation } from './validation.js';

const KEY = 'artin_reservations_v1';
const THEME_KEY = 'artin_theme_v1';
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const showMsg = (box, ok, text) => { if (box) { box.className = `form-feedback ${ok ? 'is-success' : 'is-error'}`; box.textContent = text; } };
const getBookings = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

/* 1. Light / Dark Theme Toggle (saved in localStorage) */
const themeBtn = $('#theme-toggle');
const applyTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  if (themeBtn) {
    const isDark = theme === 'dark';
    themeBtn.textContent = isDark ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-pressed', String(isDark));
    themeBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  }
};
applyTheme(localStorage.getItem(THEME_KEY) || 'light');
themeBtn?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

/* 2. Hamburger Menu */
const nav = $('#primary-nav'), toggle = $('.menu-toggle');
if (nav && toggle) {
  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));
}

/* 3. Menu Page: Search Bar, Vegetarian Filter, Meal Total Estimator & Print */
$('#print-menu-btn')?.addEventListener('click', () => window.print());
const vegBox = /** @type {HTMLInputElement | null} */ ($('#veg-only'));
const searchBox = /** @type {HTMLInputElement | null} */ ($('#menu-search'));
const dishes = [...document.querySelectorAll('.menu-item')];
if (vegBox && dishes.length) {
  const tabsWrap = $('.tabs');
  const filter = () => {
    const q = searchBox?.value || '';
    tabsWrap?.classList.toggle('is-searching', q.trim().length > 0);
    const flags = dishes.map((item) => {
      const data = { vegetarian: item.hasAttribute('data-veg'), text: item.textContent || '' };
      item.classList.toggle('is-hidden', !matchesDish(data, vegBox.checked, q));
      return data;
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('is-empty', !panel.querySelector('.menu-item:not(.is-hidden)'));
    });
    const n = countMatchingDishes(flags, vegBox.checked, q);
    const status = $('#menu-status');
    if (status) status.textContent = q.trim() || vegBox.checked ? `Showing ${n} of ${flags.length} matching Kurdish dishes.` : `Showing all ${n} Kurdish dishes.`;
  };
  vegBox.addEventListener('change', filter);
  searchBox?.addEventListener('input', filter);
  filter();

  /* Meal Total Estimator */
  const mealTotal = $('#meal-total'), clearBtn = $('#clear-meal');
  const updateTotal = () => {
    const prices = [...document.querySelectorAll('.pick-btn[aria-pressed="true"]')].map((b) => Number(b.dataset.price));
    const { count, total } = calculateMealTotal(prices);
    if (mealTotal) mealTotal.textContent = count ? `Selected: ${count} ${count === 1 ? 'dish' : 'dishes'} · $${total}` : 'Click + Add on dishes to estimate your meal total.';
    clearBtn?.classList.toggle('is-hidden', count === 0);
  };
  dishes.forEach((item) => {
    const name = item.querySelector('h3')?.textContent || 'dish';
    const price = Number((item.querySelector('.price')?.textContent || '').replace(/[^\d.]/g, ''));
    const foot = el('div', 'menu-item-foot');
    const tag = item.querySelector('small');
    const btn = /** @type {HTMLButtonElement} */ (el('button', 'pick-btn', '+ Add'));
    btn.type = 'button';
    btn.dataset.price = String(price);
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `Add ${name} ($${price}) to meal estimate`);
    btn.addEventListener('click', () => {
      const picked = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(picked));
      btn.textContent = picked ? '✓ Added' : '+ Add';
      updateTotal();
    });
    if (tag) foot.append(tag, btn); else foot.append(btn);
    item.append(foot);
  });
  clearBtn?.addEventListener('click', () => {
    document.querySelectorAll('.pick-btn[aria-pressed="true"]').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.textContent = '+ Add'; });
    updateTotal();
  });
}

/* 4. Reservations Page: Validate & Save */
const resForm = /** @type {HTMLFormElement | null} */ ($('#reservation-form'));
const list = $('#saved-bookings');
if (resForm && list) {
  const today = new Date().toISOString().slice(0, 10);
  const dateInput = /** @type {HTMLInputElement | null} */ ($('#res-date'));
  if (dateInput) dateInput.min = today;

  const save = (rows) => { localStorage.setItem(KEY, JSON.stringify(rows)); render(); };
  const render = () => {
    const rows = getBookings();
    list.replaceChildren();
    if (!rows.length) return list.append(el('p', 'muted', 'No reservations saved on this browser yet.'));
    rows.forEach((b) => {
      const card = el('div', 'booking-card'), top = el('div', 'row');
      top.append(el('strong', '', `${b.name} · ${b.guests} ${b.guests === '1' ? 'Guest' : 'Guests'}`), el('span', 'booking-meta', `${b.date} at ${b.time}`));
      const btn = /** @type {HTMLButtonElement} */ (el('button', 'cancel-btn', 'Cancel booking'));
      btn.type = 'button';
      btn.setAttribute('aria-label', `Cancel booking for ${b.name} on ${b.date}`);
      btn.addEventListener('click', () => { save(getBookings().filter((x) => x.id !== b.id)); showMsg($('#res-feedback'), true, `Reservation for ${b.name} has been cancelled.`); });
      card.append(top, el('p', 'booking-meta', b.notes ? `${b.seating} · ${b.notes}` : b.seating), btn);
      list.append(card);
    });
  };

  resForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(resForm));
    const check = validateReservation(d, today);
    if (!check.valid) return showMsg($('#res-feedback'), false, check.errors[0]);
    save([{ ...d, notes: String(d.notes || '').trim(), id: String(Date.now()) }, ...getBookings()]);
    showMsg($('#res-feedback'), true, `Confirmed: Table for ${d.guests} on ${d.date} at ${d.time} (${d.seating}).`);
    resForm.reset();
  });
  render();
}

/* 5. Contact Page: Form Validation */
const contactForm = /** @type {HTMLFormElement | null} */ ($('#contact-form'));
contactForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(contactForm));
  const check = validateContact(d);
  if (!check.valid) return showMsg($('#contact-feedback'), false, check.errors[0]);
  showMsg($('#contact-feedback'), true, `Thank you, ${String(d.name).trim()}. Your ${String(d.topic).toLowerCase()} has been received.`);
  contactForm.reset();
});
