import { chapters } from '../data/chapters'
import { certifications, experience, hackathons } from '../data/experience'
import { emailLink, profile, resumeUrl } from '../data/profile'
import { projects } from '../data/projects'
import { scans } from '../data/scans'
import { skillGroups } from '../data/skills'
import { beacons, BEACON_COUNT } from './beacons'
import { SCAN_COUNT, scan } from './scan'
import { answer } from './stationBot'

// The ship's terminal: turns a typed line into output and, for some commands,
// something the site should do. Everything it prints comes from src/data.

export type Line = {
  text: string
  /** Left column, for lists. */
  label?: string
  tone?: 'dim' | 'accent' | 'error'
  /** Clicking the line runs this command. */
  run?: string
  /** Clicking the line opens this address. */
  url?: string
}

/** What the page lets the terminal do. */
export type Ship = {
  active: number
  scene3d: boolean
  soundOn: boolean
  setSound: (on: boolean) => void
  warp: (chapter: number) => void
  openProject: (id: string) => void
  scan: () => void
  blackHole: () => void
}

export type Result = {
  lines: Line[]
  /** Open in a new tab. */
  visit?: string
  /** Close the terminal, then do this. */
  leave?: () => void
  clear?: boolean
}

type Command = {
  name: string
  aliases?: string[]
  /** Shown by `help`; commands without one are secrets. */
  help?: string
  usage?: string
  needs3d?: boolean
  args?: () => string[]
  run: (arg: string, ship: Ship) => Result
}

const pad = (n: number) => String(n).padStart(2, '0')
const say = (...text: string[]): Result => ({ lines: text.map((t) => ({ text: t })) })
const oops = (text: string, ...more: Line[]): Result => ({ lines: [{ text, tone: 'error' }, ...more] })

// Names people might type for each chapter, besides its title, topic and world.
const places: string[][] = [
  ['start', 'home page', 'top', 'mech', 'orun'],
  ['mars', 'fire', 'fire planet', 'profile'],
  ['earth', 'home', 'education'],
  ['tech', 'stack', 'crystals'],
  ['saturn', 'jupiter', 'gas giant', 'projects', 'moons'],
  ['green planet', 'internship', 'experience'],
  ['stars', 'awards', 'certifications', 'hackathons'],
  ['station', 'space station', 'black hole', 'blackhole', 'end', 'email'],
]

/** Best match for `q`: exact first, then a name that starts with it, then one that contains it. */
function match(q: string, names: string[][]): number {
  if (!q) return -1
  const lists = names.map((l) => l.map((s) => s.toLowerCase()))
  for (const test of [(s: string) => s === q, (s: string) => s.startsWith(q), (s: string) => q.length > 2 && s.includes(q)]) {
    const i = lists.findIndex((l) => l.some(test))
    if (i >= 0) return i
  }
  return -1
}

const findPlace = (q: string) => {
  const n = /^\d+$/.test(q) ? Number(q) : -1
  if (n >= 0) return n < chapters.length ? n : -1
  return match(
    q.replace(/^(to|the) /, ''),
    chapters.map((c, i) => [c.title, c.kicker, c.id, ...places[i], scans[i].name]),
  )
}

const placeList = (): Line[] => chapters.map((c, i) => ({ label: pad(i), text: `${c.title} (${c.kicker.toLowerCase()})`, run: `warp ${i}` }))
const projectLines = (): Line[] => projects.map((p) => ({ label: p.id, text: `${p.title}: ${p.summary}`, run: `open ${p.id}` }))

const visit = (label: string, url: string): Result => ({ lines: [{ text: `Opening ${label} in a new tab. Nothing opened? Click here.`, url }], visit: url })

function ask(question: string): Result {
  const r = answer(question)
  const lines: Line[] = r.text.split('\n').map((text) => ({ text }))
  if (r.project) lines.push({ text: `Open the project: open ${r.project}`, run: `open ${r.project}` })
  r.links?.forEach((l) => lines.push({ text: l.label, url: l.url }))
  return { lines }
}

