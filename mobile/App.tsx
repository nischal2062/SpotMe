import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './src/Typography';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityEntry, ApiError, API_URL, Connection, Match, Mood, Person, Profile, ProfileInput, Progress, request, Workout } from './src/api';
import { Avatar, Button, C, Chip, Details, Empty, Field, elevation, s } from './src/ui';
import ProfileEditor, { SOCIALS } from './src/ProfileEditor';
import { campusParts, campusToISO } from './src/time';
import { ICEBREAKERS, randomIcebreaker } from './src/icebreakers';
import Theme from './src/Theme';
import CampusMap from './src/CampusMap';
import NavIcon from './src/NavIcon';
import PlanCalendar from './src/PlanCalendar';
import { remind, reminderLabel } from './src/remind';
import AuthLanding from './src/AuthLanding';
import SpotScreen from './src/SpotScreen';
import ActivityScreen from './src/ActivityScreen';
import { nextActivity } from './src/activitySchedule';
import { FONT_FAMILY } from './src/Typography';
import { useFonts } from 'expo-font';
import { ActivityIcon } from './src/Symbol';
import Credits from './src/Credits';

type Tab = 'Today' | 'People' | 'Plans' | 'Activity' | 'Profile';
type Sheet = 'profile' | 'progress' | 'icebreaker' | 'credits' | null;
const TABS: Tab[] = ['Today', 'People', 'Plans', 'Activity', 'Profile'];
const PEOPLE_VIEWS = ['For you', 'Partners', 'Incoming', 'Outgoing'] as const;
type PeopleView = typeof PEOPLE_VIEWS[number];
const MOODS: { key: Mood; emoji: string; title: string; reply: string }[] = [
  { key: 'ready', emoji: '⚡', title: 'Ready', reply: 'Let’s make that next workout happen.' },
  { key: 'low_energy', emoji: '🫧', title: 'Low energy', reply: 'A lighter session still counts.' },
  { key: 'rest', emoji: '🌿', title: 'Rest day', reply: 'Rest counts, too. See you tomorrow 🌿' },
];
const dateLabel = (value: string) => new Date(value).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONT_FAMILY);
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white }}><ActivityIndicator color={C.accent} accessibilityLabel="Loading SpotMe" /></View>;
  return <SafeAreaProvider><SpotMe /></SafeAreaProvider>;
}

