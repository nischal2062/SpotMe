import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Text, TextInput } from './Typography';
export const C = { ink: '#242422', muted: '#6E6E69', accent: '#CE4811', orange: '#F56727', paper: '#F7F7F5', white: '#FFFFFF', line: '#E8E7E3', pale: '#FFF1E8', mint: '#FFF1E8', peach: '#FFF1E8' };
export const elevation: ViewStyle = Platform.OS === 'web' ? { boxShadow: '0 4px 20px rgba(32,30,26,.025)' } : {};
export const GOALS = ['Build strength', 'Stay consistent', 'Improve endurance', 'General fitness'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function Button({ label, onPress, secondary = false, disabled = false, busy = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; busy?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress}
    style={({ pressed }) => [s.button, secondary && s.secondary,
      (disabled || busy) && { opacity: .55 }, pressed && { transform: [{ scale: .97 }], opacity: .85 }]}>
    {busy ? <ActivityIndicator color={C.ink} /> : <Text style={s.buttonText}>{label}</Text>}
  </Pressable>;
}
export function Chip({ children, selected = false, onPress }: { children: React.ReactNode; selected?: boolean; onPress?: () => void }) {
  const content = <Text style={{ fontSize: 12, fontWeight: '600', color: selected ? C.accent : C.muted }}>{children}</Text>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[s.chip, selected && s.selectedChip]}>{content}</Pressable> : <View style={s.chip}>{content}</View>;
}
export function Field({ label, value, onChangeText, placeholder, multiline = false, keyboardType = 'default' }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: 'default' | 'email-address' | 'numeric' | 'url';
}) {
  return <View style={{ gap: 8 }}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText}
    placeholder={placeholder} placeholderTextColor="#707070" multiline={multiline} keyboardType={keyboardType}
    autoCapitalize={keyboardType === 'email-address' || keyboardType === 'url' ? 'none' : 'sentences'}
    autoCorrect={keyboardType !== 'email-address' && keyboardType !== 'url'}
    style={[s.input, multiline && { minHeight: 90, textAlignVertical: 'top' }]} /></View>;
}
export function Avatar({ name, index = 0, size = 58 }: { name: string; index?: number; size?: number }) {
  const colors = ['#FFE5D2', '#F0EDE8', '#FFF0E5', '#EBE8E3'];
  return <View style={{ width: size, height: size, borderRadius: size / 2.5, backgroundColor: colors[index % colors.length], alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,.8)' }}>
    <Text style={{ color: C.ink, fontSize: size * .28, fontWeight: '700' }}>{name.split(' ').map(n => n[0]).slice(0, 2).join('')}</Text>
  </View>;
}
export function Empty({ title, description }: { title: string; description: string }) {
  return <View style={[s.card, { paddingVertical: 28, alignItems: 'center' }]}><Text style={s.title}>{title}</Text><Text style={[s.body, { textAlign: 'center', maxWidth: 360 }]}>{description}</Text></View>;
}
export function Details({ label, children }: { label: string; children: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ minHeight: 40, justifyContent: 'center' }}>
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600' }}>{label} {expanded ? '−' : '+'}</Text>
    </Pressable>
    {expanded && <View style={{ gap: 8 }}>{children}</View>}
  </View>;
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { ...elevation, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 22, gap: 16 },
  eyebrow: { fontSize: 10, letterSpacing: 1.5, fontWeight: '700', color: C.muted },
  title: { fontSize: 22, fontWeight: '600', color: C.ink, letterSpacing: -.6 },
  body: { fontSize: 14, color: C.muted, lineHeight: 22 },
  label: { fontSize: 13, fontWeight: '600', color: C.ink },
  button: { backgroundColor: C.orange, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.orange },
  secondary: { backgroundColor: C.white, borderColor: C.line },
  buttonText: { color: C.ink, fontSize: 14, fontWeight: '600' },
  chip: { backgroundColor: C.white, borderRadius: 100, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: C.line },
  selectedChip: { backgroundColor: C.pale, borderColor: C.accent },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14, fontSize: 15, color: C.ink, backgroundColor: C.white, minHeight: 48 },
});
