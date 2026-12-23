import React from 'react';
import { ImageBackground, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { C, Details } from './ui';
import Credits from './Credits';
import { TRAIL_PHOTO, TRAIL_SOURCE } from './TrailBackdrop';
import { Symbol } from './Symbol';

export default function AuthLanding({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  return <ScrollView contentContainerStyle={{ flexGrow: 1, padding: wide ? 32 : 16, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
    <View style={{ width: '100%', maxWidth: 1400, alignSelf: 'center', flexDirection: wide ? 'row' : 'column', gap: wide ? 56 : 24, alignItems: wide ? 'center' : 'stretch' }}>
      <ImageBackground source={TRAIL_PHOTO} resizeMode="cover" style={{ flex: wide ? 1.2 : undefined, minHeight: wide ? 640 : 260, borderRadius: 28, overflow: 'hidden', backgroundColor: C.ink }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(32,30,26,.5)' }]} />
        <View style={{ flex: 1, padding: wide ? 44 : 24, justifyContent: 'space-between', gap: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Symbol name="spark" color="#FFF" size={28} /><Text style={{ color: '#FFF', fontSize: 30, fontWeight: '600', letterSpacing: -1 }}>spotme</Text></View>
          <View style={{ gap: 14 }}>
            <Text style={{ color: '#FFE4D2', fontSize: 11, fontWeight: '700', letterSpacing: 2 }}>SOUTHERN MISS</Text>
            <Text style={{ color: '#FFF', fontSize: wide ? 62 : 35, lineHeight: wide ? 66 : 39, letterSpacing: -1.7, fontWeight: '500' }}>Match.{'\n'}Get moving.</Text>
          </View>
          <Text accessibilityRole="link" onPress={() => Linking.openURL(TRAIL_SOURCE)} style={{ fontSize: 10, color: '#FFF', paddingVertical: 6 }}>Machhapuchchhre trail, Nepal · Josep M. Gracia · CC BY-SA 4.0 ↗</Text>
        </View>
      </ImageBackground>
      <View style={{ flex: wide ? 1 : undefined, width: '100%', maxWidth: wide ? 450 : 520, alignSelf: 'center', gap: 22 }}>
        {children}
        <Text style={{ color: C.muted, fontSize: 11 }}>USM email required · No university password</Text>
        <Details label="Credits"><Credits /></Details>
      </View>
    </View>
  </ScrollView>;
}
