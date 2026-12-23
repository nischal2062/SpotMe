import React from 'react';
import { Linking, View } from 'react-native';
import { Text } from './Typography';
import { C, Details, s } from './ui';

export const PHOTOS = {
  trail: {
    title: 'Trail toward Machhapuchchhre Base Camp, Nepal, 2016',
    author: 'Josep M. Gracia',
    source: 'https://commons.wikimedia.org/wiki/File:ABC_-_Trail_toward_Machhapuchchhre_Base_Camp,_Nepal,_2016.jpg',
  },
  forest: {
    title: 'Forest of Annapurna conservation area',
    author: 'Adheeshbikram',
    source: 'https://commons.wikimedia.org/wiki/File:Forest_of_Annapurna_conservation_area.jpg',
  },
};
const PHOTO_LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';
const FONT_LICENSE: string = require('../assets/fonts/OFL.json').text;

function CreditLink({ label, url }: { label: string; url: string }) {
  const [failed, setFailed] = React.useState(false);
  return <View>
    <Text accessibilityRole="link" onPress={() => {
      setFailed(false);
      Linking.openURL(url).catch(() => setFailed(true));
    }} style={{ color: C.muted, fontSize: 11, textDecorationLine: 'underline', paddingVertical: 8 }}>{label} ↗</Text>
    {failed && <Text accessibilityRole="alert" style={s.body}>Couldn’t open link. Try again.</Text>}
  </View>;
}

export function PhotoCredit({ photo }: { photo: keyof typeof PHOTOS }) {
  const item = PHOTOS[photo];
  return <View style={{ gap: 2 }}>
    <View style={[s.row, { flexWrap: 'wrap' }]}>
      <CreditLink label={`Photo: ${item.author}`} url={item.source} />
      <CreditLink label="CC BY-SA 4.0" url={PHOTO_LICENSE} />
    </View>
    <Text style={{ color: C.muted, fontSize: 10 }}>Resized, compressed, cropped; overlay added.</Text>
  </View>;
}

export default function Credits() {
  return <View style={{ gap: 16 }}>
    {Object.entries(PHOTOS).map(([key, photo]) => <View key={key} style={{ gap: 4 }}>
      <Text style={s.label}>{photo.title}</Text>
      <PhotoCredit photo={key as keyof typeof PHOTOS} />
      <Text style={s.body}>Photo adaptations remain CC BY-SA 4.0.</Text>
    </View>)}
    <View style={{ gap: 4 }}>
      <Text style={s.label}>Manrope · The Manrope Project Authors</Text>
      <Text style={s.body}>Unmodified font files · SIL Open Font License 1.1</Text>
      <CreditLink label="Font source" url="https://fonts.google.com/specimen/Manrope" />
      <Details label="Read font license"><Text selectable style={{ color: C.muted, fontSize: 12 }}>{FONT_LICENSE}</Text></Details>
    </View>
    <CreditLink label="© OpenStreetMap contributors · ODbL" url="https://www.openstreetmap.org/copyright" />
    <Text style={s.body}>Independent student project. No university or photo creator endorsement.</Text>
  </View>;
}
