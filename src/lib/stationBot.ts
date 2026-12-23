import { emailLink, profile, resumeUrl } from '../data/profile'
import { projects } from '../data/projects'
import { certifications, experience, hackathons } from '../data/experience'
import { skillGroups } from '../data/skills'

// The space station's onboard AI. It runs entirely in the browser (this is a
// static site: no server, no API key to leak) and answers from the site's own
// data by matching the question against topics. Answers stay factual: nothing
// here is invented beyond what the portfolio already says.

export type Reply = {
  text: string
  links?: { label: string; url: string }[]
  /** Suggested follow-up questions. */
  chips?: string[]
  /** Open this project's dossier. */
  project?: string
}

const lower = (s: string) => s.toLowerCase()
const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)

export const GREETING: Reply = {
  text: `Docking confirmed. I'm this station's onboard AI. Ask me anything about ${profile.shortName}: projects, skills, internships, certifications, or how to get in touch.`,
  chips: ['Who is Sanchai?', 'What projects has Sanchai built?', 'What are the main skills?', 'How can I contact Sanchai?'],
}

const FALLBACK: Reply = {
  text: `I only carry data about ${profile.shortName} and this site, so I didn't catch that one. Try asking about projects, skills, internships, certifications, hackathons, education or contact.`,
  chips: ['Show the projects', 'Internship experience', 'Certifications', 'Download the resume'],
}

// ---- topic answers -------------------------------------------------------

const about = (): Reply => ({
  text: `${profile.name} is an ${profile.role} based in ${profile.location}. ${profile.about[0]}\n\n${profile.about[1]}`,
  chips: ['What projects has Sanchai built?', 'Internship experience', 'What is Sanchai interested in?'],
})

const education = (): Reply => ({
  text:
    'Education:\n' +
    profile.education.map((e) => `• ${e.school}: ${e.detail}, ${e.place} (${e.years})`).join('\n'),
  chips: ['What are the main skills?', 'Certifications'],
})

const skills = (): Reply => ({
  text: 'The toolkit, by area:\n' + skillGroups.map((g) => `• ${g.name}: ${g.items.join(', ')}`).join('\n'),
  chips: ['Does Sanchai know Python?', 'Show the projects', 'Certifications'],
})

const projectList = (): Reply => ({
  text:
    `${projects.length} projects so far:\n` +
    projects.map((p) => `• ${p.title}: ${p.summary}`).join('\n') +
    '\n\nAsk about any of them by name for the details.',
  chips: projects.slice(0, 4).map((p) => `Tell me about ${p.title}`),
})

const projectDetail = (id: string): Reply => {
  const p = projects.find((x) => x.id === id)!
  return {
    text:
      `${p.title} (${p.kind}): ${p.summary}\n\n` +
      p.points.map((x) => `• ${x}`).join('\n') +
      `\n\nBuilt with ${list(p.stack)}.`,
    links: p.link ? [{ label: 'Source on GitHub', url: p.link }] : undefined,
    project: p.id,
    chips: projects.filter((x) => x.id !== id).slice(0, 3).map((x) => `Tell me about ${x.title}`),
  }
}

const internships = (): Reply => ({
  text:
    `${experience.length} internships:\n` +
    experience
      .map((e) => `• ${e.role} at ${e.org}, ${e.place} (${e.when}): ${e.points[0]}`)
      .join('\n'),
  chips: ['Tell me about DocGen', 'What are the main skills?'],
})

const certs = (): Reply => ({
  text: 'Certifications:\n' + certifications.map((c) => `• ${c.name}, ${c.by} (${c.when})`).join('\n'),
  links: certifications.flatMap((c) =>
    (c.links ?? []).map((l) => ({ label: `Verify: ${c.by}${l.label === 'Verify' ? '' : ` ${l.label}`}`, url: l.url })),
  ),
  chips: ['Hackathons', 'What are the main skills?'],
})

const hacks = (): Reply => ({
  text:
    'Hackathons:\n' +
    hackathons.map((h) => `• ${h.name}, ${h.by} (${h.when})`).join('\n') +
    `\n\nThe headline: ${hackathons[0].name}.`,
  chips: ['Certifications', 'Show the projects'],
})

const contact = (): Reply => ({
  text: `The fastest way to reach ${profile.shortName} is email: ${profile.email}. GitHub and LinkedIn are linked below, and the resume is one click away.`,
  links: [
    { label: 'Email', url: emailLink() },
    ...profile.links.filter((l) => l.label !== 'Email').map((l) => ({ label: l.label, url: l.href })),
    { label: 'Resume (PDF)', url: resumeUrl },
  ],
})

const resume = (): Reply => ({
  text: `Here is ${profile.shortName}'s resume as a PDF.`,
  links: [{ label: 'Open the resume', url: resumeUrl }],
  chips: ['How can I contact Sanchai?'],
})

