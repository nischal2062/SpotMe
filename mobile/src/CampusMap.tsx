import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { Connection, MarkerAvatar, MeetupPin, MeetupPins, MeetupSpot, request } from './api';
import { Button, C, Chip, s } from './ui';
import { OFFICIAL_MAP } from './campusMapUrl';
import MeetupMapSurface from './MeetupMapSurface';
import { SPOTS } from './campusGeography';
import type { Point } from './campusGeography';

const GROUPS = ['Campus spots', 'Residence halls', 'Trails'] as const;
const AVATARS: { value: MarkerAvatar; label: string }[] = [
  { value: 'neutral', label: 'Neutral' }, { value: 'woman', label: 'Woman' }, { value: 'man', label: 'Man' },
];
const BLOCKS = [
  [8, 12, 22, 24], [33, 10, 15, 16], [52, 12, 16, 14], [72, 12, 17, 16],
  [11, 46, 22, 23], [37, 42, 10, 15], [48, 48, 17, 17], [68, 46, 18, 35],
  [8, 80, 22, 12], [37, 76, 14, 16], [55, 82, 12, 10],
];
const EMPTY: MeetupPins = { yours: null, partner: null };
const MAP_HEIGHT = 326;

export default function CampusMap({ wide, token, partners, onPlan, preferredConnectionId }: {
  wide: boolean; token: string; partners: Connection[]; onPlan: (location: string, partner?: Connection) => void; preferredConnectionId?: string;
}) {
  const [partnerId, setPartnerId] = useState('');
  useEffect(() => { if (preferredConnectionId) setPartnerId(preferredConnectionId); }, [preferredConnectionId]);
  const [linkError, setLinkError] = useState(false);
  const partner = partners.find(connection => connection.id === partnerId) ?? partners[0];

  return <View style={s.card}>
    <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
      <View><Text accessibilityRole="header" style={s.title}>Campus meetup</Text>
        <Text style={s.body}>Southern Miss · Hattiesburg</Text></View>
      <Button secondary label="Official map ↗"
        onPress={() => {
          setLinkError(false);
          Linking.openURL(OFFICIAL_MAP).catch(() => setLinkError(true));
        }} />
    </View>
    {linkError && <Text accessibilityRole="alert" style={s.body}>Couldn’t open the official map.</Text>}
    {partners.length > 1 && <View style={{ gap: 6 }}>
      <Text style={s.label}>Select match</Text>
      <View style={s.wrap}>{partners.map(connection => <Chip key={connection.id} selected={connection.id === partner?.id}
        onPress={() => setPartnerId(connection.id)}>{connection.partner.name}</Chip>)}</View>
    </View>}
    <MeetupBoard key={partner?.id ?? 'preview'} partner={partner} token={token} wide={wide}
      onPlan={location => onPlan(location, partner)} />
  </View>;
}

