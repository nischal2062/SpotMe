import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campusToISO } from '../src/time.ts';

test('winter campus time uses CST', () => {
  assert.equal(campusToISO('2026-11-14', '17:00'), '2026-11-14T23:00:00.000Z');
});
test('summer campus time uses CDT', () => {
  assert.equal(campusToISO('2026-07-14', '17:00'), '2026-07-14T22:00:00.000Z');
});
test('invalid dates and daylight saving gap are rejected', () => {
  assert.throws(() => campusToISO('2026-02-30', '12:00'));
  assert.throws(() => campusToISO('2026-03-08', '02:30'));
  assert.throws(() => campusToISO('2026-11-01', '01:30'));
  assert.throws(() => campusToISO('2026-11-14', '25:00'));
});
