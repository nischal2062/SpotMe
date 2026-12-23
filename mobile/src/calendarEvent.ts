type CalendarWorkout = { id: string; title: string; starts_at: string; location: string; duration_minutes?: number };

export const REMINDER_MS = 15 * 60 * 1000;

function dateStamp(date: Date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function textValue(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&');
}

function foldLine(line: string) {
  const encoder = new TextEncoder();
  const lines = [];
  let current = '';
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) {
      lines.push(current);
      current = ' ';
      size = 1;
    }
    current += character;
    size += bytes;
  }
  return [...lines, current].join('\r\n');
}

export function reminderDate(start: Date, now: Date) {
  if (!Number.isFinite(start.getTime()) || start <= now) throw new Error('This workout has already started.');
  const early = new Date(start.getTime() - REMINDER_MS);
  return early > now ? early : start;
}

export function calendarEvent(workout: CalendarWorkout, now = new Date()) {
  const start = new Date(workout.starts_at);
  const alert = reminderDate(start, now);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SpotMe//Workout Plans//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${textValue(workout.id)}@spotme`, `DTSTAMP:${dateStamp(now)}`, `DTSTART:${dateStamp(start)}`,
    `DURATION:PT${workout.duration_minutes || 60}M`, `SUMMARY:${textValue(workout.title)}`, `LOCATION:${textValue(workout.location)}`,
    'BEGIN:VALARM', alert === start ? 'TRIGGER:PT0S' : 'TRIGGER:-PT15M',
    'ACTION:DISPLAY', 'DESCRIPTION:SpotMe workout', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].map(foldLine).join('\r\n') + '\r\n';
}
