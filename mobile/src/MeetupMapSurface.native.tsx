import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import MapView, { Marker } from 'react-native-maps';
import { CAMPUS_CENTER, LANDMARKS, SPOTS } from './campusGeography';
import type { MeetupMapSurfaceProps } from './MeetupMapSurface';
import type { MarkerAvatar } from './api';
import { C } from './ui';

export default function MeetupMapSurface({ height, focus, nativePins, partnerName, selected, onSelect, reducedMotion }: MeetupMapSurfaceProps) {
  const map = useRef<MapView>(null);
  useEffect(() => {
    if (!focus) return;
    const point = LANDMARKS[focus.spot];
    map.current?.animateToRegion({ latitude: point.lat, longitude: point.lon, latitudeDelta: .006, longitudeDelta: .006 }, reducedMotion ? 0 : 500);
  }, [focus, reducedMotion]);
  return <MapView ref={map} style={{ height, width: '100%' }}
    initialRegion={{ latitude: CAMPUS_CENTER.lat, longitude: CAMPUS_CENTER.lon, latitudeDelta: .012, longitudeDelta: .012 }}
    showsUserLocation={false} showsMyLocationButton={false}>
    {SPOTS.map(spot => <Marker key={spot.id} coordinate={{ latitude: spot.lat, longitude: spot.lon }}
      title={spot.name} description="Tap to choose this meetup spot" pinColor={selected === spot.id ? C.accent : '#A49B93'}
      onPress={() => onSelect(spot.id)} />)}
    {([['partner', nativePins.partner, partnerName], ['yours', nativePins.yours, 'You']] as const).map(([key, pin, name]) => {
      if (!pin) return null;
      const point = LANDMARKS[pin.spot];
      const shared = nativePins.yours?.spot === nativePins.partner?.spot;
      return <Marker key={key} coordinate={{ latitude: point.lat, longitude: point.lon }}
        centerOffset={{ x: shared ? key === 'yours' ? -22 : 22 : 0, y: -24 }}
        title={name} description={point.name} zIndex={10}>
        <NativePerson name={name} avatar={pin.avatar} mine={key === 'yours'} reduced={reducedMotion} />
      </Marker>;
    })}
  </MapView>;
}

function NativePerson({ name, avatar, mine, reduced }: { name: string; avatar: MarkerAvatar; mine: boolean; reduced: boolean }) {
  const appear = useRef(new Animated.Value(reduced ? 1 : .75)).current;
  useEffect(() => {
    const animation = Animated.spring(appear, { toValue: 1, useNativeDriver: true, friction: 5 });
    if (reduced) appear.setValue(1); else animation.start();
    return () => animation.stop();
  }, [appear, reduced]);
  return <Animated.View style={{ alignItems: 'center', padding: 3, transform: [{ scale: appear }] }}>
    <Text style={st.name}>{name}</Text>
    <View style={[st.person, { backgroundColor: mine ? C.accent : '#746B63' }]}>
      <View style={st.head} />
      <View style={{ width: avatar === 'woman' ? 15 : 10, height: 10, borderRadius: avatar === 'neutral' ? 5 : 2, backgroundColor: '#FFF' }} />
      <View style={{ flexDirection: 'row', gap: 3 }}><View style={st.leg} /><View style={st.leg} /></View>
    </View>
  </Animated.View>;
}
const st = StyleSheet.create({
  name: { backgroundColor: '#FFF', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, color: C.ink, fontSize: 11, fontWeight: '700', marginBottom: 3 },
  person: { borderRadius: 20, padding: 7, alignItems: 'center', borderWidth: 2, borderColor: '#FFF' },
  head: { height: 7, width: 7, borderRadius: 4, backgroundColor: '#FFF', marginBottom: 2 },
  leg: { height: 6, width: 3, backgroundColor: '#FFF' },
});