function SpotMe() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  const [meetupConnection, setMeetupConnection] = useState('');
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [activityEntries, setActivityEntries] = useState<ActivityEntry[]>([]);
  const [viewedProfile, setViewedProfile] = useState<Person | null>(null);
  const [tab, setTab] = useState<Tab>('Today');
  const [peopleView, setPeopleView] = useState<PeopleView>('For you');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState('');
  const [planning, setPlanning] = useState<Connection | null>(null);
  const [sessionTitle, setSessionTitle] = useState('Workout together');
  const [sessionLocation, setSessionLocation] = useState('Campus recreation center');
  const [sessionTime, setSessionTime] = useState('');
  const [sessionDate, setSessionDate] = useState('');
  const [iceIndex, setIceIndex] = useState(() => Math.floor(Math.random() * ICEBREAKERS.length));
  const [rotateIcebreakers, setRotateIcebreakers] = useState(true);
  const [meetupSpot, setMeetupSpot] = useState('');
  const [development, setDevelopment] = useState(false);
  const [apiStatus, setApiStatus] = useState<'checking' | 'ready' | 'offline'>('checking');
  const [history, setHistory] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const today = campusParts(new Date(clock)).date;
  const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const dashboardScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { dashboardScroll.current?.scrollTo({ y: 0, animated: false }); }, [tab]);
  useEffect(() => { const timer = setInterval(() => setClock(Date.now()), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { void checkServer(); }, []);
  useEffect(() => {
    if (!token || tab !== 'Plans' || sheet || planning || viewedProfile || !rotateIcebreakers) return;
    const timer = setTimeout(() => setIceIndex(randomIcebreaker(iceIndex)), 30000);
    return () => clearTimeout(timer);
  }, [token, tab, sheet, planning, rotateIcebreakers, iceIndex, viewedProfile]);

  async function checkServer() {
    setApiStatus('checking');
    try {
      const result = await request<{ development: boolean }>('/health');
      setDevelopment(result.development);
      setApiStatus('ready');
    } catch {
      setDevelopment(false);
      setApiStatus('offline');
    }
  }

  async function load(auth: string) {
    const person = await request<Profile>('/me', auth);
    const [nextMatches, nextConnections, nextWorkouts, nextProgress, entries] = await Promise.all([
      person.name && person.goals.length ? request<Match[]>('/matches', auth) : Promise.resolve([]),
      request<Connection[]>('/connections', auth), request<Workout[]>('/sessions', auth), request<Progress>('/me/progress', auth),
      request<ActivityEntry[]>('/me/activity', auth),
    ]);
    setProfile(person); setMatches(nextMatches); setConnections(nextConnections); setWorkouts(nextWorkouts); setProgress(nextProgress);
    setActivityEntries(entries);
    return person;
  }
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await task(); }
    catch (err) {
      if (err instanceof ApiError && err.status === 401) { setToken(''); setProfile(null); }
      setError(err instanceof Error ? err.message : 'Please try again.');
    } finally { setBusy(false); }
  }
  async function login(demo: boolean) {
    await run(async () => {
      const auth = await request<{ access_token: string }>(demo ? '/auth/demo' : '/auth/verify', '', 'POST', demo ? undefined : { email, code });
      const person = await load(auth.access_token); setToken(auth.access_token); setTab('Today');
      setPeopleView('For you'); setMeetupSpot(''); setSelectedDay(null); setDraftDay(null);
      setCalendarMonth(today.slice(0, 7)); setHistory(false);
      if (!person.name || !person.goals.length) setSheet('profile');
    });
  }
  const saveProfile = (value: ProfileInput) => run(async () => {
    await request('/me', token, 'PUT', value); await load(token); setSheet(null); setNotice('Profile saved');
  });
  const savePlan = (connection: Connection) => run(async () => {
    await request('/sessions', token, 'POST', {
      connection_id: connection.id, title: sessionTitle, location: sessionLocation,
      starts_at: campusToISO(sessionDate, sessionTime),
    });
    setPlanning(null);
    setMeetupSpot('');
    await load(token);
    setTab('Plans');
    setHistory(false);
    setCalendarMonth(sessionDate.slice(0, 7));
    setSelectedDay(sessionDate);
    setDraftDay(null);
    setNotice('Plan saved');
  });
  const plan = (connection: Connection, location = meetupSpot, preferredDay: string | null = null) => {
    const initial = campusParts(new Date(Date.now() + 4 * 3600000));
    const futureDraft = preferredDay && preferredDay > today;
    setSessionTime(futureDraft ? '17:00' : initial.time);
    setSessionDate(futureDraft ? preferredDay : initial.date);
    setSessionTitle('Workout together'); setSessionLocation(location || profile?.gym || 'Campus recreation center'); setPlanning(connection);
  };
  const closeSheet = () => { if (!busy) { setSheet(null);  setPlanning(null); setViewedProfile(null); setError(''); } };
  const viewPartner = (connection: Connection) => run(async () => {
    const person = await request<Person>(`/connections/${connection.id}/profile`, token);
    setViewedProfile(person);
  });
  const accepted = connections.filter(c => c.status === 'accepted');
  const pending = connections.filter(c => c.status === 'pending');
  const incoming = pending.filter(c => c.incoming);
  const outgoing = connections.filter(c => !c.incoming && c.status !== 'accepted');
  const people = peopleView === 'Partners' ? accepted : peopleView === 'Incoming' ? incoming : outgoing;
  const planAt = (location: string, partner?: Connection) => {
    setMeetupSpot(location);
    setDraftDay(null);
    if (partner) {
      plan(partner, location);
      return;
    }
    setTab('People');
    setPeopleView(accepted.length ? 'Partners' : 'For you');
    setNotice(accepted.length ? `Choose a partner to meet at ${location}.` : `Connect with a partner to plan a workout at ${location}.`);
  };
  const upcoming = workouts.filter(w => !w.checked_in && new Date(w.starts_at).getTime() + 10800000 >= clock);
  const shownWorkouts = selectedDay
    ? workouts.filter(workout => campusParts(new Date(workout.starts_at)).date === selectedDay)
    : history ? workouts.filter(workout => !upcoming.includes(workout)) : upcoming;
  const newPlan = () => { setTab('Today'); };
  const next = nextActivity(workouts, clock);
  const ice = ICEBREAKERS[iceIndex];
  const shuffle = () => setIceIndex(randomIcebreaker);
  const mood = MOODS.find(m => m.key === progress?.today_mood);
  const banner = <>{!!error && <View accessibilityRole="alert" style={[st.message, { backgroundColor: '#EEEEEE' }]}><Text style={{ color: C.ink, lineHeight: 21 }}>{error}</Text></View>}{!!notice && <View accessibilityLiveRegion="polite" style={st.message}><Text style={{ color: C.ink, lineHeight: 21 }}>{notice}</Text></View>}</>;
  const workoutAction = (workout: Workout) => {
    const start = new Date(workout.starts_at).getTime();
    const available = clock >= start - 1800000 && clock <= start + 10800000;
    return <Button label={workout.checked_in ? '✓ Checked in' : available ? 'Check in' : clock < start ? 'Check-in opens 30 min before' : 'Check-in closed'} disabled={busy || workout.checked_in || !available} onPress={() => run(async () => {
      await request(`/sessions/${workout.id}/check-in`, token, 'POST'); await load(token); setNotice('Checked in ✓');
    })} />;
  };
  const iceCard = <View style={[s.card, { backgroundColor: C.peach, borderColor: C.line, gap: 15 }]}>
    <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={s.label}>Icebreaker</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={rotateIcebreakers ? 'Pause icebreaker rotation' : 'Resume icebreaker rotation'}
        onPress={() => setRotateIcebreakers(value => !value)} style={st.roundButton}>
        <Text style={{ color: C.accent, fontSize: 17 }}>{rotateIcebreakers ? 'Ⅱ' : '▶'}</Text>
      </Pressable>
    </View>
    <Text style={{ fontSize: 22, color: C.ink, fontWeight: '600', lineHeight: 30, letterSpacing: -.5 }}>{ice.prompt}</Text>
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}><Pressable accessibilityRole="button" onPress={() => setSheet('icebreaker')} style={{ paddingVertical: 12 }}><Text style={{ fontSize: 13, color: C.accent, fontWeight: '600' }}>Keep talking</Text></Pressable><Button label="Shuffle ↻" secondary onPress={shuffle} /></View>
  </View>;

  if (!profile || !token) return <SafeAreaView edges={['top', 'left', 'right']} style={st.root}><Theme /><StatusBar barStyle="dark-content" />
    <AuthLanding wide={wide}>
      <View style={[s.card, { padding: 28, gap: 20 }]}><Text style={s.title}>Sign in</Text>
        {banner}
        {apiStatus === 'offline' && <View style={{ gap: 8 }}>
          <Text accessibilityRole="alert" style={s.label}>Server unavailable</Text>
          <Text style={s.body}>{API_URL.includes('127.0.0.1') || API_URL.includes('localhost')
            ? 'Start the API in a separate terminal, then try again.' : 'Check your connection and try again.'}</Text>
          <Button label="Retry" secondary onPress={checkServer} />
        </View>}
          <Field label="Campus email" value={email} keyboardType="email-address" onChangeText={value => { setEmail(value); setCodeSent(false); setDevCode(''); setCode(''); }} placeholder="you@usm.edu" />
          {codeSent && <><Field label="Enter code" value={code} onChangeText={setCode} keyboardType="numeric" />{!!devCode && <Text style={s.body}>Development code: {devCode} · No email sent.</Text>}</>}
          <Button label={codeSent ? 'Sign in' : 'Send code'} busy={busy} disabled={apiStatus !== 'ready' || !email.trim() || (codeSent && !/^\d{6}$/.test(code))} onPress={() => codeSent ? login(false) : run(async () => {
            const result = await request<{ development_code?: string }>('/auth/request-code', '', 'POST', { email: email.trim() }); setEmail(email.trim()); setCodeSent(true); setDevCode(result.development_code || '');
          })} />{codeSent && <Button label="New code" secondary disabled={busy} onPress={() => { setCodeSent(false); setCode(''); }} />}
        {development && <Button label="Try demo" secondary busy={busy} onPress={() => login(true)} />}
      </View>
    </AuthLanding>
  </SafeAreaView>;

  return <SafeAreaView edges={['top', 'left', 'right']} style={st.root}><Theme /><StatusBar barStyle="dark-content" />
    <ScrollView ref={dashboardScroll} contentContainerStyle={{ paddingHorizontal: wide ? 40 : 20, paddingTop: wide ? 28 : 18, paddingBottom: 110 + insets.bottom }} keyboardShouldPersistTaps="handled">
      <View style={{ maxWidth: 1220, width: '100%', alignSelf: 'center', gap: 20 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <View style={s.row}>
            <View style={[st.miniIcon, { backgroundColor: C.pale }]}><NavIcon tab="Today" color={C.accent} /></View>
            <Text style={[st.brand, { fontSize: 26 }]}>spotme</Text>
            <Text style={{ fontSize: 11, color: C.muted }}>{profile.is_demo ? 'DEMO' : 'SOUTHERN MISS'}</Text>
          </View>
          {wide && <View accessibilityRole="tablist" style={[s.row, { gap: 8 }]}>{TABS.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityLabel={item === 'Today' ? 'Match' : item} accessibilityState={{ selected: tab === item }} onPress={() => { setTab(item); setError(''); setNotice(''); }} style={{ paddingHorizontal: 18, paddingVertical: 13, borderRadius: 12, backgroundColor: tab === item ? C.pale : 'transparent' }}><Text style={{ color: tab === item ? C.accent : C.muted, fontWeight: '600', fontSize: 13 }}>{item === 'Today' ? 'Match' : item}</Text></Pressable>)}</View>}
          <View style={s.row}>
            <Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={() => setTab('Profile')}>
              <Avatar name={profile.name || 'You'} size={42} />
            </Pressable>
          </View>
        </View>
        {tab !== 'Today' && <View style={[s.row, { justifyContent: 'space-between' }]}><View style={{ gap: 6, flex: 1 }}><Text style={st.heading}>{tab === 'People' ? 'People' : tab === 'Plans' ? 'Plans' : tab === 'Activity' ? 'Activity' : 'Profile'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Refresh" disabled={busy} onPress={() => run(async () => { await load(token); setNotice('Updated.'); })} style={st.roundButton}><Text style={{ fontSize: 23, color: C.ink }}>↻</Text></Pressable></View>}

        {!sheet && !planning && !viewedProfile && banner}
        {tab === 'Today' && <SpotScreen token={token} wide={wide} demo={profile.is_demo}
          next={next} peopleMet={accepted.filter(c => c.partner.profile_unlocked).length}
          onPlans={() => { setTab('Plans'); setHistory(false); setSelectedDay(null); }}
          onViewPlan={workout => {
            const day = campusParts(new Date(workout.starts_at)).date;
            setMeetupConnection(workout.connection_id); setSelectedDay(day);
            setCalendarMonth(day.slice(0, 7)); setHistory(false); setTab('Plans');
          }}
          onMatched={async connectionId => {
            if (connectionId) setMeetupConnection(connectionId);
            await load(token);
            requestAnimationFrame(() => dashboardScroll.current?.scrollTo({ y: 0, animated: false }));
          }} />}
        {tab === 'People' && <>
          <View style={s.wrap}>{PEOPLE_VIEWS.map(label => <Chip key={label} selected={peopleView === label} onPress={() => setPeopleView(label)}>
            {label === 'For you' ? 'Discover' : label === 'Partners' ? 'Matched' : label}{label === 'Incoming' ? ` · ${incoming.length}` : label === 'Outgoing' ? ` · ${pending.filter(c => !c.incoming).length}` : ''}
          </Chip>)}</View>
          {peopleView === 'For you' ? <>
            {!matches.length && <Empty title="Find a match" description="Pick an activity on Match." />}
            <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: 20 }}>{matches.map((match, index) => <View key={match.profile.id} style={[s.card, { width: wide ? '48%' : '100%', flexGrow: 1 }]}>
              <View style={s.row}><Avatar name={match.profile.name} index={index} size={66} /><View style={{ flex: 1, gap: 5 }}><Text style={s.title}>{match.profile.name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{[match.profile.classification, match.profile.major].filter(Boolean).join(' · ') || match.profile.experience}</Text></View></View>
              {!!match.profile.bio && <Text numberOfLines={2} style={s.body}>{match.profile.bio}</Text>}<View style={s.wrap}>{(match.profile.activities.length ? match.profile.activities : match.profile.goals).slice(0, 2).map(goal => <Chip key={goal}>{goal}</Chip>)}</View>
              <Button label="Find a match" onPress={() => setTab('Today')} />
            </View>)}</View>
          </> : <>
            {!people.length && <Empty title={peopleView === 'Partners' ? 'No matches yet' : `No ${peopleView.toLowerCase()} requests`}
              description={peopleView === 'Incoming' ? 'Check back later.' : 'Find someone on Match.'} />}
            {people.map((connection, index) => <View key={connection.id} style={s.card}>
              <View style={s.row}>
                <Avatar name={connection.partner.name} index={index} size={50} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.title}>{connection.partner.name}</Text>
                  <Text style={s.body}>{connection.status === 'accepted' ? 'Matched' : connection.incoming ? 'Incoming request' : connection.status === 'declined' ? 'Declined' : 'Awaiting reply'}</Text>
                  {(connection.partner.classification || connection.partner.major) ? <Text style={s.body}>{[connection.partner.classification, connection.partner.major].filter(Boolean).join(' · ')}</Text> : null}
                </View>
              </View>
              {connection.status === 'accepted' && (connection.partner.profile_unlocked
                ? <Button label="View profile" secondary onPress={() => viewPartner(connection)} />
                : <Text style={s.body}>🔒 Profile locked</Text>)}
              {connection.status === 'accepted' && !!Object.keys(connection.partner.socials ?? {}).length && <View style={s.wrap}>
                {SOCIALS.map(({ platform, label }) => {
                  const link = connection.partner.socials?.[platform];
                  return link ? <Chip key={platform} onPress={() => run(() => Linking.openURL(link))}>{label} ↗</Chip> : null;
                })}
              </View>}
              {connection.status === 'pending' && connection.incoming && <View style={s.row}><View style={{ flex: 1 }}><Button label="Accept" disabled={busy} onPress={() => run(async () => { await request(`/connections/${connection.id}`, token, 'PATCH', { status: 'accepted' }); await load(token); setNotice('Request accepted'); })} /></View><Button label="Pass" secondary disabled={busy} onPress={() => run(async () => { await request(`/connections/${connection.id}`, token, 'PATCH', { status: 'declined' }); await load(token); })} /></View>}
              {connection.status === 'accepted' && <View style={[s.row, { flexWrap: 'wrap' }]}><View style={{ flex: 1, minWidth: 130 }}><Button label="Plan activity" onPress={() => plan(connection, meetupSpot, draftDay)} /></View><Button label="Icebreakers 💬" secondary onPress={() => setSheet('icebreaker')} /></View>}
            </View>)}
          </>}
        </>}
        {tab === 'Activity' && <ActivityScreen entries={activityEntries} workouts={workouts} token={token}
          busy={busy} execute={run} onSaved={async () => { await load(token); }} />}
        {tab === 'Profile' && <>
          <View style={s.card}>
            <View style={s.row}><Avatar name={profile.name || 'You'} size={64} />
              <View style={{ flex: 1 }}><Text style={s.title}>{profile.name || 'Your profile'}</Text><Text style={s.body}>{profile.major || 'Southern Miss'}</Text></View>
            </View>
            <View style={[s.row, { flexWrap: 'wrap' }]}>
              <Chip>🔥 {progress?.streak_days || 0} day streak</Chip>
              <Chip>✓ {progress?.promises_kept || 0} {(progress?.promises_kept || 0) === 1 ? 'promise kept' : 'promises kept'}</Chip>
              <Chip>{activityEntries.reduce((sum, entry) => sum + entry.minutes, 0)} active min</Chip>
              <Chip>{accepted.filter(connection => connection.partner.profile_unlocked).length} people met</Chip>
            </View>
            <Button label="Edit profile" onPress={() => setSheet('profile')} />
          </View>
          <View style={s.card}><Text style={s.title}>Check in</Text>
            <Text style={s.body}>{mood ? mood.title + ' · Today' : 'Pick your energy'}</Text>
            <View style={s.wrap}>{MOODS.map(item => <Chip key={item.key} selected={mood?.key === item.key} onPress={() => run(async () => { setProgress(await request<Progress>('/me/check-in', token, 'PUT', { mood: item.key })); })}>{item.emoji} {item.title}</Chip>)}</View>
            <Details label="Health data"><Text style={s.body}>Minutes and distance are logged manually. Apple Health and Health Connect aren’t connected yet.</Text></Details>
            <Button label="View activity" secondary onPress={() => setTab('Activity')} />
          </View>
          <Button label="Credits" secondary onPress={() => setSheet('credits')} />
        </>}
        {tab === 'Plans' && <>
          <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
            <View style={s.wrap}>
              <Chip selected={!selectedDay && !history} onPress={() => { setHistory(false); setSelectedDay(null); }}>Upcoming</Chip>
              <Chip selected={!selectedDay && history} onPress={() => { setHistory(true); setSelectedDay(null); }}>Past</Chip>
            </View>
            <Button label="Find a match" onPress={newPlan} />
          </View>
          <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-start' : 'stretch', gap: 18 }}>
            <View style={wide ? { flex: 1, minWidth: 0 } : undefined}>
              <PlanCalendar month={calendarMonth} today={today} selected={selectedDay} workouts={workouts}
                onMonth={value => { setCalendarMonth(value); setSelectedDay(null); }} onSelect={setSelectedDay} />
            </View>
            <View style={{ flex: wide ? 1.15 : undefined, minWidth: 0, gap: 12 }}>
              <Text accessibilityRole="header" style={s.title}>{selectedDay
                ? new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${selectedDay}T12:00:00Z`))
                : history ? 'Past' : 'Upcoming'}</Text>
              {shownWorkouts.map(workout => {
                const future = Date.parse(workout.starts_at) > clock && !workout.checked_in;
                return <View key={workout.id} style={s.card}>
                  <Text style={{ color: C.muted, fontSize: 12 }}>{dateLabel(workout.starts_at)} · CT</Text>
                  <View style={s.row}><ActivityIcon activity={workout.title} color={C.accent} size={28} /><Text style={[s.title, { flex: 1 }]}>{workout.title}</Text></View>
                  <Text style={s.body}>With {workout.partner_name} · {workout.location} · {workout.duration_minutes || 60} min</Text>
                  {workoutAction(workout)}
                  {future && <View style={[s.row, { flexWrap: 'wrap' }]}>
                    <Button label={reminderLabel} secondary disabled={busy} onPress={() => run(async () => {
                      const result = await remind(workout);
                      if (result) setNotice(result);
                    })} />
                    <Pressable accessibilityRole="button" onPress={() => setSheet('icebreaker')} style={{ paddingVertical: 12 }}>
                      <Text style={{ color: C.accent, fontSize: 13 }}>Icebreakers</Text>
                    </Pressable>
                  </View>}
                </View>;
              })}
              {!shownWorkouts.length && <Empty title={selectedDay ? 'No plans this day' : history ? 'No past activities' : 'No plans yet'}
                description={history && !selectedDay ? 'Check back after an activity.' : 'Find a match to make a plan.'} />}
            </View>
          </View>
          {accepted.length > 0 && <CampusMap wide={wide} token={token} partners={accepted} preferredConnectionId={meetupConnection} onPlan={planAt} />}
          {iceCard}
        </>}
      </View>
    </ScrollView>
    {!wide && <View pointerEvents="box-none" style={[st.dockWrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={st.dock}>{TABS.map(item => {
        const active = tab === item;
        return <Pressable key={item} accessibilityRole="tab" accessibilityLabel={item === 'Today' ? 'Match' : item} accessibilityState={{ selected: active }}
          onPress={() => { setTab(item); setError(''); setNotice(''); }}
          style={[st.nav, active && { backgroundColor: C.pale, borderColor: C.line }]}>
          <NavIcon tab={item} color={active ? C.accent : C.muted} />
          <Text style={{ fontSize: 10, color: active ? C.accent : C.muted, fontWeight: active ? '700' : '500' }}>{item === 'Today' ? 'Match' : item}</Text>
        </Pressable>;
      })}</View>
    </View>}
    <Modal transparent visible={!!sheet || !!planning || !!viewedProfile} animationType="slide" onRequestClose={closeSheet}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.overlay}><ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }} keyboardShouldPersistTaps="handled"><View style={[s.card, { width: '100%', maxWidth: sheet === 'profile' ? 680 : 460, backgroundColor: C.white }]}>
      <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={s.label}>{sheet === 'profile' ? (profile.name ? 'My profile' : 'Set up your profile') : sheet === 'progress' ? 'Your progress' : sheet === 'icebreaker' ? 'Icebreaker' : sheet === 'credits' ? 'Credits' : planning ? 'Plan activity' : 'Profile'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy} onPress={closeSheet} style={st.roundButton}><Text style={{ color: C.ink, fontSize: 22 }}>×</Text></Pressable></View>
      {banner}
      {sheet === 'credits' && <Credits />}
      {sheet === 'profile' && <><ProfileEditor key={JSON.stringify(profile)} profile={profile} busy={busy} onSave={saveProfile} /><Button label="Sign out" secondary disabled={busy} onPress={() => run(async () => { await request('/auth/logout', token, 'POST'); setProfile(null); setToken(''); setSheet(null); setCode(''); setCodeSent(false); setDevCode(''); })} /></>}
      {viewedProfile && <>
        <View style={s.row}><Avatar name={viewedProfile.name} /><Text style={s.title}>{viewedProfile.name}</Text></View>
        <Text style={s.body}>{viewedProfile.bio}</Text>
        <Text style={s.body}>{[viewedProfile.major, viewedProfile.classification].filter(Boolean).join(' · ')}</Text>
        <View style={s.wrap}>{viewedProfile.activities.map(type => <Chip key={type}>{type}</Chip>)}</View>
        <View style={s.wrap}>{SOCIALS.map(({ platform, label }) => {
          const link = viewedProfile.socials?.[platform];
          return link ? <Chip key={platform} onPress={() => run(() => Linking.openURL(link))}>{label} ↗</Chip> : null;
        })}</View>
      </>}
      {sheet === 'progress' && <><Text style={{ fontSize: 44 }}>🔥</Text><Text style={s.title}>{progress?.streak_days || 0}-day streak</Text><Text style={s.body}>Check in daily to keep your streak. Rest days count.</Text><Text style={s.title}>✓ {progress?.promises_kept || 0} {(progress?.promises_kept || 0) === 1 ? 'promise kept' : 'promises kept'}</Text><Text style={s.body}>One workout check-in = one promise kept. Streaks use campus time.</Text><Button label="Got it" onPress={closeSheet} /></>}
      {sheet === 'icebreaker' && <><Text style={{ fontSize: 44 }}>{ice.emoji}</Text><Text style={s.eyebrow}>{ice.tag}</Text><Text style={{ fontSize: 27, fontWeight: '600', color: C.ink, lineHeight: 35 }}>{ice.prompt}</Text><View style={{ padding: 18, backgroundColor: C.pale, borderRadius: 20, gap: 8 }}><Text style={s.label}>Then ask…</Text><Text style={s.body}>{ice.followup}</Text></View><Button label="Another one ↻" onPress={shuffle} /><Text style={{ textAlign: 'center', color: C.muted, fontSize: 12 }}>Ask when you meet.</Text></>}

      {planning && <><View style={s.row}><Avatar name={planning.partner.name} size={42} /><Text style={s.title}>With {planning.partner.name.split(' ')[0]}</Text></View><Field label="Activity" value={sessionTitle} onChangeText={setSessionTitle} /><Field label="Meet at" value={sessionLocation} onChangeText={setSessionLocation} /><View style={s.row}><View style={{ flex: 1 }}><Field label="Date · YYYY-MM-DD" value={sessionDate} onChangeText={setSessionDate} /></View><View style={{ flex: 1 }}><Field label="Time · 24-hour" value={sessionTime} onChangeText={setSessionTime} /></View></View><Text style={{ color: C.muted, fontSize: 12 }}>3+ hours ahead · Campus time (CT)</Text><Button label="Save plan" busy={busy} disabled={!sessionTitle.trim() || !sessionLocation.trim() || !sessionDate || !sessionTime} onPress={() => savePlan(planning)} /></>}
    </View></ScrollView></KeyboardAvoidingView></Modal>
  </SafeAreaView>;
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper, paddingTop: 0 },
  brand: { color: C.ink, fontSize: 37, fontWeight: '700', letterSpacing: -1.6 },
  heading: { fontSize: 34, fontWeight: '500', letterSpacing: -1.2, color: C.ink },
  appIcon: { ...elevation, width: 88, height: 88, backgroundColor: C.pale, borderRadius: 29, borderWidth: 1, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  miniIcon: { ...elevation, width: 37, height: 37, borderRadius: 13, backgroundColor: C.pale, borderWidth: 1, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  flameOrb: { ...elevation, width: 106, height: 106, borderRadius: 54, borderWidth: 1, borderColor: C.line, backgroundColor: C.peach, alignItems: 'center', justifyContent: 'center' },
  day: { height: 32, width: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,.9)', backgroundColor: 'rgba(255,255,255,.5)', alignItems: 'center', justifyContent: 'center' },
  keptIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  friendIcon: { width: 48, height: 48, borderRadius: 17, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' },
  mood: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 15, gap: 9, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.65)', borderWidth: 1, borderColor: '#fff' },
  roundButton: { ...elevation, width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255,255,255,.5)', borderWidth: 1, borderColor: '#fff' },
  requestNudge: { ...elevation, backgroundColor: 'rgba(255,255,255,.4)', borderRadius: 22, borderWidth: 1, borderColor: '#fff', padding: 16 },
  message: { padding: 14, borderRadius: 18, backgroundColor: C.pale },
  dockWrap: { position: 'absolute', bottom: Platform.OS === 'ios' ? 28 : 20, left: 20, right: 20, alignItems: 'center' },
  dock: { ...elevation, width: '100%', maxWidth: 480, backgroundColor: C.white, borderWidth: 1, borderColor: '#fff', padding: 7, borderRadius: 28, flexDirection: 'row', gap: 6 },
  nav: { flex: 1, borderRadius: 22, alignItems: 'center', gap: 4, paddingVertical: 11, borderWidth: 1, borderColor: 'transparent' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,.25)' },
});
