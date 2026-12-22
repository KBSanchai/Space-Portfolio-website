// One entry per chapter of the journey. Detailed content for each chapter
// lives in src/chapters/ChapterContent.tsx and the other files in src/data.
export type Chapter = {
  id: string
  title: string
  kicker: string
  body: string
  align: 'left' | 'right' | 'center'
}

export const chapters: Chapter[] = [
  {
    id: 'launch',
    title: 'Sanchai K B',
    kicker: 'Mission Log',
    body: 'A portfolio told as one flight through a small universe. Scroll to launch.',
    align: 'center',
  },
  {
    id: 'liftoff',
    title: 'Liftoff',
    kicker: 'Pilot profile',
    body: 'Computer Science (AI & ML) student at SRMIST. I build AI products that run where the data lives — local LLMs, computer vision and full-stack apps that ship.',
    align: 'left',
  },
  {
    id: 'home',
    title: 'Home Planet',
    kicker: 'About',
    body: 'Where it started, and what keeps me building.',
    align: 'right',
  },
  {
    id: 'nebula',
    title: 'Tech Nebula',
    kicker: 'Skills',
    body: 'The languages, frameworks and tools I fly with.',
    align: 'left',
  },
  {
    id: 'systems',
    title: 'Project Systems',
    kicker: 'Work',
    body: 'Every project is a moon. Click one — here or in space — to open its log.',
    align: 'right',
  },
  {
    id: 'living',
    title: 'Living Planet',
    kicker: 'Internships',
    body: 'Where the work grew roots: real teams, real users, shipped software.',
    align: 'left',
  },
  {
    id: 'achievements',
    title: 'Constellation',
    kicker: 'Achievements',
    body: 'Hackathons and certifications — each one a star on the map.',
    align: 'right',
  },
  {
    id: 'signal',
    title: 'Deep Space Signal',
    kicker: 'Contact',
    body: 'The beacon is on. Internships, collaborations or just a hello — send a transmission and I will answer.',
    align: 'center',
  },
]
