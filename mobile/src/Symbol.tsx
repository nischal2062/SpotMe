import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

// One optical grid, rounded terminals, and a single stroke weight throughout.
const symbols = {
  spark: <Path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />,
  users: <><Circle cx="8" cy="7" r="3" /><Path d="M2.5 21v-3a5.5 5.5 0 0 1 11 0v3M16 4a3 3 0 0 1 0 6M17 13a5.5 5.5 0 0 1 4.5 5.4V21" /></>,
  profile: <><Circle cx="12" cy="7" r="3.5" /><Path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" /></>,
  calendar: <><Rect x="3" y="5" width="18" height="16" rx="3" /><Path d="M7 3v4M17 3v4M3 11h18" /></>,
  activity: <Path d="M2 12h4l3-8 5 16 3-8h5" />,
  bolt: <Path d="M13.5 2.5 4 13h7l-.5 8.5L20 11h-7l.5-8.5Z" />,
  clock: <><Circle cx="12" cy="12" r="9" /><Path d="M12 7v5l3.5 2" /></>,
  check: <Path d="m5 12 4.5 4.5L19 7" />,
  pin: <><Path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" /><Circle cx="12" cy="10" r="2.3" /></>,
  chevron: <Path d="m9 5 7 7-7 7" />,
};
export type SymbolName = keyof typeof symbols;
export function Symbol({ name, size = 24, color = '#242424' }: { name: SymbolName; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" accessible={Platform.OS === 'web' ? undefined : false} aria-hidden={true} focusable={false}>{symbols[name]}</Svg>;
}
const activities: Record<string, React.ReactNode> = {
  'Strength training': <G transform="rotate(-28 12 12)"><Rect x="4" y="6.5" width="4" height="11" rx="1.3" /><Rect x="16" y="6.5" width="4" height="11" rx="1.3" /><Path d="M8 12h8M2 9.5v5M22 9.5v5" /></G>,
  Running: <><Circle cx="15" cy="4.5" r="1.8" /><Path d="m5 11 4-3.5 3 1M12 8.5l3.5 3 4-.5M12 8.5l-2 5 4 2.5 1 5M10 13.5l-3 5-4 .5" /></>,
  Walking: <><Circle cx="13" cy="4" r="1.8" /><Path d="m12 8-1 5 3.5 3 1 5M11 13l-3 8M11.5 9l-3 3H5M12.5 8.5l3 3L19 12" /></>,
  Cycling: <><Circle cx="5.5" cy="16.5" r="4" /><Circle cx="18.5" cy="16.5" r="4" /><Path d="m5.5 16.5 4-8 5.5 8H5.5M9.5 8.5h7M8 6h4M15.5 4h2l3 12.5" /></>,
  Swimming: <><Circle cx="17" cy="6.5" r="2" /><Path d="m4 11 5-6 5 4-4 3M2 16c2-2 3-2 5 0s3 2 5 0 3-2 5 0 3 2 5 0M2 21c2-2 3-2 5 0s3 2 5 0 3-2 5 0 3 2 5 0" /></>,
  Yoga: <><Circle cx="12" cy="4.5" r="2" /><Path d="M12 9v5M8.5 10 5 14H2M15.5 10l3.5 4h3M12 14l-7 4 7 3 7-3-7-4ZM8 19l8-2" /></>,
  Dance: <><Circle cx="13" cy="4" r="1.8" /><Path d="m12 8-5-2-3-3M12 8l5 2 4-4M12 8l-2 6 6 2 3 5M10 14l-4 3-3 4" /></>,
  'Pickup sports': <><Circle cx="12" cy="12" r="9" /><Path d="M3 12h18M12 3v18M5.5 5.5a9 9 0 0 1 0 13M18.5 5.5a9 9 0 0 0 0 13" /></>,
  'Group fitness': <><Circle cx="7" cy="5" r="1.8" /><Circle cx="17" cy="5" r="1.8" /><Path d="m2 9 5 2 5-2 5 2 5-2M7 11v5m0 0-3 5m3-5 3 5M17 11v5m0 0-3 5m3-5 3 5" /></>,
};
export function ActivityIcon({ activity, size = 30, color = '#242424' }: { activity: string; size?: number; color?: string }) {
  const shape = activities[activity];
  if (!shape) return <Symbol name="activity" size={size} color={color} />;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" accessible={Platform.OS === 'web' ? undefined : false} aria-hidden={true} focusable={false}>{shape}</Svg>;
}
