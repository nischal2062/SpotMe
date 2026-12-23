import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { Text } from './Typography';
import { Profile, ProfileInput, Slot, SocialLinks, SocialPlatform } from './api';
import { Button, C, Chip, DAYS, Field, GOALS, s } from './ui';

const CLASSIFICATIONS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate', 'Other'];
const ACTIVITIES = ['Strength training', 'Running', 'Walking', 'Cycling', 'Swimming', 'Dance', 'Yoga', 'Group fitness', 'Pickup sports'];
export const SOCIALS: { platform: SocialPlatform; label: string; example: string }[] = [
  { platform: 'instagram', label: 'Instagram', example: 'https://www.instagram.com/username' },
  { platform: 'strava', label: 'Strava', example: 'https://www.strava.com/athletes/123456' },
  { platform: 'tiktok', label: 'TikTok', example: 'https://www.tiktok.com/@username' },
];

function time(minutes: number) { return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; }
function parseTime(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [h, m] = value.split(':').map(Number); return h * 60 + m;
}
export default function ProfileEditor({ profile, busy, onSave }: { profile: Profile; busy: boolean; onSave: (value: ProfileInput) => void }) {
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio);
  const [gym, setGym] = useState(profile.gym);
  const [experience, setExperience] = useState(profile.experience);
  const [goals, setGoals] = useState(profile.goals);
  const [major, setMajor] = useState(profile.major);
  const [classification, setClassification] = useState(profile.classification);
  const [activities, setActivities] = useState(profile.activities);
  const [socials, setSocials] = useState<SocialLinks>(profile.socials);
  const [showSocials, setShowSocials] = useState(Object.keys(profile.socials).length > 0);
  const [discoverable, setDiscoverable] = useState(profile.discoverable);
  const [availability, setAvailability] = useState<Slot[]>(profile.availability);
  const [day, setDay] = useState(0);
  const [start, setStart] = useState('17:00');
  const [end, setEnd] = useState('18:30');
  const [error, setError] = useState('');
  const addSlot = () => {
    const a = parseTime(start), b = end === '24:00' ? 1440 : parseTime(end);
    if (a === null || b === null || b <= a) { setError('Enter a valid range in 24-hour time, with the end after the start.'); return; }
    if (availability.some(slot => slot.day === day && a < slot.end && b > slot.start)) { setError('This overlaps an existing time. Remove that time first.'); return; }
    if (availability.length >= 42) { setError('You can add up to 42 availability windows.'); return; }
    setAvailability([...availability, { day, start: a, end: b }].sort((x, y) => x.day - y.day || x.start - y.start)); setError('');
  };
  return <View style={{ gap: 22, maxWidth: 760 }}>
    <View style={s.card}><Text style={s.title}>About you</Text>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" />
      <Field label="Major (optional)" value={major} onChangeText={setMajor} placeholder="e.g. Kinesiology" />
      <Text style={s.label}>Classification (optional)</Text>
      <View style={s.wrap}>{CLASSIFICATIONS.map(year => <Chip key={year} selected={classification === year}
        onPress={() => setClassification(classification === year ? '' : year)}>{year}</Chip>)}</View>
      <Field label="Bio" value={bio} onChangeText={setBio} multiline />
      <Field label="Preferred gym" value={gym} onChangeText={setGym} />
      <Text style={s.label}>Pick goals</Text><View style={s.wrap}>{GOALS.map(goal => <Chip key={goal} selected={goals.includes(goal)} onPress={() => setGoals(goals.includes(goal) ? goals.filter(g => g !== goal) : [...goals, goal])}>{goal}</Chip>)}</View>
      <Text style={s.label}>Experience level</Text><View style={s.wrap}>{['beginner', 'intermediate', 'advanced'].map(level => <Chip key={level} selected={experience === level} onPress={() => setExperience(level)}>{level}</Chip>)}</View>
      <Text style={s.label}>Pick activities · Max 5</Text>
      <View style={s.wrap}>{ACTIVITIES.map(activity => <Chip key={activity} selected={activities.includes(activity)}
        onPress={() => setActivities(current => current.includes(activity)
          ? current.filter(item => item !== activity)
          : current.length < 5 ? [...current, activity] : current)}>{activity}</Chip>)}</View>
      <View style={[s.row, { justifyContent: 'space-between' }]}><View style={{ flex: 1 }}><Text style={s.label}>Allow matches</Text></View><Switch accessibilityLabel="Allow matches" value={discoverable} onValueChange={setDiscoverable} trackColor={{ true: C.accent }} /></View>
    </View>
    <View style={s.card}><Text style={s.title}>Set availability</Text>
      <Text style={s.body}>Weekly · Campus time (CT)</Text>
      {availability.map((slot, index) => <View key={`${slot.day}-${slot.start}`} style={[s.row, { justifyContent: 'space-between' }]}><Text style={{ color: C.ink }}>{DAYS[slot.day]} · {time(slot.start)}–{time(slot.end)}</Text><Button label="Remove" secondary onPress={() => setAvailability(availability.filter((_, i) => i !== index))} /></View>)}
      <View style={s.wrap}>{DAYS.map((label, index) => <Chip key={label} selected={day === index} onPress={() => setDay(index)}>{label}</Chip>)}</View>
      <View style={s.row}><View style={{ flex: 1 }}><Field label="From (HH:MM)" value={start} onChangeText={setStart} /></View><View style={{ flex: 1 }}><Field label="Until (HH:MM)" value={end} onChangeText={setEnd} /></View></View>
      <Button label="Add time" secondary onPress={addSlot} />
      {!!error && <Text accessibilityRole="alert" style={s.label}>{error}</Text>}
    </View>
    <View style={s.card}>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Text style={s.title}>Social links</Text>
        <Button label={showSocials ? 'Hide fields' : 'Add links'} secondary onPress={() => setShowSocials(!showSocials)} />
      </View>
      <Text style={s.body}>Optional · Shared after you both check in</Text>
      {showSocials && SOCIALS.map(({ platform, label, example }) => <Field key={platform} label={label}
        value={socials[platform] ?? ''} placeholder={example} keyboardType="url"
        onChangeText={value => setSocials(current => ({ ...current, [platform]: value }))} />)}
    </View>
    <Button label="Save profile" busy={busy} disabled={!name.trim() || !gym.trim() || !goals.length}
      onPress={() => onSave({ name, bio, gym, experience, goals, discoverable, availability, major, classification, activities,
        socials: Object.fromEntries(Object.entries(socials).filter(([, link]) => link?.trim())) })} />
  </View>;
}
