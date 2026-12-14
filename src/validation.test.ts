import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMealTotal, countMatchingDishes, matchesDish, validateContact, validateReservation } from './validation.js';

test('validateReservation rejects missing fields and past dates', () => {
  const empty = validateReservation(
    { name: '', email: '', phone: '', date: '', time: '', guests: '' },
    '2026-12-14'
  );
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.length >= 5);

  const pastDate = validateReservation(
    { name: 'Sara Karim', email: 'sara@example.com', phone: '5551234567', date: '2026-12-10', time: '19:00', guests: '2' },
    '2026-12-14'
  );
  assert.equal(pastDate.valid, false);
  assert.match(pastDate.errors[0], /past/i);
});

test('validateReservation accepts valid booking details', () => {
  const ok = validateReservation(
    { name: 'Sara Karim', email: 'sara@example.com', phone: '(555) 234-8910', date: '2026-12-20', time: '19:00', guests: '4' },
    '2026-12-14'
  );
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, []);
});

test('validateContact requires valid email and message length', () => {
  const invalid = validateContact({ name: 'Ali', email: 'not-an-email', message: 'Hi' });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 2);

  const valid = validateContact({
    name: 'Ali',
    email: 'ali@example.com',
    message: 'Do you have a table for ten guests next Saturday evening?',
  });
  assert.equal(valid.valid, true);
});

test('countMatchingDishes and matchesDish filter by vegetarian and search query', () => {
  const sample = [
    { vegetarian: true, text: 'Shorbey Nisk red lentil soup' },
    { vegetarian: false, text: 'Kebab Kurdi charcoal lamb skewers' },
    { vegetarian: true, text: 'Cayi Kurdi cardamom black tea' },
  ];
  assert.equal(countMatchingDishes(sample, false), 3);
  assert.equal(countMatchingDishes(sample, true), 2);
  assert.equal(countMatchingDishes(sample, false, 'lamb'), 1);
  assert.equal(countMatchingDishes(sample, true, 'lamb'), 0);
  assert.equal(matchesDish(sample[2], true, 'TEA'), true);
});

test('calculateMealTotal sums selected dish prices accurately', () => {
  assert.deepEqual(calculateMealTotal([]), { count: 0, total: 0 });
  assert.deepEqual(calculateMealTotal([8, 18, 22]), { count: 3, total: 48 });
});