export const commands: Command[] = [
  {
    name: 'help',
    aliases: ['?', 'ls', 'commands', 'man'],
    help: 'Show this list',
    run: (_, ship) => ({
      lines: [
        ...commands
          .filter((c) => c.help && (ship.scene3d || !c.needs3d))
          .map((c) => ({ label: c.usage ?? c.name, text: c.help!, run: c.usage ? undefined : c.name })),
        { text: 'A few commands are not on this list.', tone: 'dim' as const },
      ],
    }),
  },
  {
    name: 'about',
    aliases: ['bio', 'pilot'],
    help: `Who ${profile.shortName} is`,
    run: () => ({ lines: [{ text: `${profile.name} · ${profile.role} · ${profile.location}`, tone: 'accent' }, ...profile.about.map((text) => ({ text }))] }),
  },
  {
    name: 'projects',
    aliases: ['work', 'moons'],
    help: 'List the projects',
    run: () => ({ lines: [...projectLines(), { text: 'Type open and a name, or click one.', tone: 'dim' }] }),
  },
  {
    name: 'open',
    aliases: ['project', 'cat'],
    usage: 'open <project>',
    help: 'Open a project, e.g. open docgen',
    args: () => projects.map((p) => p.id),
    run: (arg, ship) => {
      if (/^(resume|cv)/.test(arg)) return visit('the resume', resumeUrl)
      const p = projects[match(arg, projects.map((x) => [x.id, x.title]))]
      if (!p) return oops(arg ? `No project called "${arg}". Try one of these:` : 'Which project?', ...projectLines())
      return { lines: [{ text: `Opening ${p.title}...` }], leave: () => ship.openProject(p.id) }
    },
  },
  {
    name: 'skills',
    aliases: ['stack', 'tech'],
    help: 'Languages, frameworks and tools',
    run: () => ({ lines: skillGroups.map((g) => ({ label: g.name, text: g.items.join(', ') })) }),
  },
  {
    name: 'experience',
    aliases: ['internships', 'internship', 'jobs'],
    help: 'Internships',
    run: () => ({
      lines: experience.flatMap((e): Line[] => [
        { text: `${e.role}, ${e.org} · ${e.place} · ${e.when}`, tone: 'accent' },
        ...e.points.map((p) => ({ text: `- ${p}` })),
      ]),
    }),
  },
  {
    name: 'awards',
    aliases: ['achievements', 'certs', 'certifications', 'certificates', 'hackathons'],
    help: 'Hackathons and certifications',
    run: () => ({
      lines: [
        { text: 'Hackathons', tone: 'accent' },
        ...hackathons.map((h) => ({ text: `- ${h.name}, ${h.by} (${h.when})` })),
        { text: 'Certifications', tone: 'accent' },
        ...certifications.map((c) => ({ text: `- ${c.name}, ${c.by} (${c.when})` })),
      ],
    }),
  },
  { name: 'resume', aliases: ['cv'], help: 'Open the resume (PDF)', run: () => visit('the resume', resumeUrl) },
  {
    name: 'contact',
    aliases: ['email', 'mail', 'hire'],
    help: 'Email and links',
    run: () => ({
      lines: [
        { label: 'Email', text: profile.email, url: emailLink() },
        ...profile.links.filter((l) => l.label !== 'Email').map((l) => ({ label: l.label, text: l.href.replace(/^https:\/\/(www\.)?/, ''), url: l.href })),
      ],
    }),
  },
  ...profile.links
    .filter((l) => l.label !== 'Email')
    .map((l): Command => ({ name: l.label.toLowerCase(), help: `Open ${l.label}`, run: () => visit(l.label, l.href) })),
  {
    name: 'warp',
    aliases: ['goto', 'go', 'cd', 'fly', 'map'],
    usage: 'warp <world>',
    help: 'Jump to a chapter, e.g. warp mars',
    args: () => chapters.map((c, i) => (i === 0 ? 'launch' : c.title.toLowerCase())),
    run: (arg, ship) => {
      if (!arg) return { lines: [{ text: 'Where to?', tone: 'accent' }, ...placeList()] }
      const i = findPlace(arg)
      if (i < 0) return oops(`"${arg}" is not on the star chart. Known worlds:`, ...placeList())
      if (i === ship.active) return say(`Already at ${chapters[i].title}.`)
      return { lines: [{ text: `Course set for ${chapters[i].title}. Opening a wormhole...` }], leave: () => ship.warp(i) }
    },
  },
  {
    name: 'scan',
    help: 'Scan the world outside',
    needs3d: true,
    run: (_, ship) => ({ lines: [{ text: 'Scanner online...' }], leave: ship.scan }),
  },
  {
    name: 'status',
    aliases: ['stats'],
    help: 'Ship and mission status',
    run: (_, ship) => ({
      lines: [
        { label: 'Location', text: `${pad(ship.active)} ${chapters[ship.active].title}` },
        ...(ship.scene3d
          ? [
              { label: 'Worlds scanned', text: `${scan.get().found.size} of ${SCAN_COUNT}` },
              { label: 'Drones destroyed', text: `${beacons.get().size} of ${BEACON_COUNT}` },
            ]
          : []),
        { label: 'Sound', text: ship.soundOn ? 'On' : 'Off' },
      ],
    }),
  },
  {
    name: 'ask',
    usage: 'ask <question>',
    help: 'Ask the Station AI, e.g. ask does Sanchai know python',
    run: (arg) => (arg ? ask(arg) : oops('Ask what? For example: ask what has Sanchai built')),
  },
  {
    name: 'sound',
    usage: 'sound on|off',
    help: 'Turn the sound on or off',
    args: () => ['on', 'off'],
    run: (arg, ship) => {
      const on = arg === 'on' ? true : arg === 'off' ? false : !ship.soundOn
      ship.setSound(on)
      return say(`Sound ${on ? 'on' : 'off'}.`)
    },
  },
  { name: 'clear', aliases: ['cls'], help: 'Clear the screen', run: () => ({ lines: [], clear: true }) },
  { name: 'exit', aliases: ['quit', 'close', 'q'], help: 'Close the terminal', run: () => ({ lines: [], leave: () => {} }) },

  // Secrets
  {
    name: 'sudo',
    run: () => ({
      lines: [
        { text: `Permission granted. Hiring ${profile.shortName} never needed a password.`, tone: 'accent' },
        { text: `Write to ${profile.email}`, url: emailLink('Hiring transmission') },
      ],
    }),
  },
  { name: 'whoami', run: () => say('Guest pilot. Clearance: everything except the coffee machine.') },
  { name: 'coffee', run: () => oops('Error 418: this ship is a teapot.') },
  {
    name: 'blackhole',
    aliases: ['self-destruct', 'selfdestruct', 'destroy'],
    needs3d: true,
    run: (_, ship) => ({ lines: [{ text: 'You were told not to touch it...', tone: 'error' }], leave: ship.blackHole }),
  },
]

