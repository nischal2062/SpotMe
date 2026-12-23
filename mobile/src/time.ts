// Workout dates are entered in campus time, regardless of the device timezone.
export function campusParts(date: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (key: string) => parts.find(part => part.type === key)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

export function campusToISO(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error('Enter a date as YYYY-MM-DD and a time as HH:MM (24-hour).');
  }
  const base = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(base)) throw new Error('Please enter a valid date.');
  // Chicago observes UTC−6 in standard time and UTC−5 in daylight time.
  // Round-tripping rejects nonexistent dates and the DST spring gap.
  const candidates = [5, 6].map(offset => new Date(base + offset * 3600000)).filter(candidate => {
    const local = campusParts(candidate); return local.date === date && local.time === time;
  });
  if (!candidates.length) throw new Error('That local date or time does not exist. Please choose another time.');
  if (candidates.length > 1) throw new Error('That time occurs twice when daylight saving ends. Please choose a time outside that repeated hour.');
  return candidates[0].toISOString();
}
