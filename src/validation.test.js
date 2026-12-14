const test = require('node:test');
const assert = require('node:assert/strict');
const {
  addDaysToDateString,
  calculateCartSummary,
  countMatchingDishes,
  isFridayDate,
  matchesDish,
  normalizeText,
  validateContact,
  validateReservation,
} = require('./validation.js');

test('validateReservation rejects missing fields and past dates', () => {
  const emptyResult = validateReservation(
    { name: '', email: '', phone: '', date: '', time: '', guests: '' },
    '2026-12-14'
  );
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.length >= 5);

  const pastDateResult = validateReservation(
    {
      name: 'Sara Karim',
      email: 'sara@example.com',
      phone: '07701234567',
      date: '2026-12-10',
      time: '19:00',
      guests: '2',
    },
    '2026-12-14'
  );
  assert.equal(pastDateResult.valid, false);
  assert.match(pastDateResult.errors[0], /past/i);
});

test('validateReservation rejects Fridays and dates beyond 30 days ahead', () => {
  assert.equal(isFridayDate('2026-12-18'), true);
  assert.equal(addDaysToDateString('2026-12-14', 30), '2027-01-13');

  const fridayResult = validateReservation(
    {
      name: 'Sara Karim',
      email: 'sara@example.com',
      phone: '07701234567',
      date: '2026-12-18',
      time: '19:00',
      guests: '2',
    },
    '2026-12-14'
  );
  assert.equal(fridayResult.valid, false);
  assert.match(fridayResult.errors[0], /friday/i);

  const tooFarResult = validateReservation(
    {
      name: 'Sara Karim',
      email: 'sara@example.com',
      phone: '07701234567',
      date: '2027-02-01',
      time: '19:00',
      guests: '2',
    },
    '2026-12-14'
  );
  assert.equal(tooFarResult.valid, false);
  assert.match(tooFarResult.errors[0], /30 days/i);
});

test('validateReservation accepts valid booking details', () => {
  const validResult = validateReservation(
    {
      name: 'Sara Karim',
      email: 'sara@example.com',
      phone: '0770 234 8910',
      date: '2026-12-20',
      time: '19:00',
      guests: '4',
    },
    '2026-12-14'
  );
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, []);
});

test('validateContact requires valid email and message length', () => {
  const invalidResult = validateContact({
    name: 'Ali',
    email: 'not-an-email',
    message: 'Hi',
  });
  assert.equal(invalidResult.valid, false);
  assert.equal(invalidResult.errors.length, 2);

  const validResult = validateContact({
    name: 'Ali',
    email: 'ali@example.com',
    message: 'Do you have a table for ten guests next Saturday evening?',
  });
  assert.equal(validResult.valid, true);
});

test('menu search normalizes Kurdish accents and filters vegetarian dishes', () => {
  assert.equal(normalizeText('Çayî Kurdî & Şerbetî Goşt'), 'cayi kurdi & serbeti gost');

  const sampleDishes = [
    { vegetarian: true, text: 'Shorbey Nîsk red lentil soup' },
    { vegetarian: false, text: 'Kebabî Kurdî charcoal lamb skewers' },
    { vegetarian: true, text: 'Çayî Kurdî cardamom black tea' },
    { vegetarian: false, text: 'Tashrîbî Goşt braised lamb' },
  ];

  assert.equal(countMatchingDishes(sampleDishes, false), 4);
  assert.equal(countMatchingDishes(sampleDishes, true), 2);
  assert.equal(countMatchingDishes(sampleDishes, false, 'kurdi'), 2);
  assert.equal(countMatchingDishes(sampleDishes, false, 'cayi'), 1);
  assert.equal(countMatchingDishes(sampleDishes, false, 'gost'), 1);
  assert.equal(countMatchingDishes(sampleDishes, true, 'lamb'), 0);
  assert.equal(matchesDish(sampleDishes[2], true, 'TEA'), true);
});

test('calculateCartSummary totals item counts and multi-quantity prices', () => {
  assert.deepEqual(calculateCartSummary([]), {
    itemCount: 0,
    uniqueCount: 0,
    total: 0,
  });

  assert.deepEqual(
    calculateCartSummary([
      { price: 18, quantity: 2 },
      { price: 4, quantity: 3 },
      { price: 10, quantity: 0 },
    ]),
    {
      itemCount: 5,
      uniqueCount: 2,
      total: 48,
    }
  );
});
