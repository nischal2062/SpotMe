import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { Workout } from './api';
import { campusParts } from './time';
import { Button, C, s } from './ui';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);

type Props = {
  month: string;
  selected: string | null;
  today: string;
  workouts: Workout[];
  onMonth: (month: string) => void;
  onSelect: (day: string) => void;
};

export default function PlanCalendar({ month, selected, today, workouts, onMonth, onSelect }: Props) {
  const first = new Date(`${month}-01T12:00:00Z`);
  const year = first.getUTCFullYear();
  const index = first.getUTCMonth();
  const offset = first.getUTCDay();
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((offset + days) / 7) * 7;
  const counts = new Map<string, number>();
  for (const workout of workouts) {
    const key = campusParts(new Date(workout.starts_at)).date;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const shift = (amount: number) => onMonth(dateKey(new Date(Date.UTC(year, index + amount, 1))).slice(0, 7));

  return <View style={[s.card, { padding: 16 }]}>
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
      <Text accessibilityRole="header" style={s.title}>{monthName.format(first)}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => shift(-1)} style={st.arrow}><Text style={st.arrowText}>‹</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => shift(1)} style={st.arrow}><Text style={st.arrowText}>›</Text></Pressable>
      </View>
    </View>
    <View style={st.row}>{WEEKDAYS.map(day => <Text key={day} style={st.weekday}>{day}</Text>)}</View>
    {Array.from({ length: totalCells / 7 }, (_, row) => <View key={row} style={st.row}>
      {Array.from({ length: 7 }, (_, col) => {
        const day = row * 7 + col - offset + 1;
        if (day < 1 || day > days) return <View key={col} style={st.cell} />;
        const date = new Date(Date.UTC(year, index, day, 12));
        const key = dateKey(date);
        const count = counts.get(key) ?? 0;
        const active = selected === key;
        return <Pressable key={col} accessibilityRole="button"
          accessibilityLabel={`${dayName.format(date)}${key === today ? ', today' : ''}${count ? `, ${count} ${count === 1 ? 'plan' : 'plans'}` : ''}`}
          accessibilityState={{ selected: active }} onPress={() => onSelect(key)}
          style={[st.cell, key === today && { borderColor: C.line }, active && { backgroundColor: C.pale, borderColor: '#777' }]}>
          <Text style={{ color: C.ink, fontWeight: active || key === today ? '700' : '400' }}>{day}</Text>
          {!!count && <View style={[st.marker, { backgroundColor: C.accent }]} />}
        </Pressable>;
      })}
    </View>)}
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
      <Text style={s.body}>• Planned · CT</Text>
      <Button label="Today" secondary onPress={() => { onMonth(today.slice(0, 7)); onSelect(today); }} />
    </View>
  </View>;
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  weekday: { flex: 1, textAlign: 'center', color: C.muted, fontSize: 11 },
  cell: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  marker: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2 },
  arrow: { width: 42, height: 42, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.54)' },
  arrowText: { fontSize: 26, color: C.ink, lineHeight: 30 },
});
