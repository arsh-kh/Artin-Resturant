import { countMatchingDishes, validateContact, validateReservation } from './validation.js';

const KEY = 'artin_reservations_v1';
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const showMsg = (box, ok, text) => { if (box) { box.className = `form-feedback ${ok ? 'is-success' : 'is-error'}`; box.textContent = text; } };
const getBookings = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

/* 1. Hamburger Menu */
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

/* 2. Menu Page: Vegetarian Filter & Print */
$('#print-menu-btn')?.addEventListener('click', () => window.print());
const vegBox = /** @type {HTMLInputElement | null} */ ($('#veg-only'));
const dishes = [...document.querySelectorAll('.menu-item')];
if (vegBox && dishes.length) {
  const filter = () => {
    const flags = dishes.map((item) => {
      const vegetarian = item.hasAttribute('data-veg');
      item.classList.toggle('is-hidden', vegBox.checked && !vegetarian);
      return { vegetarian };
    });
    const n = countMatchingDishes(flags, vegBox.checked);
    const status = $('#menu-status');
    if (status) status.textContent = vegBox.checked ? `Vegetarian filter active · ${n} of ${flags.length} Kurdish dishes.` : `Showing all ${n} Kurdish dishes.`;
  };
  vegBox.addEventListener('change', filter);
  filter();
}

/* 3. Reservations Page: Validate & Save */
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

/* 4. Contact Page: Form Validation */
const contactForm = /** @type {HTMLFormElement | null} */ ($('#contact-form'));
contactForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(contactForm));
  const check = validateContact(d);
  if (!check.valid) return showMsg($('#contact-feedback'), false, check.errors[0]);
  showMsg($('#contact-feedback'), true, `Thank you, ${String(d.name).trim()}. Your ${String(d.topic).toLowerCase()} has been received.`);
  contactForm.reset();
});
