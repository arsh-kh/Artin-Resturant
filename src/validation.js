/* Pure form validation and menu filtering helpers */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateReservation(d, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  const g = Number(d.guests);
  if ((d.name || '').trim().length < 2) errors.push('Please enter your full name.');
  if (!EMAIL.test((d.email || '').trim())) errors.push('Please enter a valid email address.');
  if ((d.phone || '').replace(/\D/g, '').length < 7) errors.push('Please enter a phone number with at least 7 digits.');
  if (!d.date) errors.push('Please choose a reservation date.');
  else if (d.date < today) errors.push('Reservation date cannot be in the past.');
  if (!d.time) errors.push('Please select a seating time.');
  if (!Number.isInteger(g) || g < 1 || g > 8) errors.push('Party size must be between 1 and 8 guests.');
  return { valid: !errors.length, errors };
}

export function validateContact(d) {
  const errors = [];
  if ((d.name || '').trim().length < 2) errors.push('Please enter your name.');
  if (!EMAIL.test((d.email || '').trim())) errors.push('Please enter a valid email address.');
  if ((d.message || '').trim().length < 10) errors.push('Please write a message of at least 10 characters.');
  return { valid: !errors.length, errors };
}

export const countMatchingDishes = (items, vegOnly) => (vegOnly ? items.filter((i) => i.vegetarian) : items).length;
