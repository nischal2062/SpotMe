import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from './Typography';
import { ActivityEntry, Workout, request } from './api';
import { Button, C, Chip, Empty, Field, s } from './ui';
import { ActivityIcon } from './Symbol';

export default function ActivityScreen({ entries, workouts, token, busy, execute, onSaved }: {
  entries: ActivityEntry[]; workouts: Workout[]; token: string; busy: boolean;
  execute: (task: () => Promise<void>) => Promise<void>; onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [effort, setEffort] = useState(5);
  const [activity, setActivity] = useState('Strength training');
  const eligible = workouts.filter(w => w.checked_in && Date.parse(w.starts_at) <= Date.now());
  function edit(workout: Workout) {
    const entry = entries.find(item => item.workout_id === workout.id);
    setEditing(workout.id); setMinutes(entry ? String(entry.minutes) : '');
    setDistance(entry?.distance_km == null ? '' : String(entry.distance_km));
    setEffort(entry?.effort ?? 5); setActivity(entry?.activity ?? 'Strength training');
  }
  return <View style={{ gap: 16 }}>
    <View style={s.card}>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {[{ value: entries.length, label: 'Activities' },
          { value: entries.reduce((sum, entry) => sum + entry.minutes, 0), label: 'Minutes' },
          { value: Math.round(entries.reduce((sum, entry) => sum + (entry.distance_km ?? 0), 0) * 10) / 10, label: 'km' }]
          .map(stat => <View key={stat.label} style={{ flex: 1, minWidth: 64, gap: 4 }}>
            <Text style={{ fontSize: 34, fontWeight: '500', color: C.ink }}>{stat.value}</Text><Text style={s.body}>{stat.label}</Text>
          </View>)}
      </View><Text style={{ fontSize: 11, color: C.muted }}>Manual entries · Private</Text>
    </View>
    {eligible.map(workout => {
      const entry = entries.find(item => item.workout_id === workout.id);
      return <View key={workout.id} style={s.card}>
        <Text style={s.eyebrow}>{new Date(workout.starts_at).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })}</Text>
        <View style={s.row}><ActivityIcon activity={entry?.activity || workout.title} color={C.accent} /><Text style={[s.title, { flex: 1 }]}>{workout.title}</Text></View><Text style={s.body}>With {workout.partner_name}</Text>
        {editing !== workout.id ? <>
          {entry && <Text style={s.body}>{entry.activity} · {entry.minutes} min{entry.distance_km == null ? '' : ` · ${entry.distance_km} km`} · effort {entry.effort}/10</Text>}
          <Button label={entry ? 'Edit' : 'Log activity'} secondary onPress={() => edit(workout)} />
        </> : <>
          <View style={s.wrap}>{['Strength training', 'Running', 'Walking', 'Cycling', 'Swimming', 'Dance', 'Yoga', 'Group fitness', 'Pickup sports'].map(type =>
            <Chip key={type} selected={activity === type} onPress={() => setActivity(type)}>{type}</Chip>)}</View>
          <Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="numeric" />
          <Field label="Distance · km (optional)" value={distance} onChangeText={setDistance} keyboardType="numeric" />
          <Text style={s.label}>Effort · {effort}/10</Text>
          <View style={s.wrap}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => <Chip key={value} selected={effort === value} onPress={() => setEffort(value)}>{value}</Chip>)}</View>
          <Button label="Save activity" busy={busy} disabled={!/^\d+$/.test(minutes) || Number(minutes) < 1 || Number(minutes) > 1440 ||
            (distance !== '' && (!Number.isFinite(Number(distance)) || Number(distance) < 0 || Number(distance) > 500))}
            onPress={() => execute(async () => {
              await request(`/sessions/${workout.id}/activity`, token, 'PUT', { activity, minutes: Number(minutes), distance_km: distance.trim() ? Number(distance) : null, effort });
              await onSaved(); setEditing(null);
            })} />
          <Button label="Cancel" secondary disabled={busy} onPress={() => setEditing(null)} />
        </>}
      </View>;
    })}
    {!eligible.length && <Empty title="No activities yet" description="Check in, then log an activity." />}
  </View>;
}
