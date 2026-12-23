import React from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { C } from './ui';

export const TRAIL_PHOTO = require('../assets/nepal-trail.jpg');
export const TRAIL_SOURCE = 'https://commons.wikimedia.org/wiki/File:ABC_-_Trail_toward_Machhapuchchhre_Base_Camp,_Nepal,_2016.jpg';

export default function TrailBackdrop() {
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Image source={TRAIL_PHOTO} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: .19 }]} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(245,243,234,.22)' }]} />
  </View>;
}

export function TrailCredit() {
  return <View style={{ alignItems: 'center', gap: 3, paddingVertical: 12 }}>
    <Text style={{ color: C.muted, fontSize: 11 }}>Machhapuchchhre trail · Nepal</Text>
    <Text accessibilityRole="link" onPress={() => Linking.openURL(TRAIL_SOURCE)} style={{ color: C.muted, fontSize: 11, textDecorationLine: 'underline', paddingVertical: 8 }}>
      Photo: Josep M. Gracia · CC BY-SA 4.0
    </Text>
  </View>;
}
