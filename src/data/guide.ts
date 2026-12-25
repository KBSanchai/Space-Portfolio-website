import type { Spot } from '../lib/tour'
import { profile } from './profile'

// What Rivet, the guide robot, explains. Plain words, one thing per topic.

/** One stop on the guided tour. */
export type TourStop = {
  id: string
  title: string
  text: string
  how?: string
  /** On small screens, when it's done differently there. */
  howPhone?: string
  /** What to light up: a part of the page (its data-tour name)... */
  target?: string
  /** ...or something in the scene. */
  spot?: Spot
  /** Fly to this chapter first. */
  chapter?: number
  needs3d?: boolean
}

/** Things the guide can do for the visitor; App and Guide carry them out. */
export type GuideAction = 'start' | 'nebula' | 'moons' | 'end' | 'map' | 'wormhole' | 'spacetime' | 'scan' | 'terminal' | 'station'

export type Topic = {
  id: string
  title: string
  /** What it is. */
  text: string
  /** How to use it. */
  how?: string
  /** Words people might type. */
  words: string[]
  action?: { label: string; run: GuideAction }
  /** Only makes sense with the 3D scene. */
  needs3d?: boolean
}

export const GUIDE_NAME = 'Rivet'

export const greeting = `Hi, I'm ${GUIDE_NAME}, the ship's repair robot. I know what every button here does. Pick something, or ask me.`

