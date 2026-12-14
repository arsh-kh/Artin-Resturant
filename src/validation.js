/* ==========================================================================
   Artin Kurdish Kitchen — Pure Validation, Search & Cart Helpers
   Works directly in the browser (via window.ArtinValidation) with zero
   build tools AND in Node.js unit tests (via module.exports).
   ========================================================================== */

(function (globalScope) {
  'use strict';

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const MAX_ADVANCE_BOOKING_DAYS = 30;

  /**
   * Format a Date object as YYYY-MM-DD in local time (avoiding UTC shifts).
   * @param {Date} [date=new Date()]
   * @returns {string}
   */
  function formatLocalDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Parse a YYYY-MM-DD string into a local-midnight Date object.
   * Returns null if the string is not a valid calendar date.
   * @param {string} isoDate
   * @returns {Date | null}
   */
  function parseIsoDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
    if (!match) {
      return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);

    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return null;
    }

    return parsed;
  }

  /**
   * Add a number of calendar days to a YYYY-MM-DD string.
   * @param {string} isoDate
   * @param {number} days
   * @returns {string}
   */
  function addDaysToDateString(isoDate, days) {
    const parsed = parseIsoDate(isoDate);
    if (!parsed) {
      return '';
    }
    parsed.setDate(parsed.getDate() + days);
    return formatLocalDate(parsed);
  }

  /**
   * Return true if the YYYY-MM-DD date falls on a Friday (restaurant closed).
   * @param {string} isoDate
   * @returns {boolean}
   */
  function isFridayDate(isoDate) {
    const parsed = parseIsoDate(isoDate);
    return parsed !== null && parsed.getDay() === 5;
  }

  /**
   * Lowercase text and strip accents/diacritics so queries like "kurdi",
   * "cayi", "gost", or "serbet" match "Kurdî", "Çayî", "Goşt", and "Şerbetî".
   * @param {string} text
   * @returns {string}
   */
  function normalizeText(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i')
      .toLowerCase();
  }

  /**
   * Validate a table reservation form submission.
   * Enforces required fields, valid contact info, Sat–Thu hours (closed Fridays),
   * and a 30-day advance booking window.
   * @param {Record<string, unknown>} booking
   * @param {string} [today=formatLocalDate()] - Current local date in YYYY-MM-DD
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateReservation(booking, today = formatLocalDate()) {
    const errors = [];

    const fullName = String(booking.name || '').trim();
    const email = String(booking.email || '').trim();
    const phoneDigits = String(booking.phone || '').replace(/\D/g, '');
    const date = String(booking.date || '').trim();
    const time = String(booking.time || '').trim();
    const guestCount = Number(booking.guests);
    const maxDate = addDaysToDateString(today, MAX_ADVANCE_BOOKING_DAYS);

    if (fullName.length < 2) {
      errors.push('Please enter your full name.');
    }

    if (!EMAIL_PATTERN.test(email)) {
      errors.push('Please enter a valid email address.');
    }

    if (phoneDigits.length < 7) {
      errors.push('Please enter a phone number with at least 7 digits.');
    }

    if (!date) {
      errors.push('Please choose a reservation date.');
    } else if (!parseIsoDate(date)) {
      errors.push('Please enter a valid reservation date.');
    } else if (date < today) {
      errors.push('Reservation date cannot be in the past.');
    } else if (isFridayDate(date)) {
      errors.push(
        'Artin is closed on Fridays. Please choose a day from Saturday to Thursday.'
      );
    } else if (maxDate && date > maxDate) {
      errors.push(
        `Online reservations are available up to ${MAX_ADVANCE_BOOKING_DAYS} days ahead.`
      );
    }

    if (!time) {
      errors.push('Please select a seating time.');
    }

    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 8) {
      errors.push('Party size must be between 1 and 8 guests.');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate a contact message form submission.
   * @param {Record<string, unknown>} contact
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateContact(contact) {
    const errors = [];

    const name = String(contact.name || '').trim();
    const email = String(contact.email || '').trim();
    const message = String(contact.message || '').trim();

    if (name.length < 2) {
      errors.push('Please enter your name.');
    }

    if (!EMAIL_PATTERN.test(email)) {
      errors.push('Please enter a valid email address.');
    }

    if (message.length < 10) {
      errors.push('Please write a message of at least 10 characters.');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check whether a single dish matches the active vegetarian toggle and search text.
   * @param {{ vegetarian: boolean, text: string }} dish
   * @param {boolean} vegetarianOnly
   * @param {string} [query='']
   * @returns {boolean}
   */
  function matchesDish(dish, vegetarianOnly, query = '') {
    const passesVegetarianFilter = !vegetarianOnly || dish.vegetarian;
    const normalizedQuery = normalizeText(query).trim();
    const passesSearchQuery =
      normalizedQuery.length === 0 ||
      normalizeText(dish.text).includes(normalizedQuery);

    return passesVegetarianFilter && passesSearchQuery;
  }

  /**
   * Count how many dishes match the active filters.
   * @param {Array<{ vegetarian: boolean, text?: string }>} dishes
   * @param {boolean} vegetarianOnly
   * @param {string} [query='']
   * @returns {number}
   */
  function countMatchingDishes(dishes, vegetarianOnly, query = '') {
    return dishes.filter((dish) =>
      matchesDish(
        { vegetarian: dish.vegetarian, text: dish.text || '' },
        vegetarianOnly,
        query
      )
    ).length;
  }

  /**
   * Calculate total item quantity, distinct dish count, and order total for the cart.
   * @param {Array<{ price: number | string, quantity: number }>} items
   * @returns {{ itemCount: number, uniqueCount: number, total: number }}
   */
  function calculateCartSummary(items) {
    let itemCount = 0;
    let uniqueCount = 0;
    let total = 0;

    for (const item of items) {
      const quantity = Math.max(0, Math.floor(Number(item.quantity || 0)));
      const price = Number(item.price || 0);
      if (quantity > 0) {
        itemCount += quantity;
        uniqueCount += 1;
        total += price * quantity;
      }
    }

    return {
      itemCount,
      uniqueCount,
      total,
    };
  }

  const api = {
    formatLocalDate,
    addDaysToDateString,
    isFridayDate,
    normalizeText,
    validateReservation,
    validateContact,
    matchesDish,
    countMatchingDishes,
    calculateCartSummary,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.ArtinValidation = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