function MeetupBoard({ partner, token, wide, onPlan }: {
  partner?: Connection; token: string; wide: boolean; onPlan: (location: string) => void;
}) {
  const [pins, setPins] = useState<MeetupPins>(EMPTY);
  const [draft, setDraft] = useState<MeetupSpot | null>(null);
  const [avatar, setAvatar] = useState<MarkerAvatar | null>(null);
  const [group, setGroup] = useState<(typeof GROUPS)[number]>('Campus spots');
  const [focus, setFocus] = useState<{ spot: MeetupSpot } | null>(null);
  const [width, setWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const writeInFlight = useRef(false);
  const version = useRef(0);
  const path = partner ? `/connections/${partner.id}/meetup` : '';
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!path) return;
    let mounted = true;
    const read = async () => {
      if (writeInFlight.current) return;
      const current = ++version.current;
      try {
        const value = await request<MeetupPins>(path, token);
        if (mounted && current === version.current) setPins(value);
      } catch (err) {
        if (mounted && current === version.current) {
          setError(err instanceof Error ? err.message : 'Couldn’t load the meetup map.');
        }
      }
    };
    void read();
    const timer = setInterval(read, 8000);
    return () => { mounted = false; clearInterval(timer); };
  }, [path, token]);

  const avatarStyle = avatar ?? pins.yours?.avatar ?? 'neutral';
  const currentSpot = draft ?? pins.yours?.spot ?? null;
  const spot = SPOTS.find(location => location.id === currentSpot);
  const yours: MeetupPin | null = currentSpot ? { spot: currentSpot, avatar: avatarStyle } : null;
  const partnerSpot = SPOTS.find(location => location.id === pins.partner?.spot);
  const partnerName = partner?.partner.name;
  const sameSpot = Boolean(yours && yours.spot === pins.partner?.spot);
  const pending = Boolean(yours && (yours.spot !== pins.yours?.spot || yours.avatar !== pins.yours?.avatar));
  const groupSpots = SPOTS.filter(location => location.group === group);

  function chooseSpot(location: (typeof SPOTS)[number], center = false) {
    setDraft(location.id);
    setGroup(location.group);
    setError('');
    setNotice('');
    if (center) setFocus({ spot: location.id });
  }

  async function save(spot: MeetupSpot | null) {
    if (!path || writeInFlight.current) return;
    writeInFlight.current = true;
    version.current++;
    setBusy(true); setError(''); setNotice('');
    try {
      const value = await request<MeetupPins>(path, token, 'PUT', { spot, avatar: avatarStyle });
      setPins(value); setDraft(null); setAvatar(null);
      if (!spot) setNotice('Your shared pin was removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t save your pin.');
    } finally {
      writeInFlight.current = false;
      setBusy(false);
    }
  }

  function renderMarkers(projectSpot: (spot: MeetupSpot) => Point) {
    return <>
      {SPOTS.filter(location => location.group === group || currentSpot === location.id || partnerSpot?.id === location.id).map(location => {
        const point = projectSpot(location.id);
        return <Pressable key={location.id} accessibilityRole="button"
        accessibilityLabel={`Choose ${location.name}`} accessibilityState={{ selected: currentSpot === location.id, disabled: busy }}
        disabled={busy} onPress={() => chooseSpot(location)} style={[st.spot, { left: point.x, top: point.y }]}>
        <View style={[st.dot, currentSpot === location.id && { backgroundColor: C.ink }]} />
        <Text numberOfLines={1} style={st.spotLabel}>{location.label}</Text>
      </Pressable>;
      })}
      {width > 0 && partnerSpot && pins.partner && <PersonMarker
        spot={partnerSpot.id} x={projectSpot(partnerSpot.id).x + (sameSpot ? 20 : 0)} y={projectSpot(partnerSpot.id).y}
        avatar={pins.partner.avatar} mine={false} name={partnerName?.split(' ')[0] || 'Partner'} reducedMotion={reducedMotion} />}
      {width > 0 && spot && yours && <PersonMarker
        spot={spot.id} x={projectSpot(spot.id).x - (sameSpot ? 20 : 0)} y={projectSpot(spot.id).y}
        avatar={yours.avatar} mine name="You" reducedMotion={reducedMotion} />}
    </>;
  }
  const schematic = <>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {BLOCKS.map(([x, y, w, h]) => <View key={x + ':' + y} style={[st.block, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }]} />)}
      <View style={[st.road, { top: '37%', left: 0, right: 0, height: 15 }]} />
      <View style={[st.road, { top: 0, bottom: 0, right: '7%', width: 12 }]} />
      <View style={[st.road, { top: '78%', left: '5%', right: '7%', height: 9 }]} />
      <Text style={[st.roadLabel, { top: '38%', left: '40%' }]}>W 4th St</Text>
      <Text style={[st.roadLabel, { top: '6%', right: '9%' }]}>US 49</Text>
      <Text style={[st.roadLabel, { top: 14, left: 14 }]}>↑ N</Text>
    </View>
    {width > 0 && renderMarkers(id => {
      const place = SPOTS.find(item => item.id === id)!;
      return { x: place.x * width, y: place.y * MAP_HEIGHT };
    })}
  </>;

  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16 }}>
    <View style={[st.map, wide && { flex: 1.55 }]} onLayout={event => setWidth(Math.max(0, event.nativeEvent.layout.width - 2))}>
      <MeetupMapSurface width={width} height={MAP_HEIGHT} focus={focus} fallback={schematic} markers={renderMarkers}
        nativePins={{ yours, partner: pins.partner }} partnerName={partnerName?.split(' ')[0] ?? 'Partner'}
        selected={currentSpot} onSelect={id => chooseSpot(SPOTS.find(spot => spot.id === id)!)}
        reducedMotion={reducedMotion} />
    </View>
    <View style={[st.controls, wide && { flex: 1 }]}>
      <Text style={s.label}>Choose a spot</Text>
      <View style={s.wrap}>{GROUPS.map(option => <Chip key={option} selected={group === option} onPress={() => setGroup(option)}>{option}</Chip>)}</View>
      <View style={s.wrap}>{groupSpots.map(location => <Chip key={location.id} selected={currentSpot === location.id}
        onPress={busy ? undefined : () => chooseSpot(location, true)}>{location.name}</Chip>)}</View>
      {group === 'Residence halls' && <Text style={s.body}>Meet outside the hall.</Text>}
      {group === 'Trails' && <Text style={s.body}>USM Gateway · 2895 W. 4th St.</Text>}
      <Text style={s.label}>Your marker</Text>
      <View style={s.wrap}>{AVATARS.map(option => <Chip key={option.value} selected={avatarStyle === option.value}
        onPress={busy ? undefined : () => { setAvatar(option.value); setNotice(''); }}>{option.label}</Chip>)}</View>
      {partner && <View style={st.status}>
        <Text style={s.label}>Share with {partnerName}</Text>
        {!spot && <Text style={s.body}>Select a spot first.</Text>}
        {spot && pending && <Text style={s.body}>Preview · {spot.name}</Text>}
        {spot && !pending && <Text accessibilityLiveRegion="polite" style={s.body}>✓ {spot.name} · Shared</Text>}
        {currentSpot && pending && <Button label="Share my pin" busy={busy} onPress={() => void save(currentSpot)} />}
        {!!notice && <Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
        {!!error && <Text accessibilityRole="alert" style={s.label}>{error}</Text>}
      </View>}
      {partner && <View style={st.status}>
        <Text style={s.label}>{partnerName}</Text>
        <Text style={s.body}>{partnerSpot ? partnerSpot.name : 'No shared pin'}</Text>
        {partnerSpot && Platform.OS === 'web' && <Button label={`Show ${partnerName?.split(' ')[0]} on map`} secondary
          onPress={() => setFocus({ spot: partnerSpot.id })} />}
      </View>}
      <View style={s.wrap}>
        {!partner && draft && <Button label="Clear preview" secondary onPress={() => setDraft(null)} />}
        {partner && pins.yours && <Button label="Remove shared pin" disabled={busy} secondary onPress={() => void save(null)} />}
        {spot && <Button label="Plan here" secondary disabled={busy} onPress={() => onPlan(spot.name)} />}
      </View>
      {!partner && <Text style={s.body}>Match first to share a pin.</Text>}
    </View>
  </View>;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const sync = () => setReduced(preference.matches);
      sync();
      preference.addEventListener('change', sync);
      return () => preference.removeEventListener('change', sync);
    }
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