export const topics: Topic[] = [
  {
    id: 'start',
    title: 'Getting around',
    text: `This is ${profile.shortName}'s portfolio, told as one space flight. There are eight stops, and each one shows a different part: skills, projects, internships, awards and contact.`,
    how: 'Scroll to fly the ship. On a computer you can also click the numbers on the left.',
    words: ['start', 'website', 'site', 'scroll', 'navigate', 'around', 'chapter', 'chapters', 'fly', 'help', 'how does this work'],
    action: { label: 'Fly to the first stop', run: 'start' },
  },
  {
    id: 'spacetime',
    title: 'Spacetime',
    text: 'Einstein found that heavy things bend space itself, a bit like a ball on a stretched sheet. That bend is what we feel as gravity. The glowing grid shows it: it sinks under planets and stars, and passing rocks curve around them.',
    how: 'Press G, or tap ▦ on a phone. Then click anywhere to drop a star on the grid.',
    words: ['spacetime', 'space time', 'grid', 'gravity', 'einstein', 'relativity', 'bend', 'star', 'stars'],
    action: { label: 'Turn on the grid', run: 'spacetime' },
    needs3d: true,
  },
  {
    id: 'map',
    title: 'Warp map',
    text: 'A star chart of all eight stops. Pick one and the ship jumps straight there, so you can skip the scrolling.',
    how: 'Press M, or tap Map on a phone.',
    words: ['warp map', 'warp', 'map', 'star chart', 'chart', 'jump', 'teleport'],
    action: { label: 'Open the map', run: 'map' },
  },
  {
    id: 'wormhole',
    title: 'Wormhole',
    text: 'A tunnel that joins two far-apart places, like folding a page so two dots touch. Einstein’s equations allow them, but nobody has ever found one. Here, one opens each time you use the warp map.',
    how: 'Choose a stop on the warp map. Press Esc or Skip to cut the trip short.',
    words: ['wormhole', 'worm hole', 'tunnel', 'portal'],
    action: { label: 'Take me through one', run: 'wormhole' },
    needs3d: true,
  },
  {
    id: 'blackhole',
    title: 'Black hole',
    text: 'A place where gravity is so strong that not even light gets out. The bright ring is hot gas swirling around it. This one waits at the last stop, and it says do not touch. If you do, it swallows everything and your flight starts again from the beginning.',
    how: 'Go to the last stop and click it, if you dare. Your drone count is safe.',
    words: ['black hole', 'blackhole', 'event horizon', 'swallow', 'do not touch'],
    action: { label: 'Take me to it', run: 'end' },
    needs3d: true,
  },
  {
    id: 'drones',
    title: 'Drone hunt',
    text: 'Eight hostile drones are hiding, one at each stop, marked by a red glow. Destroy all eight and a UFO comes out of the black hole.',
    how: 'Click or tap a drone three times to bring it down. The counter is at the top of the screen.',
    words: ['drone', 'drones', 'hunt', 'game', 'enemy', 'bot', 'red', 'shoot', 'kill', 'destroy', 'ufo', 'alien', 'saucer'],
    needs3d: true,
  },
  {
    id: 'scan',
    title: 'Scan mode',
    text: 'Reads the world in front of you: its type, its air, who lives there and part of a story. The story is made up, and it runs across all eight worlds.',
    how: 'Hold S, or tap Scan.',
    words: ['scan', 'scanner', 'story', 'planet', 'planets', 'world', 'worlds', 'people'],
    action: { label: 'Scan this world', run: 'scan' },
    needs3d: true,
  },
  {
    id: 'moons',
    title: 'Project moons',
    text: `Each moon at the Project Systems stop is something ${profile.shortName} built. Click one to read what it does and how it was made.`,
    how: 'Click a moon, or pick the project from the list beside them.',
    words: ['moon', 'moons', 'project', 'projects', 'dossier'],
    action: { label: 'Show me the moons', run: 'moons' },
  },
  {
    id: 'rocks',
    title: 'Rocks and crystals',
    text: 'The space rocks at the launch screen and the skill crystals in the Tech Nebula are loose. You can push them, and they knock into each other.',
    how: 'With a mouse, drag one and let go to throw it. On a phone, tap one to flick it.',
    words: ['rock', 'rocks', 'crystal', 'crystals', 'throw', 'drag', 'asteroid', 'skill', 'skills', 'nebula'],
    action: { label: 'Show me the crystals', run: 'nebula' },
    needs3d: true,
  },
  {
    id: 'terminal',
    title: 'Terminal',
    text: 'Explore the site by typing instead of scrolling. It can list projects, open the resume or warp the ship. A few commands are secret.',
    how: 'Press T, or tap >_ on a phone. Then type help.',
    words: ['terminal', 'command', 'commands', 'type', 'console', 'secret'],
    action: { label: 'Open the terminal', run: 'terminal' },
  },
  {
    id: 'station',
    title: 'Station AI',
    text: `The space station at the last stop is a chatbot. I explain the ship; it answers questions about ${profile.shortName}'s projects, skills and experience.`,
    how: 'Click the station, or use the button below.',
    words: ['station', 'chatbot', 'chat', 'ai', 'space station'],
    action: { label: 'Talk to the Station AI', run: 'station' },
  },
  {
    id: 'contact',
    title: 'Sound, resume, contact',
    text: `The Sound switch at the top turns on the engine hum and effects. The resume and ways to reach ${profile.shortName} are at the last stop.`,
    words: ['sound', 'music', 'audio', 'mute', 'resume', 'cv', 'contact', 'email', 'hire', 'reach'],
    action: { label: 'Go to contact', run: 'end' },
  },
]

// Lower case, no punctuation, and "wormholes" counts as "wormhole".
const plain = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => (w.length > 3 ? w.replace(/s$/, '') : w))
    .join(' ')
    .trim()

/** The topic a typed question is about: the longest matching word wins. */
export function findTopic(question: string, list: Topic[]): Topic | null {
  const q = ` ${plain(question)} `
  let best: Topic | null = null
  let length = 0
  for (const t of list)
    for (const w of t.words)
      if (w.length > length && q.includes(` ${plain(w)} `)) {
        best = t
        length = w.length
      }
  return best
}