const interests = (): Reply => ({
  text: `Current interests: ${list(profile.interests)}. ${profile.about[1]}`,
  chips: ['Tell me about AI Chatbot', 'What are the main skills?'],
})

const languages = (): Reply => ({
  text: `${profile.shortName} speaks ${list(profile.languages)}.`,
})

const location = (): Reply => ({
  text: `${profile.shortName} is based in ${profile.location}, studying at SRMIST.`,
})

const site = (): Reply => ({
  text: 'This universe is built with React, TypeScript and three.js (via React Three Fiber), with custom shaders, a scroll-driven flight path, procedural Web Audio sound and a little physics. Every 3D model is credited in the footer.',
  chips: ['What projects has Sanchai built?'],
})

const game = (): Reply => ({
  text: 'Eight hostile drones are hiding along the flight path, one per chapter, marked by a red glow. Three hits bring one down. Clear them all and something comes out of the black hole. The Drones counter in the header tracks your progress.',
})

const hire = (): Reply => ({
  text: `For roles, internships or collaborations, email ${profile.email} directly: that reaches ${profile.shortName} fastest. The resume has the full picture.`,
  links: [
    { label: 'Email', url: emailLink() },
    { label: 'Resume (PDF)', url: resumeUrl },
  ],
})

// ---- matching -------------------------------------------------------------

type Topic = { words: string[]; answer: () => Reply; weight?: number }

const projectTopics: Topic[] = [
  { words: ['docgen', 'doc gen', 'document', 'ollama', 'offline', 'electron', 'tinyllama'], answer: () => projectDetail('docgen') },
  { words: ['isl', 'sign language', 'sign', 'translator', 'deaf', 'gesture', 'mediapipe'], answer: () => projectDetail('isl') },
  { words: ['sprinkler', 'crop', 'pesticide', 'agri', 'farm', 'plant disease', 'insect', 'iot'], answer: () => projectDetail('sprinkler') },
  { words: ['cattle', 'breed', 'cow', 'livestock', 'buffalo'], answer: () => projectDetail('cattle') },
  { words: ['ai chatbot', 'mysql', 'sql', 'database chatbot', 'llm chatbot', 'text to sql', 'natural language'], answer: () => projectDetail('chatbot') },
]

const topics: Topic[] = [
  ...projectTopics.map((t) => ({ ...t, weight: 2 })),
  { words: ['project', 'projects', 'built', 'build', 'portfolio', 'made', 'work on', 'apps'], answer: projectList },
  { words: ['intern', 'internship', 'internships', 'experience', 'worked', 'company', 'aca', 'stabilitas', 'job history'], answer: internships },
  { words: ['cert', 'certificate', 'certification', 'certifications', 'certified', 'salesforce', 'aws', 'google cloud', 'credly', 'agentforce'], answer: certs },
  { words: ['hackathon', 'hackathons', 'award', 'won', 'prize', 'achievement', 'achievements', 'competition'], answer: hacks },
  { words: ['skill', 'skills', 'stack', 'tech', 'technologies', 'tools', 'framework', 'frameworks', 'programming', 'good at', 'expertise'], answer: skills },
  { words: ['education', 'study', 'studies', 'college', 'university', 'degree', 'btech', 'b.tech', 'srm', 'srmist', 'school', 'graduate', 'graduation'], answer: education },
  // The phone number stays off the site: these all go to email.
  { words: ['phone', 'number', 'call', 'whatsapp', 'mobile number', 'contact', 'email', 'mail', 'reach', 'linkedin', 'github', 'connect', 'touch', 'message'], answer: contact },
  { words: ['resume', 'cv', 'pdf'], answer: resume, weight: 2 },
  { words: ['hire', 'hiring', 'available', 'availability', 'opportunity', 'role', 'position', 'freelance', 'collaborate', 'collaboration'], answer: hire },
  { words: ['interest', 'interests', 'interested', 'passion', 'focus', 'research', 'curious'], answer: interests },
  { words: ['speak', 'languages spoken', 'tamil', 'hindi', 'english'], answer: languages },
  { words: ['where', 'based', 'live', 'located', 'location', 'city', 'chennai'], answer: location },
  { words: ['website', 'this site', 'built this', 'three.js', 'threejs', 'how was this'], answer: site, weight: 2 },
  { words: ['drone', 'drones', 'game', 'ufo', 'secret', 'easter egg', 'black hole'], answer: game },
  { words: ['who', 'about', 'introduce', 'yourself', 'tell me about sanchai', 'sanchai', 'background', 'summary'], answer: about },
]

