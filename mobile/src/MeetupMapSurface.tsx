import type { ReactNode } from 'react';
import type { MeetupSpot } from './api';
import type { Point } from './campusGeography';
import type { MeetupPins } from './api';

export type MeetupMapSurfaceProps = {
  height: number;
  width: number;
  focus: { spot: MeetupSpot } | null;
  fallback: ReactNode;
  markers: (project: (spot: MeetupSpot) => Point) => ReactNode;
  nativePins: MeetupPins;
  partnerName: string;
  selected: MeetupSpot | null;
  onSelect: (spot: MeetupSpot) => void;
  reducedMotion: boolean;
};

export default function MeetupMapSurface({ fallback }: MeetupMapSurfaceProps) {
  return fallback;
}
