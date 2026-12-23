import type { Workout } from './api';
import { calendarEvent } from './calendarEvent';

export const reminderLabel = 'Add calendar reminder';

export async function remind(workout: Workout): Promise<string> {
  const data = calendarEvent(workout);
  const filename = 'spotme-workout.ics';
  const file = new File([data], filename, { type: 'text/calendar;charset=utf-8' });
  if (/Android|iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'Add the event to your calendar to enable the alert.';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return '';
    }
  }
  const url = URL.createObjectURL(file);
  const download = document.createElement('a');
  download.href = url;
  download.download = filename;
  document.body.appendChild(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'Open the .ics file in your phone calendar and save the event to enable the alert.';
}