const find = (name: string, ship: Ship) => commands.find((c) => (c.name === name || c.aliases?.includes(name)) && (ship.scene3d || !c.needs3d))

/** Letters to change, add or drop to turn `a` into `b`. */
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

export function execute(input: string, ship: Ship): Result {
  const line = input.trim().replace(/\s+/g, ' ')
  const [word, ...rest] = line.toLowerCase().split(' ')
  const cmd = find(word, ship)
  // "work experience?" or "who is Sanchai" is a question, not a command.
  if (line.endsWith('?') && line !== '?' && cmd?.name !== 'ask') return ask(line)
  if (cmd) return cmd.run(rest.join(' '), ship)
  if (rest.length || /^(hi|hello|hey|thanks)$/.test(word)) return ask(line)
  const near = commands.find(
    (c) =>
      c.help &&
      (ship.scene3d || !c.needs3d) &&
      ((word.length > 2 && c.name.startsWith(word)) || distance(word, c.name) <= (word.length > 4 ? 2 : 1)),
  )
  return oops(
    `Unknown command: ${word}`,
    near ? { text: `Did you mean ${near.name}?`, run: near.name } : { text: 'Type help to see the commands.', run: 'help' },
  )
}

/** Tab completion: the finished line, or null if there is nothing to add. */
export function complete(input: string, ship: Ship): string | null {
  const text = input.trimStart().toLowerCase()
  const space = text.indexOf(' ')
  const shared = (all: string[], typed: string) => {
    const hits = all.filter((s) => s.startsWith(typed))
    if (!hits.length) return null
    let end = hits[0].length
    for (const h of hits) while (!h.startsWith(hits[0].slice(0, end))) end--
    return { text: hits[0].slice(0, end), only: hits.length === 1 }
  }
  if (space < 0) {
    const r = shared(commands.filter((c) => c.help && (ship.scene3d || !c.needs3d)).map((c) => c.name), text)
    if (!r) return null
    const takesArg = r.only && commands.find((c) => c.name === r.text)?.usage
    const done = r.text + (takesArg ? ' ' : '')
    return done === input ? null : done
  }
  const cmd = find(text.slice(0, space), ship)
  const r = cmd?.args && shared(cmd.args(), text.slice(space + 1))
  if (!r) return null
  const done = `${text.slice(0, space)} ${r.text}`
  return done === input ? null : done
}
