import React from 'react';
import { View } from 'react-native';
import { Text } from './Typography';
import type { Workout } from './api';
import { Button, C, s } from './ui';
import NavIcon from './NavIcon';
import { ActivityIcon } from './Symbol';

export default function UpcomingActivity({ workout, at, wide, onOpen }: {
  workout: Workout; at: number; wide: boolean; onOpen: () => void;
}) {
  const minutes = Math.ceil((Date.parse(workout.starts_at) - at) / 60000);
  const status = minutes <= 0 ? 'Started' : minutes <= 60 ? `In ${minutes} min` : 'Next activity';
  const date = new Date(workout.starts_at).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago',
  });
  return <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: C.accent, gap: 12 }]}>
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <View style={s.row}><NavIcon tab="Plans" color={C.accent} /><Text style={[s.eyebrow, { color: C.accent }]}>{status.toUpperCase()}</Text></View>
      <Text style={{ fontSize: 12, color: C.muted }}>{workout.duration_minutes ?? 60} min</Text>
    </View>
    <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: 14 }}>
      <View style={{ flex: wide ? 1 : undefined, gap: 5 }}>
        <View style={s.row}><ActivityIcon activity={workout.title} color={C.accent} size={26} /><Text style={[s.title, { flex: 1 }]}>{workout.title}</Text></View>
        <Text style={s.label}>With {workout.partner_name}</Text>
        <Text style={s.body}>{date} CT</Text>
        <Text style={s.body}>{workout.location}</Text>
      </View>
      <Button label="View plan" secondary onPress={onOpen} />
    </View>
  </View>;
}
