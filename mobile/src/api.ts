import { Platform } from 'react-native';
import type { MeetupSpot } from './campusGeography';
export type { MeetupSpot } from './campusGeography';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000')).replace(/\/$/, '');

export type Slot = { day: number; start: number; end: number };
export type SocialPlatform = 'instagram' | 'strava' | 'tiktok';
export type SocialLinks = Partial<Record<SocialPlatform, string>>;
export type Person = {
  id: string; name: string; bio: string; experience: string; goals: string[]; gym: string; is_demo: boolean;
  major: string; classification: string; activities: string[]; socials?: SocialLinks;
  profile_unlocked?: boolean;
};
export type Profile = Person & { email: string; discoverable: boolean; availability: Slot[]; socials: SocialLinks };
export type Match = { profile: Person; score: number; overlap_minutes: number; shared_goals: string[]; shared_activities: string[] };
export type Connection = { id: string; status: string; incoming: boolean; partner: Person };
export type MarkerAvatar = 'woman' | 'man' | 'neutral';
export type MeetupPin = { spot: MeetupSpot; avatar: MarkerAvatar };
export type MeetupPins = { yours: MeetupPin | null; partner: MeetupPin | null };
export type Workout = { id: string; connection_id: string; title: string; location: string; starts_at: string; checked_in: boolean; partner_name: string; duration_minutes?: number };
export type ActivityEntry = {
  workout_id: string; title: string; starts_at: string; activity: string;
  minutes: number; distance_km: number | null; effort: number;
};
export type ProfileInput = Pick<Profile, 'name' | 'bio' | 'experience' | 'goals' | 'gym' | 'discoverable' | 'availability' | 'major' | 'classification' | 'activities' | 'socials'>;

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function request<T>(path: string, token = '', method = 'GET', body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method, signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json();
    if (!response.ok) {
      const detail = typeof data.detail === 'string' ? data.detail :
        Array.isArray(data.detail) ? data.detail.map((item: { msg: string }) => item.msg).join('. ') : 'Something went wrong. Please try again.';
      throw new ApiError(detail, response.status);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error(`Could not reach SpotMe. Check that your API is running at ${API_URL}, then try again.`);
  } finally { clearTimeout(timeout); }
}

export type Mood = 'ready' | 'low_energy' | 'rest';
export type Progress = {
  streak_days: number; promises_kept: number; today_mood: Mood | null; checked_in_today: boolean;
  week: { date: string; label: string; active: boolean; today: boolean; future: boolean }[];
};
