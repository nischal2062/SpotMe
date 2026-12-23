import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarEvent, reminderDate } from '../src/calendarEvent.ts';

const now = new Date('2026-11-14T18:00:00Z');

test('calendar export retains the instant and includes an alert', () => {
  const value = calendarEvent({
    id: 'workout-id', title: 'Lift, then run', location: 'Payne; front door',
    starts_at: '2026-11-14T17:00:00-06:00',
  }, now);
  assert.match(value, /DTSTART:20261114T230000Z\r\n/);
  assert.match(value, /SUMMARY:Lift\\, then run\r\n/);
  assert.match(value, /LOCATION:Payne\\; front door\r\n/);
  assert.match(value, /BEGIN:VALARM\r\nTRIGGER:-PT15M\r\nACTION:DISPLAY/);
});

test('workouts starting soon get an alert at start time', () => {
  const start = new Date('2026-11-14T18:05:00Z');
  assert.equal(reminderDate(start, now), start);
  assert.throws(() => reminderDate(now, now), /already started/);
});
