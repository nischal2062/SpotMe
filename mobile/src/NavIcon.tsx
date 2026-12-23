import React from 'react';
import { Symbol, SymbolName } from './Symbol';

const names: Record<string, SymbolName> = { Today: 'spark', People: 'users', Plans: 'calendar', Activity: 'activity', Profile: 'profile' };
export default function NavIcon({ tab, color }: { tab: 'Today' | 'People' | 'Plans' | 'Activity' | 'Profile'; color: string }) {
  return <Symbol name={names[tab]} color={color} />;
}
