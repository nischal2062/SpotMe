import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { Avatar, Button, s } from './ui';
import { TRAIL_PHOTO } from './TrailBackdrop';
import type { Connection, Workout } from './api';

export default function TodayHero({ wide, workout, partners, onPlan, onPlans, onPeople }: {
  wide: boolean; workout?: Workout; partners: Connection[]; onPlan: () => void; onPlans: () => void; onPeople: () => void;
}) {
  return <ImageBackground source={TRAIL_PHOTO} resizeMode="cover" style={{ backgroundColor: '#243F31', borderRadius: 30, overflow: 'hidden' }}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,26,19,.65)' }]} />
    <View style={{ padding: wide ? 32 : 24, gap: 20 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View style={{ flex: 1, gap: 14 }}>
        <Text style={[s.eyebrow, { color: '#F2F5E9' }]}>{workout ? 'ON YOUR CALENDAR' : 'YOUR NEXT WORKOUT'}</Text>
        <Text style={{ fontSize: wide ? 42 : 33, lineHeight: wide ? 46 : 38, fontWeight: '800', letterSpacing: -1.5, color: '#FFFFFF' }}>
          {workout ? workout.title : 'Got a gap?\nGet a workout buddy.'}
        </Text>
        <Text style={{ color: '#F2F5E9', fontSize: 14, lineHeight: 22 }}>
          {workout ? `With ${workout.partner_name} · ${new Date(workout.starts_at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })} CT`
            : partners.length ? 'Your people are here. Pick a time and make it happen.' : 'Find someone on campus who fits your routine.'}
        </Text>
        <View style={{ alignSelf: 'flex-start' }}><Button label={workout ? 'View my workout ↗' : partners.length ? 'Make a plan ↗' : 'Find my people ↗'}
          onPress={workout ? onPlans : partners.length ? onPlan : onPeople} /></View>
      </View>
    </View>
    {!!partners.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.25)', paddingTop: 16 }}>
      <View style={{ flexDirection: 'row' }}>{partners.slice(0, 3).map((connection, index) => <View key={connection.id} style={{ marginLeft: index ? -8 : 0 }}>
        <Avatar name={connection.partner.name} index={index} size={34} />
      </View>)}</View>
      <Text style={{ flex: 1, minWidth: 80, color: '#FFFFFF', fontSize: 12 }}>{partners.map(p => p.partner.name.split(' ')[0]).slice(0, 3).join(' + ')} · your crew</Text>
      <Button label="See crew" secondary onPress={onPlan} />
    </View>}
    </View>
  </ImageBackground>;
}