/** The tour, in order: first the controls, then the things out in space. */
export const tourStops: TourStop[] = [
  {
    id: 'hello',
    title: 'Welcome aboard',
    text: `I'm ${GUIDE_NAME}, the ship's repair robot. Follow me and I'll show you what everything here does. It takes about two minutes.`,
  },
  {
    id: 'chapters',
    title: 'The route',
    text: 'The flight has eight stops, and each one shows a different part of the portfolio. This shows where you are.',
    how: 'Scroll to fly, or click a number to go straight there.',
    howPhone: 'Swipe up and down to fly between them.',
    target: 'chapters',
  },
  {
    id: 'resume',
    title: 'Resume',
    text: `${profile.shortName}'s resume as a PDF. It opens in a new tab.`,
    target: 'resume',
  },
  {
    id: 'sound',
    title: 'Sound',
    text: 'Turns on the engine hum, the space ambience and all the effects. It is better with headphones.',
    target: 'sound',
  },
  {
    id: 'map',
    title: 'Warp map',
    text: 'A star chart of all eight stops. Pick one and a wormhole opens: a tunnel that joins two far-apart places. The ship dives in and comes out there.',
    how: 'Click it, or press M.',
    howPhone: 'Tap Map.',
    target: 'map',
  },
  {
    id: 'spacetime',
    title: 'Spacetime',
    text: 'Heavy things bend space itself, like a ball on a stretched sheet. That bend is gravity. This turns on a glowing grid that shows it.',
    how: 'Click it or press G, then click anywhere to drop a star and watch the rocks curve.',
    howPhone: 'Tap it, then tap anywhere to drop a star and watch the rocks curve.',
    target: 'spacetime',
    needs3d: true,
  },
  {
    id: 'terminal',
    title: 'Terminal',
    text: 'Explore the site by typing instead of scrolling. There are some secret commands too.',
    how: 'Click it or press T, then type help.',
    howPhone: 'Tap it, then type help.',
    target: 'terminal',
  },
  {
    id: 'scan',
    title: 'Scan',
    text: 'Reads the world in front of you: its air, who lives there, and one part of a made-up story that runs across all eight worlds.',
    how: 'Click it, or hold S.',
    howPhone: 'Tap it at any stop.',
    target: 'scan',
    needs3d: true,
  },
  {
    id: 'counter',
    title: 'Drone counter',
    text: 'Eight hostile drones are hiding, one at each stop. This counts the ones you have destroyed. Get all eight and a UFO comes out of the black hole.',
    target: 'drones',
    needs3d: true,
  },
  {
    id: 'drone',
    title: 'A drone',
    text: 'Here is where one hides. Look for the red glow at every stop.',
    how: 'Click it three times to bring it down.',
    howPhone: 'Tap it three times to bring it down.',
    spot: 'drone',
    chapter: 0,
    needs3d: true,
  },
  {
    id: 'crystals',
    title: 'Skill crystals',
    text: `Each crystal in this nebula is a tool ${profile.shortName} works with. They float loose, and they bump into each other.`,
    how: 'Drag one and let go to throw it. The rocks at the launch screen work the same way.',
    howPhone: 'Tap one to flick it away.',
    spot: 'crystals',
    chapter: 3,
    needs3d: true,
  },
  {
    id: 'moons',
    title: 'Project moons',
    text: `Every moon here is a project ${profile.shortName} built.`,
    how: 'Click one to see what it does and how it was made.',
    howPhone: 'Tap one, or a project in the list.',
    spot: 'moons',
    chapter: 4,
    needs3d: true,
  },
  {
    id: 'station',
    title: 'Station AI',
    text: `This space station is a chatbot. I explain the ship; it answers questions about ${profile.shortName}'s projects, skills and experience.`,
    how: 'Click the station to talk to it.',
    howPhone: 'Tap the station, or Ask the Station AI.',
    spot: 'station',
    chapter: 7,
    needs3d: true,
  },
  {
    id: 'blackhole',
    title: 'Black hole',
    text: 'Gravity here is so strong that not even light gets out. The bright ring is hot gas swirling around it.',
    how: 'Do not touch it. Unless you want it to swallow everything and send you back to the start.',
    spot: 'blackHole',
    chapter: 7,
    needs3d: true,
  },
  {
    id: 'contact',
    title: 'Say hello',
    text: `This is how you reach ${profile.shortName}. It starts an email.`,
    target: 'contact',
    chapter: 7,
  },
  {
    id: 'bye',
    title: 'That is everything',
    text: "I'll be in my corner. Click me for the tour again, or ask me a question any time. Enjoy the flight!",
  },
]