const allSkills = skillGroups.flatMap((g) => g.items.map((item) => ({ item, group: g.name })))
const skillAliases: Record<string, string> = { react: 'React.js', next: 'Next.js', nextjs: 'Next.js', node: 'Node.js', nodejs: 'Node.js', tailwind: 'Tailwind CSS', gcp: 'Google Cloud', llm: 'LLM APIs', llms: 'LLM APIs', agents: 'Multi-Agent Systems', genai: 'Generative AI' }

/** "Does Sanchai know X?" for a specific skill or technology. */
function skillAnswer(q: string): Reply | null {
  const words = q.replace(/[^a-z0-9.+# ]/g, ' ').split(/\s+/)
  let hit: { item: string; group: string } | undefined
  for (const w of words) {
    const alias = skillAliases[w]
    hit = allSkills.find((s) => lower(s.item) === w || lower(s.item).replace('.js', '') === w || s.item === alias)
    if (hit) break
  }
  // Also look for a technology used in a project's stack (PyTorch, FastAPI...).
  let used = projects.filter((p) => p.stack.some((t) => words.includes(lower(t)) || (hit && lower(t).includes(lower(hit.item).replace('.js', '')))))
  if (!hit && used.length === 0) return null
  const name = hit?.item ?? used[0].stack.find((t) => words.includes(lower(t)))!
  if (hit) used = used.length ? used : projects.filter((p) => p.stack.some((t) => lower(t) === lower(hit!.item)))
  const where = used.length ? ` It shows up in ${list(used.map((p) => p.title))}.` : ''
  return {
    text: hit
      ? `Yes: ${name} is part of ${profile.shortName}'s toolkit (${hit.group}).${where}`
      : `Yes: ${name} was used in ${list(used.map((p) => p.title))}.`,
    chips: used.slice(0, 2).map((p) => `Tell me about ${p.title}`),
  }
}

// Words that can follow "who is" / "about" and still mean Sanchai or this site.
const SELF_WORDS = new Set(
  `sanchai k b kb he she they him her them his their this that the a an of is are was s do does did you your yourself
  me us we i can could would please tell say know more something anything everything all give introduce who whos what about
  background summary bio profile person guy man woman human owner creator author maker developer dev engineer designer student
  candidate portfolio site website page behind here made built created really exactly just and to for in on with some
  quick short brief overview story ai full-stack full stack`.split(/\s+/),
)

/** The subject of "who is Leo?" when it isn't Sanchai, else null. */
function stranger(q: string): string | null {
  if (/\bsanchai\b/.test(q)) return null
  const rest = q.replace(/['\u2019]s\b/g, '').split(/\s+/).filter((w) => w && !SELF_WORDS.has(w))
  return rest.length ? rest.slice(0, 4).join(' ') : null
}

const unknown = (name: string): Reply => ({
  text: `I have no record of "${name}" in this station's logs. I only carry data about ${profile.shortName} and this site.`,
  chips: GREETING.chips,
})

export function answer(question: string): Reply {
  const q = ` ${lower(question).replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ')} `
  if (!q.trim()) return FALLBACK

  if (/^\s*(hi|hello|hey|yo|hola|namaste|greetings|good (morning|evening|afternoon))\b/.test(q) && q.trim().split(' ').length <= 3)
    return { text: `Hello, traveller. ${GREETING.text.replace('Docking confirmed. ', '')}`, chips: GREETING.chips }
  if (/\b(thanks|thank you|thx|cheers)\b/.test(q)) return { text: 'Any time. Safe travels through the rest of the system.' }
  if (/\b(bye|goodbye|see you)\b/.test(q)) return { text: 'Undocking. Come back any time.' }
  if (/\b(are you|you are) (a |an )?(bot|ai|human|real|llm|chatgpt|gpt)\b/.test(q) || /\bwho are you\b/.test(q))
    return {
      text: `I'm the station's onboard AI, running entirely in your browser. I answer from what this site knows about ${profile.shortName}, so I won't make things up.`,
      chips: GREETING.chips,
    }

  // Score topics: a phrase match counts more than a single word.
  let best: Topic | null = null
  let bestScore = 0
  for (const t of topics) {
    let score = 0
    for (const w of t.words) {
      const re = new RegExp(`\\b${w.replace(/[.+]/g, '\\$&')}\\b`)
      if (re.test(q)) score += w.includes(' ') ? 2 : 1
    }
    score *= t.weight ?? 1
    if (score > bestScore) {
      best = t
      bestScore = score
    }
  }

  // A named technology beats a generic topic ("does he know docker" → skill).
  const skill = skillAnswer(q)
  if (skill && (!best || bestScore <= 1 || best.answer === skills)) return skill
  // "Who is Leo?" only matched on "who": don't answer with Sanchai's bio.
  if (best?.answer === about) {
    const name = stranger(q)
    if (name) return unknown(name)
  }
  return best ? best.answer() : skill ?? FALLBACK
}
