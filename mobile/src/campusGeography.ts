type Coordinates = { lat: number; lon: number };
export type Point = { x: number; y: number };
export const CAMPUS_CENTER = { lat: 31.3302, lon: -89.3350 };
export const TILE_SIZE = 256;
// Approximate building and landmark positions. Residence hall meetups are outside.
export const LANDMARKS = {
  payne: { lat: 31.33068, lon: -89.33670, name: 'Payne Center', label: 'Payne', group: 'Campus spots', x: .30, y: .55 },
  fields: { lat: 31.3310, lon: -89.3399, name: 'Intramural Fields', label: 'Fields', group: 'Campus spots', x: .22, y: .33 },
  union: { lat: 31.32885, lon: -89.33282, name: 'Union Complex', label: 'Union', group: 'Campus spots', x: .62, y: .69 },
  stadium: { lat: 31.32906, lon: -89.33145, name: 'M.M. Roberts Stadium', label: 'Stadium', group: 'Campus spots', x: .76, y: .69 },
  cochran: { lat: 31.32981, lon: -89.33283, name: 'Thad Cochran Center', label: 'Cochran', group: 'Campus spots', x: .57, y: .46 },
  // James Lynn Cartlidge Gateway: coordinates published by longleaftrace.org/parks-camping.
  'longleaf-trace': { lat: 31.3331, lon: -89.3319, name: 'Longleaf Trace', label: 'Longleaf Trace', group: 'Trails', x: .73, y: .18 },
  'century-park-north': { lat: 31.33218, lon: -89.33414, name: 'Century Park North', label: 'Century Park N.', group: 'Residence halls', x: .54, y: .27 },
  scott: { lat: 31.32997, lon: -89.33289, name: 'Scott Hall', label: 'Scott', group: 'Residence halls', x: .63, y: .48 },
  hillcrest: { lat: 31.33357, lon: -89.33008, name: 'Hillcrest Hall', label: 'Hillcrest', group: 'Residence halls', x: .84, y: .24 },
  mccarty: { lat: 31.33151, lon: -89.33007, name: 'Oseola McCarty Hall', label: 'McCarty', group: 'Residence halls', x: .83, y: .43 },
  wilber: { lat: 31.32728, lon: -89.32950, name: 'Wilber Hall', label: 'Wilber', group: 'Residence halls', x: .84, y: .79 },
  'hattiesburg-hall': { lat: 31.32694, lon: -89.33197, name: 'Hattiesburg Hall', label: 'Hattiesburg', group: 'Residence halls', x: .58, y: .79 },
} as const;

export type MeetupSpot = keyof typeof LANDMARKS;
export const SPOTS = (Object.keys(LANDMARKS) as MeetupSpot[]).map(id => ({ id, ...LANDMARKS[id] }));

export function project({ lat, lon }: Coordinates, zoom: number): Point {
  const size = TILE_SIZE * 2 ** zoom;
  const latitude = lat * Math.PI / 180;
  return { x: size * (lon + 180) / 360, y: size * (1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2 };
}
