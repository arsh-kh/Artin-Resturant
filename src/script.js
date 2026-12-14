// Artin Kurdish Kitchen — Main Script
// 1. Mobile hamburger menu
// 2. Menu order cart (+ Add, +/- quantity, Remove, Clear Cart)
// 3. Reservation form validation & localStorage bookings
// 4. Contact form validation

// Shared helper functions
function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text) {
    el.textContent = text;
  }
  if (tag === 'button') {
    el.type = 'button';
  }
  return el;
}

function showFeedback(box, isSuccess, message) {
  if (!box) {
    return;
  }
  box.className = isSuccess ? 'form-feedback is-success' : 'form-feedback is-error';
  box.textContent = message;
}

function isValidEmail(email) {
  const atPos = email.indexOf('@');
  const dotPos = email.lastIndexOf('.');
  return atPos > 0 && dotPos > atPos + 1 && dotPos < email.length - 1 && !email.includes(' ');
}

function countDigits(text) {
  let digits = 0;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      digits++;
    }
  }
  return digits;
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function loadJSON(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      return JSON.parse(saved);
    }
    return fallback;
  } catch (err) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Ignore storage errors in private mode
  }
}

// 1. Mobile Hamburger Menu
const nav = document.getElementById('primary-nav');
const menuToggle = document.querySelector('.menu-toggle');

if (nav && menuToggle) {
  function setMenuOpen(isOpen) {
    nav.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
  }

  menuToggle.addEventListener('click', () => {
    const isCurrentlyOpen = nav.classList.contains('is-open');
    setMenuOpen(!isCurrentlyOpen);
  });

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      setMenuOpen(false);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setMenuOpen(false);
    }
  });
}

// 2. Menu Order Cart Total (menu.html)
const menuItems = document.querySelectorAll('.menu-item');
const cartTotalEl = document.getElementById('cart-total');
const cartItemsEl = document.getElementById('cart-items');
const clearCartBtn = document.getElementById('clear-cart');

if (menuItems.length > 0 && cartTotalEl && cartItemsEl && clearCartBtn) {
  const CART_KEY = 'artin_cart_v1';
  const savedCart = loadJSON(CART_KEY, {});
  const cart = {};

  // Restore any saved quantities from localStorage
  menuItems.forEach((item) => {
    const name = item.dataset.name;
    const price = Number(item.dataset.price);
    const savedQty = savedCart[name] ? Number(savedCart[name].qty) : 0;

    if (savedQty > 0) {
      const safeQty = savedQty > 20 ? 20 : savedQty;
      cart[name] = { price: price, qty: safeQty };
    }
  });

  function updateDishQty(name, price, nextQty) {
    let qty = nextQty;
    if (qty < 0) {
      qty = 0;
    }
    if (qty > 20) {
      qty = 20;
    }

    if (qty === 0) {
      delete cart[name];
    } else {
      cart[name] = { price: price, qty: qty };
    }

    saveJSON(CART_KEY, cart);
    renderCart();
  }

  function renderDishControls() {
    menuItems.forEach((item) => {
      const name = item.dataset.name;
      const price = Number(item.dataset.price);
      const qty = cart[name] ? cart[name].qty : 0;
      const slot = item.querySelector('.dish-cart-control');

      item.classList.toggle('is-in-cart', qty > 0);
      slot.innerHTML = '';

      if (qty === 0) {
        const addBtn = makeEl('button', 'pick-btn', '+ Add');
        addBtn.addEventListener('click', () => {
          updateDishQty(name, price, 1);
        });
        slot.appendChild(addBtn);
        return;
      }

      const stepper = makeEl('div', 'qty-stepper');
      const minusBtn = makeEl('button', 'qty-btn', '−');
      const countSpan = makeEl('span', 'qty-count', String(qty));
      const plusBtn = makeEl('button', 'qty-btn', '+');

      minusBtn.setAttribute('aria-label', `Decrease ${name}`);
      plusBtn.setAttribute('aria-label', `Increase ${name}`);

      minusBtn.addEventListener('click', () => {
        updateDishQty(name, price, qty - 1);
      });
      plusBtn.addEventListener('click', () => {
        updateDishQty(name, price, qty + 1);
      });

      stepper.appendChild(minusBtn);
      stepper.appendChild(countSpan);
      stepper.appendChild(plusBtn);
      slot.appendChild(stepper);
    });
  }

  function renderCart() {
    renderDishControls();
    cartItemsEl.innerHTML = '';

    let itemCount = 0;
    let total = 0;

    for (const name of Object.keys(cart)) {
      const price = cart[name].price;
      const qty = cart[name].qty;
      itemCount += qty;
      total += price * qty;

      const li = makeEl('li', 'cart-item');
      const nameSpan = makeEl('span', 'cart-item-name', name);
      const calcSpan = makeEl('span', 'cart-item-calc', `${qty} × $${price} = $${qty * price}`);
      const removeBtn = makeEl('button', 'cart-remove-btn', 'Remove');

      removeBtn.addEventListener('click', () => {
        updateDishQty(name, price, 0);
      });

      li.appendChild(nameSpan);
      li.appendChild(calcSpan);
      li.appendChild(removeBtn);
      cartItemsEl.appendChild(li);
    }

    if (itemCount > 0) {
      const label = itemCount === 1 ? 'item' : 'items';
      cartTotalEl.textContent = `Order Cart: ${itemCount} ${label} · $${total}`;
    } else {
      cartTotalEl.textContent = 'Click + Add on dishes to build your order and calculate the total.';
    }

    clearCartBtn.classList.toggle('is-hidden', itemCount === 0);
    cartItemsEl.classList.toggle('is-hidden', itemCount === 0);
  }

  clearCartBtn.addEventListener('click', () => {
    for (const name of Object.keys(cart)) {
      delete cart[name];
    }
    saveJSON(CART_KEY, cart);
    renderCart();
  });

  renderCart();
}