function PersonMarker({ x, y, spot, avatar, mine, name, reducedMotion }: {
  x: number; y: number; spot: MeetupSpot; avatar: MarkerAvatar; mine: boolean; name: string; reducedMotion: boolean;
}) {
  const targetX = x - 18;
  const targetY = y - 48;
  const position = useRef(new Animated.ValueXY({ x: targetX, y: targetY })).current;
  const entrance = useRef(new Animated.Value(0)).current;
  const previousSpot = useRef(spot);
  const useNativeDriver = Platform.OS !== 'web';
  useEffect(() => {
    if (reducedMotion) { entrance.setValue(1); return; }
    entrance.setValue(0);
    const animation = Animated.spring(entrance, { toValue: 1, useNativeDriver, friction: 5 });
    animation.start();
    return () => animation.stop();
  }, [entrance, reducedMotion, useNativeDriver]);
  useEffect(() => {
    const moved = previousSpot.current !== spot;
    previousSpot.current = spot;
    if (reducedMotion || !moved) { position.setValue({ x: targetX, y: targetY }); return; }
    const movement = Animated.timing(position, { toValue: { x: targetX, y: targetY }, duration: 380, useNativeDriver });
    movement.start();
    return () => movement.stop();
  }, [position, targetX, targetY, spot, reducedMotion, useNativeDriver]);
  const color = mine ? '#FFF' : C.ink;
  return <Animated.View accessible={false} testID={mine ? 'meetup-my-marker' : 'meetup-partner-marker'} pointerEvents="none" style={[st.marker,
    { backgroundColor: mine ? C.ink : '#FFF', transform: [
      { translateX: position.x }, { translateY: position.y },
      { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [.7, 1] }) },
    ] }]}>
    <View style={st.markerCaption}><Text numberOfLines={1} style={[st.markerName, mine && { backgroundColor: C.ink, color: '#FFF' }]}>{name}</Text></View>
    <View style={[st.head, { backgroundColor: color }]} />
    {avatar === 'woman'
      ? <View style={[st.skirt, { borderBottomColor: color }]} />
      : <View style={[st.torso, { backgroundColor: color, borderRadius: avatar === 'neutral' ? 5 : 2 }]} />}
    <View style={st.legs}><View style={[st.leg, { backgroundColor: color }]} /><View style={[st.leg, { backgroundColor: color }]} /></View>
  </Animated.View>;
}

