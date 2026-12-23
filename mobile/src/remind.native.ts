import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Workout } from './api';
import { reminderDate } from './calendarEvent';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export const reminderLabel = 'Remind me on this phone';

export async function remind(workout: Workout): Promise<string> {
  const start = new Date(workout.starts_at);
  reminderDate(start, new Date());
  const channelId = Platform.OS === 'android' ? 'workout-reminders' : undefined;
  if (channelId) {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Workout reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const allowed = (permission: Notifications.NotificationPermissionsStatus) => permission.granted ||
    permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  const previous = await Notifications.getPermissionsAsync();
  if (!allowed(previous) && !allowed(await Notifications.requestPermissionsAsync())) {
    throw new Error('Allow SpotMe notifications in your phone settings to set reminders.');
  }
  const identifier = `spotme-workout-${workout.id}`;
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  if (existing.some(item => item.identifier === identifier)) return 'This phone already has a reminder for that workout.';
  const alarm = reminderDate(start, new Date());
  await Notifications.scheduleNotificationAsync({
    identifier, content: { title: workout.title, body: workout.location, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alarm, ...(channelId ? { channelId } : {}) },
  });
  return alarm === start ? 'Reminder set for the start of your workout.' : 'Reminder set for 15 minutes before your workout.';
}
