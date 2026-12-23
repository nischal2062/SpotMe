import type { Workout } from './api';

export function nextActivity(workouts: Workout[], at: number): Workout | undefined {
  return workouts.filter(workout => !workout.checked_in &&
    Date.parse(workout.starts_at) + (workout.duration_minutes ?? 60) * 60000 > at)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
}
