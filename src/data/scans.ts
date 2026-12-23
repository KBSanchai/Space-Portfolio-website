// What Scan mode reveals, one entry per chapter. The worlds and their people are
// made up: one story, told in eight parts, that ends at the black hole.
export type ScanEntry = {
  name: string
  type: string
  atmosphere: string
  people: string
  life: string
  story: string
}

export const scans: ScanEntry[] = [
  {
    name: 'Orun, the Launch Sentinel',
    type: 'Asteroid outpost',
    atmosphere: 'None. Open vacuum and drifting dust',
    people: 'One: Orun, the last of the Sentinels',
    life: 'Orun never sleeps. It drinks sunlight through its armour and counts passing ships to stay awake.',
    story: 'Nine hundred years ago, eight worlds agreed to share one message, the Signal. Orun was built to guard the road between them. Then the drones came, and the worlds fell silent. You are the first ship to launch since.',
  },
  {
    name: 'Ember',
    type: 'Volcanic world',
    atmosphere: 'Hot ash, sulphur and glowing rain',
    people: 'About 40,000 Cindari',
    life: 'The Cindari live in glass cities under the crust and travel by lava canal. Every family keeps one flame that has never gone out.',
    story: 'When the drones burned their sky towers, the Cindari hid their piece of the Signal inside a living volcano. They trust no one far away with their secrets, so everything they know stays on Ember.',
  },
  {
    name: 'Maren',
    type: 'Ocean and forest world',
    atmosphere: 'Breathable. Salt air, soft storms',
    people: '2 billion Marenfolk',
    life: 'Half live by the sea, half in the ring colony overhead. At sixteen, each child spends a year in orbit to see how small home looks.',
    story: 'The Signal began here, as a lullaby sung to ships so they could find the way back. The Marenfolk still sing it every night. Nobody has answered for a very long time.',
  },
  {
    name: 'Vael',
    type: 'Crystal core inside a nebula',
    atmosphere: 'Charged violet gas that hums',
    people: 'The Lumen, beings of pure light',
    life: 'The Lumen have no bodies. Each one lives in a crystal and learns a single craft perfectly, then teaches it by shining on the others.',
    story: 'The drones cannot see light that thinks, so Vael was never found. The Lumen turned their part of the Signal into colour. The nebula you are flying through is that message, still being spoken.',
  },
  {
    name: 'Tharos',
    type: 'Ringed gas giant with five moons',
    atmosphere: 'Endless amber storms, no ground',
    people: 'Sky herders, and five moon guilds',
    life: 'Herders ride the winds on sail-rafts behind cloud whales. Each moon belongs to a guild of makers, and each guild has one great invention.',
    story: 'The guilds argued for a century over who should rebuild the Signal. In the end each moon built one part. None of them works alone, which was the point all along.',
  },
  {
    name: 'Sylva',
    type: 'Living planet',
    atmosphere: 'Thick, sweet and full of glowing pollen',
    people: 'The Rootkin, and the planet itself',
    life: 'The Rootkin grow their houses from seed and ask the ground before they move in. Nothing is thrown away; it is planted.',
    story: 'Sylva is awake. When a drone crashed here, the forest grew around it, studied it and gave it flowers. It no longer hunts anyone. The Rootkin think the others could change too.',
  },
  {
    name: 'The Seven Lanterns',
    type: 'Constellation',
    atmosphere: 'None. Only starlight',
    people: 'Nobody now. The Keepers left',
    life: 'The Keepers lived on small ships and lit one new star for every brave thing someone did, so it could never be forgotten.',
    story: 'Before leaving, the Keepers joined their stars into a map. Every line points the same way: past the last station, into the dark. They followed it, and took the end of the Signal with them.',
  },
  {
    name: 'The Quiet',
    type: 'Black hole',
    atmosphere: 'None. Not even light gets out',
    people: 'Unknown. Something is knocking',
    life: 'The station\'s AI has listened here alone for centuries. It says time runs slowly inside, so the Keepers may have left only a moment ago.',
    story: 'The Quiet is not an ending, it is a door. The drones were sent to keep it shut. Clear all eight and someone comes through. Or touch it yourself, and the journey starts again.',
  },
]

/** Shown once every world has been scanned. */
export const ending =
  'All eight parts are together again. The Signal says: you were never alone out here. Keep building.'