const st = StyleSheet.create({
  map: { height: MAP_HEIGHT, position: 'relative', borderWidth: 1, borderColor: C.line, backgroundColor: '#F0F0F0', borderRadius: 18, overflow: 'hidden' },
  block: { position: 'absolute', borderRadius: 10, backgroundColor: '#E2E2E2', borderWidth: 1, borderColor: '#ECECEC' },
  road: { position: 'absolute', backgroundColor: '#FAFAFA' },
  roadLabel: { position: 'absolute', fontSize: 9, color: C.muted, fontWeight: '600' },
  spot: { position: 'absolute', width: 70, height: 48, marginLeft: -35, marginTop: -12, alignItems: 'center', gap: 5 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#555', backgroundColor: '#FFF' },
  spotLabel: { fontSize: 10, fontWeight: '600', color: C.ink, paddingHorizontal: 4, backgroundColor: '#F5F5F5', borderRadius: 4 },
  controls: { gap: 12, minWidth: 0 },
  status: { backgroundColor: C.paper, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 12, gap: 7 },
  marker: { position: 'absolute', top: 0, left: 0, height: 36, width: 36, borderRadius: 18, borderWidth: 1, borderColor: '#333',
    alignItems: 'center', justifyContent: 'center' },
  head: { width: 6, height: 6, borderRadius: 3, marginBottom: 1 },
  markerCaption: { position: 'absolute', bottom: 38, width: 86, alignItems: 'center' },
  markerName: { maxWidth: 86, fontSize: 11, fontWeight: '700', color: C.ink, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#333', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  torso: { width: 11, height: 9 },
  skirt: { width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  legs: { flexDirection: 'row', gap: 2 },
  leg: { width: 2.5, height: 5, borderBottomLeftRadius: 1, borderBottomRightRadius: 1 },
});
