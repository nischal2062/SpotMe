import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import { PhotoCredit } from './Credits';
import { Text } from './Typography';
import { request, Workout } from './api';
import { Avatar, Button, C, Chip, Details, Field, s } from './ui';
import { SPOTS } from './campusGeography';
import { campusParts, campusToISO } from './time';
import UpcomingActivity from './UpcomingActivity';
import { ActivityIcon, Symbol } from './Symbol';

type Intent = {
  id: string; mode: 'now' | 'planned'; activity: string; spot: string; minutes: number;
  starts_at: string; expires_at: string; status: 'waiting' | 'matched' | 'expired';
  location: string; person: { name: string }; partner?: { name: string }; workout_id?: string; connection_id?: string;
};
type Lobby = { mine: Intent | null; openings: Intent[]; server_time: string };
const ACTIVITIES = [
  ['Strength training', 'Lift'], ['Running', 'Run'], ['Walking', 'Walk'],
  ['Cycling', 'Ride'], ['Swimming', 'Swim'], ['Yoga', 'Yoga'],
  ['Dance', 'Dance'], ['Pickup sports', 'Sports'], ['Group fitness', 'Fitness'],
];
const timeLabel = (value: string) => new Date(value).toLocaleString('en-US', {
  weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago',
});

export default function SpotScreen({ token, wide, demo, next, peopleMet, onPlans, onViewPlan, onMatched }: {
  token: string; wide: boolean; demo: boolean; next?: Workout; peopleMet: number;
  onPlans: () => void; onViewPlan: (workout: Workout) => void; onMatched: (connectionId?: string) => Promise<void>;
}) {
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [mode, setMode] = useState<'now' | 'planned'>('now');
  const [activity, setActivity] = useState('Strength training');
  const [spot, setSpot] = useState('payne');
  const [minutes, setMinutes] = useState(45);
  const initialTime = new Date(Date.now() + 4 * 3600000);
  initialTime.setMinutes(0, 0, 0);
  const initial = campusParts(initialTime);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const suggestedTimes = [4, 5, 6, 7].map(hours => {
    const value = new Date(Date.now() + hours * 3600000);
    value.setMinutes(0, 0, 0);
    return { value, ...campusParts(value) };
  });
  const [filter, setFilter] = useState('All');
  const [busy, setBusy] = useState(false);
  const [moreActivities, setMoreActivities] = useState(false);
  const [customTime, setCustomTime] = useState(false);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const matched = useRef('');
  const matchedCallback = useRef(onMatched);
  matchedCallback.current = onMatched;
  const refresh = useCallback(async () => {
    const value = await request<Lobby>('/spot', token);
    setLobby(value); setConnected(true); setClock(Date.parse(value.server_time));
    if (value.mine?.status === 'matched' && value.mine.workout_id !== matched.current) {
      matched.current = value.mine.workout_id || '';
      await matchedCallback.current(value.mine.connection_id);
    }
  }, [token]);
  useEffect(() => {
    let active = true;
    const poll = async () => { if (active && AppState.currentState !== 'background') {
      try { await refresh(); } catch { if (active) setConnected(false); }
    } };
    void poll();
    const timer = setInterval(poll, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [refresh]);
  async function search(opening?: Intent) {
    setBusy(true); setError('');
    try {
      await request('/spot', token, 'POST', opening ? {
        mode: opening.mode, activity: opening.activity, spot: opening.spot, minutes: opening.minutes,
        starts_at: opening.mode === 'planned' ? opening.starts_at : undefined, request_id: opening.id,
      } : { mode, activity, spot, minutes, starts_at: mode === 'planned' ? campusToISO(date, time) : undefined });
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  async function clear() {
    setBusy(true); setError('');
    try { await request('/spot', token, 'DELETE'); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  async function resetDemo() {
    setBusy(true); setError('');
    try { await request('/spot/demo-reset', token, 'POST'); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  const mine = lobby?.mine;
  const hasSearch = mine && mine.status !== 'expired';
  const openings = (lobby?.openings || []).filter(item => item.mode === mode && (filter === 'All' || item.activity === filter));
  const count = (lobby?.openings || []).filter(item => item.mode === 'now').length;
  const remaining = mine ? Math.max(0, Math.ceil((Date.parse(mine.expires_at) - clock) / 60000)) : 0;
  function chooseActivity(value: string) {
    setActivity(value);
    if (spot === 'longleaf-trace' && !['Walking', 'Running'].includes(value)) setSpot('payne');
  }
  return <View style={{ gap: 24 }}>
    <View style={{ gap: 8 }}>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Text style={[s.eyebrow, { color: C.accent }]}>SOUTHERN MISS</Text>
        <View style={s.row}><View style={{ height: 6, width: 6, borderRadius: 4, backgroundColor: connected ? C.orange : C.line }} /><Text style={{ color: C.muted, fontSize: 11 }}>{!connected ? 'Connecting…' : demo ? 'Demo' : 'Live'}</Text></View>
      </View>
      <Text style={{ fontSize: wide ? 48 : 34, lineHeight: wide ? 57 : 43, fontWeight: '500', letterSpacing: -1.4, color: C.ink }}>Find a match</Text>
    </View>
    {next && <UpcomingActivity workout={next} at={clock} wide={wide} onOpen={() => onViewPlan(next)} />}
    <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'stretch', gap: 24 }}>
      <View style={[s.card, { flex: wide ? 1.55 : undefined, padding: wide ? 30 : 20, gap: wide ? 22 : 16 }]}>
        <View style={{ flexDirection: 'row', backgroundColor: C.paper, borderRadius: 14, padding: 5, gap: 4 }}>
          {(['now', 'planned'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: mode === value }} onPress={() => { setMode(value); setError(''); }}
            style={{ flex: 1, flexDirection: 'row', gap: 8, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: mode === value ? C.white : 'transparent' }}>
            <Symbol name={value === 'now' ? 'bolt' : 'clock'} size={18} color={mode === value ? C.accent : C.muted} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: mode === value ? C.accent : C.muted }}>{value === 'now' ? 'Match now' : 'Plan ahead'}</Text>
          </Pressable>)}
        </View>
        {!!error && hasSearch && <Text accessibilityRole="alert" style={{ color: '#A12716', fontSize: 14, lineHeight: 21 }}>{error}</Text>}
        {hasSearch ? mine.status === 'matched' ? <View accessibilityLiveRegion="polite" style={{ gap: 16 }}>
          <Text style={[s.eyebrow, { color: C.accent }]}>MATCHED ✓</Text>
          <View style={s.row}><Avatar name={mine.partner?.name || 'Student'} /><View style={{ flex: 1 }}><Text style={s.title}>Meet {mine.partner?.name}</Text><Text style={s.body}>{mine.activity} · {mine.minutes} min</Text></View></View>
          <Text style={s.body}>{mine.location} · {mine.mode === 'now' ? 'Ready now' : timeLabel(mine.starts_at) + ' CT'}</Text>
          <Button label="View meetup" onPress={onPlans} />
          <Button label="Find another match" secondary disabled={busy} onPress={clear} />
          <Text style={{ color: C.muted, fontSize: 12 }}>Check in together to unlock profiles.</Text>
        </View> : <View accessibilityLiveRegion="polite" style={{ gap: 18 }}>
          <View style={s.row}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><ActivityIcon activity={mine.activity} color={C.accent} size={26} /></View><View style={{ flex: 1 }}><Text style={s.title}>Finding a match…</Text><Text style={s.body}>{mine.activity} · {mine.minutes} min</Text></View></View>
          <Text style={s.body}>{mine.location} · {mine.mode === 'now' ? 'Ready now' : timeLabel(mine.starts_at) + ' CT'}</Text>
          <View style={{ padding: 16, borderRadius: 14, backgroundColor: C.paper }}><Text style={s.label}>{remaining} min remaining</Text></View>
          <Button label="Cancel search" secondary disabled={busy} onPress={clear} />
        </View> : <>
          <View style={{ gap: 12 }}><Text style={s.label}>Pick an activity</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ACTIVITIES.slice(0, moreActivities ? 9 : 6).map(([name, short]) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: activity === name }} onPress={() => chooseActivity(name)}
              style={{ width: '30%', flexGrow: 1, alignItems: 'center', gap: 10, paddingVertical: 16, borderRadius: 16, borderWidth: 1, borderColor: activity === name ? C.accent : C.line, backgroundColor: activity === name ? C.pale : C.white }}>
              <ActivityIcon activity={name} color={activity === name ? C.accent : C.ink} size={30} /><Text style={{ fontSize: 12, fontWeight: '500', color: activity === name ? C.accent : C.ink }}>{short}</Text>
              {activity === name && <View style={{ position: 'absolute', top: 6, right: 6, borderRadius: 6, backgroundColor: C.accent }}><Symbol name="check" color={C.white} size={12} /></View>}
            </Pressable>)}</View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: moreActivities }} onPress={() => setMoreActivities(value => !value)} style={{ paddingVertical: 7 }}><Text style={{ fontSize: 12, fontWeight: '600', color: C.muted }}>{moreActivities ? 'Show less −' : 'More activities +'}</Text></Pressable>
          </View>
          <View style={{ gap: 10 }}><Text style={s.label}>Choose a spot</Text><View style={s.wrap}>{SPOTS.filter(item => item.group === 'Campus spots' || (item.id === 'longleaf-trace' && ['Walking', 'Running'].includes(activity))).map(item => <Chip key={item.id} selected={spot === item.id} onPress={() => setSpot(item.id)}>{item.name}</Chip>)}</View>{spot === 'longleaf-trace' && <Text style={{ fontSize: 12, color: C.muted }}>USM Gateway · W. 4th St.</Text>}</View>
          <View style={{ gap: 10 }}><Text style={s.label}>Set duration</Text><View style={s.wrap}>{[30, 45, 60, 90].map(value => <Chip key={value} selected={minutes === value} onPress={() => setMinutes(value)}>{value} min</Chip>)}</View></View>
          {mode === 'planned' && <View style={{ gap: 10 }}><Text style={s.label}>Pick a time</Text><View style={s.wrap}>{suggestedTimes.map(item => <Chip key={item.value.toISOString()} selected={date === item.date && time === item.time} onPress={() => { setDate(item.date); setTime(item.time); }}>{timeLabel(item.value.toISOString())}</Chip>)}</View><Pressable accessibilityRole="button" accessibilityState={{ expanded: customTime }} onPress={() => setCustomTime(value => !value)} style={{ minHeight: 40, justifyContent: 'center' }}><Text style={{ color: C.muted, fontSize: 12, fontWeight: '600' }}>{customTime ? 'Hide date & time −' : 'Set another time +'}</Text></Pressable>{customTime && <View style={s.row}><View style={{ flex: 1 }}><Field label="Date · YYYY-MM-DD" value={date} onChangeText={setDate} /></View><View style={{ flex: 1 }}><Field label="Time · 24-hour" value={time} onChangeText={setTime} /></View></View>}<Text style={{ fontSize: 12, color: C.muted }}>3+ hours ahead · Next 7 days · CT</Text></View>}
          {!!error && <Text accessibilityRole="alert" style={{ color: '#A12716', fontSize: 14, lineHeight: 21 }}>{error}</Text>}
          <Button label={mode === 'now' ? 'Match now' : 'Schedule match'} busy={busy} disabled={!connected} onPress={() => search()} />
          <Text style={{ color: C.muted, fontSize: 12 }}>{mode === 'now' ? 'Search for 15 min' : 'Match closes 3 hours before start'}</Text>
        </>}
      </View>
      {wide && <View style={{ flex: 1, gap: 18 }}>
        <ImageBackground source={require('../assets/nepal-forest.jpg')} resizeMode="cover" style={{ height: wide ? 270 : 190, borderRadius: 22, overflow: 'hidden', backgroundColor: C.ink }}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(32,30,26,.45)' }]} />
          <View style={{ padding: 24, flex: 1, justifyContent: 'space-between' }}>
            <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '700', letterSpacing: 2 }}>NEPAL</Text>
            <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '700' }}>Annapurna trails</Text>
          </View>
        </ImageBackground>
        <View style={[s.card, { gap: 14 }]}>
          <View style={{ flexDirection: 'row', gap: 20 }}>{[{ value: peopleMet, label: 'People met' }, { value: count, label: demo ? 'Open · demo' : 'Open now' }].map(stat => <View key={stat.label} style={{ flex: 1, gap: 4 }}><Text style={{ color: C.ink, fontSize: 32, fontWeight: '500' }}>{stat.value}</Text><Text style={s.body}>{stat.label}</Text></View>)}</View>
        </View>
      </View>}
    </View>
    <View style={{ gap: 16 }}>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}><Text style={s.title}>{mode === 'now' ? 'Join an activity' : 'Join a plan'}</Text><Chip>{openings.length} open{demo ? ' · demo' : ''}</Chip></View>
      <View style={s.wrap}>{['All', 'Running', 'Strength training', 'Walking', 'Yoga'].map(value => <Chip key={value} selected={filter === value} onPress={() => setFilter(value)}>{value}</Chip>)}</View>
      {openings.length ? <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: 14 }}>{openings.map((item, index) => <View key={item.id} style={[s.card, { flexGrow: 1, width: wide ? '31%' : '100%', gap: 14 }]}>
        <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={[s.eyebrow, { color: C.accent }]}>{item.mode === 'now' ? '● READY NOW' : timeLabel(item.starts_at).toUpperCase() + ' CT'}</Text><Text style={{ fontSize: 12, color: C.muted }}>{item.minutes} min</Text></View>
        <View style={s.row}><ActivityIcon activity={item.activity} color={C.accent} size={26} /><Text style={[s.title, { flex: 1 }]}>{item.activity}</Text></View><Text style={s.body}>{item.location}</Text>
        <View style={s.row}><Avatar name={item.person.name} index={index} size={34} /><Text style={s.label}>{item.person.name}{demo ? ' · demo' : ''}</Text></View>
        <Button label={hasSearch ? 'Search active' : 'Join'} secondary disabled={busy || !!hasSearch || !connected} onPress={() => search(item)} />
      </View>)}</View> : <View style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}><Text style={{ fontSize: 30, color: C.muted }}>↗</Text><View style={{ flex: 1, gap: 5 }}><Text style={s.label}>No open spots</Text><Text style={s.body}>Start a search above.</Text></View></View>}
      <Details label="How matching works"><Text style={s.body}>Match on activity, place, and time. New people come first. Check in together to unlock profiles.</Text><Text style={s.body}>Use public meetup spots. Updates appear while the app is open.</Text></Details>
      {demo && <View style={{ alignSelf: 'flex-start' }}><Button label="Reset demo searches ↻" secondary disabled={busy} onPress={resetDemo} /></View>}
    </View>
    {!wide && <ImageBackground source={require('../assets/nepal-forest.jpg')} resizeMode="cover" style={{ height: 160, borderRadius: 20, overflow: 'hidden', backgroundColor: C.ink }}><View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(32,30,26,.5)' }]} /><View style={{ padding: 22, flex: 1, justifyContent: 'flex-end', gap: 6 }}><Text style={{ color: '#FFF', fontWeight: '700', fontSize: 18 }}>Trail inspiration / Nepal</Text><Text style={{ color: '#FFF', fontSize: 12 }}>Annapurna Conservation Area</Text></View></ImageBackground>}
    <PhotoCredit photo="forest" />
  </View>;
}