// 3. Reservation Form Validation & Saved Bookings (reservations.html)
const resForm = document.getElementById('reservation-form');
const bookingsEl = document.getElementById('saved-bookings');
const resFeedback = document.getElementById('res-feedback');
const resDateInput = document.getElementById('res-date');

if (resForm && bookingsEl) {
  const RES_KEY = 'artin_reservations_v1';
  const today = new Date();
  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + 30);

  const todayStr = formatLocalDate(today);
  const maxStr = formatLocalDate(maxDate);

  if (resDateInput) {
    resDateInput.min = todayStr;
    resDateInput.max = maxStr;
  }

  function renderBookings() {
    const bookings = loadJSON(RES_KEY, []);
    bookingsEl.innerHTML = '';

    if (!Array.isArray(bookings) || bookings.length === 0) {
      bookingsEl.appendChild(makeEl('p', 'muted', 'No reservations saved on this browser yet.'));
      return;
    }

    bookings.forEach((b) => {
      const card = makeEl('div', 'booking-card');
      const topRow = makeEl('div', 'row');
      const guestWord = b.guests === '1' ? 'Guest' : 'Guests';

      topRow.appendChild(makeEl('strong', '', `${b.name} · ${b.guests} ${guestWord}`));
      topRow.appendChild(makeEl('span', 'booking-meta', `${b.date} at ${b.time}`));

      const details = b.notes ? `${b.seating} · ${b.notes}` : b.seating;
      const meta = makeEl('p', 'booking-meta', details);
      const cancelBtn = makeEl('button', 'cancel-btn', 'Cancel booking');

      cancelBtn.addEventListener('click', () => {
        const remaining = loadJSON(RES_KEY, []).filter((item) => item.id !== b.id);
        saveJSON(RES_KEY, remaining);
        renderBookings();
        showFeedback(resFeedback, true, `Reservation for ${b.name} has been cancelled.`);
      });

      card.appendChild(topRow);
      card.appendChild(meta);
      card.appendChild(cancelBtn);
      bookingsEl.appendChild(card);
    });
  }

  resForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('res-name').value.trim();
    const email = document.getElementById('res-email').value.trim();
    const phone = document.getElementById('res-phone').value.trim();
    const date = document.getElementById('res-date').value.trim();
    const time = document.getElementById('res-time').value.trim();
    const guests = Number(document.getElementById('res-guests').value);
    const seating = document.getElementById('res-seating').value || 'Main Dining Room';
    const notes = document.getElementById('res-notes').value.trim();
    const parsedDate = new Date(`${date}T00:00:00`);

    if (name.length < 2) {
      showFeedback(resFeedback, false, 'Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      showFeedback(resFeedback, false, 'Please enter a valid email address.');
      return;
    }
    if (countDigits(phone) < 7) {
      showFeedback(resFeedback, false, 'Please enter a phone number with at least 7 digits.');
      return;
    }
    if (!date || isNaN(parsedDate.getTime()) || formatLocalDate(parsedDate) !== date) {
      showFeedback(resFeedback, false, 'Please choose a valid reservation date.');
      return;
    }
    if (date < todayStr) {
      showFeedback(resFeedback, false, 'Reservation date cannot be in the past.');
      return;
    }
    if (parsedDate.getDay() === 5) {
      showFeedback(resFeedback, false, 'Artin is closed on Fridays. Please choose Saturday through Thursday.');
      return;
    }
    if (date > maxStr) {
      showFeedback(resFeedback, false, 'Online reservations are available up to 30 days ahead.');
      return;
    }
    if (!time) {
      showFeedback(resFeedback, false, 'Please select a seating time.');
      return;
    }
    if (isNaN(guests) || guests < 1 || guests > 8 || guests % 1 !== 0) {
      showFeedback(resFeedback, false, 'Party size must be between 1 and 8 guests.');
      return;
    }

    const booking = {
      id: String(Date.now()),
      name: name,
      guests: String(guests),
      date: date,
      time: time,
      seating: seating,
      notes: notes,
    };

    const saved = loadJSON(RES_KEY, []);
    const list = Array.isArray(saved) ? saved : [];
    list.unshift(booking);
    saveJSON(RES_KEY, list);

    renderBookings();
    showFeedback(resFeedback, true, `Confirmed: Table for ${booking.guests} on ${booking.date} at ${booking.time} (${booking.seating}).`);
    resForm.reset();
  });

  renderBookings();
}

// 4. Contact Form Validation (contact.html)
const contactForm = document.getElementById('contact-form');
const contactFeedback = document.getElementById('contact-feedback');

if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('contact-name').value.trim();
    const email = document.getElementById('contact-email').value.trim();
    const topic = document.getElementById('contact-topic').value || 'inquiry';
    const message = document.getElementById('contact-message').value.trim();

    if (name.length < 2) {
      showFeedback(contactFeedback, false, 'Please enter your name.');
      return;
    }
    if (!isValidEmail(email)) {
      showFeedback(contactFeedback, false, 'Please enter a valid email address.');
      return;
    }
    if (message.length < 10) {
      showFeedback(contactFeedback, false, 'Please write a message of at least 10 characters.');
      return;
    }

    showFeedback(contactFeedback, true, `Thank you, ${name}. Your ${topic.toLowerCase()} has been received.`);
    contactForm.reset();
  });
}
