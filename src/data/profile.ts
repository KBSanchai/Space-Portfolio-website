// Personal details, from the resume. The phone number is left out on purpose:
// a public site gets scraped, and email + LinkedIn are enough to reach you.
const EMAIL = 'kbsanchai12@gmail.com'

/**
 * Link that starts an email to Sanchai. It opens Gmail's compose window in a new
 * tab: a plain mailto: link does nothing for the many visitors whose computer has
 * no email app set up (the address is always shown on screen as well).
 */
export function emailLink(subject?: string) {
  const q = new URLSearchParams({ view: 'cm', fs: '1', to: EMAIL })
  if (subject) q.set('su', subject)
  return `https://mail.google.com/mail/?${q}`
}

export const profile = {
  name: 'Sanchai K B',
  shortName: 'Sanchai',
  role: 'AI & Full-Stack Developer',
  location: 'Chennai, India',
  email: EMAIL,
  intro:
    'Computer Science (AI & ML) student at SRM Institute of Science and Technology. I build AI products that run where the data lives — local LLMs, computer vision and full-stack apps that ship.',
  about: [
    'I build AI that works where people are, not just in the cloud: local LLMs that keep business documents on the device, computer vision that spots a sick crop, and a translator that turns Indian Sign Language into speech right in the browser.',
    'I am in the final stretch of a B.Tech in Computer Science and Engineering (AI & ML) at SRMIST, Chennai. Lately I am drawn to generative AI, knowledge graphs and AI-driven databases: getting structured data to answer plain-language questions.',
  ],
  interests: ['Generative AI & LLMs', 'AI-driven databases', 'NLP with structured data', 'Knowledge graphs', 'Data engineering'],
  languages: ['English', 'Tamil', 'Hindi'],
  education: [
    { school: 'SRM Institute of Science and Technology', detail: 'B.Tech CSE (AI & ML)', place: 'Chennai', years: '2023 – 2027' },
    { school: 'Maharishi International Residential School', detail: 'CBSE', place: 'Kanchipuram', years: '2017 – 2023' },
  ],
  stats: [
    { value: '5', label: 'Projects shipped' },
    { value: '2', label: 'Internships' },
    { value: '5', label: 'Certifications' },
    { value: '4', label: 'Hackathons' },
  ],
  links: [
    { label: 'Email', href: emailLink() },
    { label: 'GitHub', href: 'https://github.com/KBSanchai' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/sanchaikb' },
  ],
}

// Attribution for the 3D models (Sketchfab Standard and CC-BY-4.0 licences).
// Web copy of the resume, made without the phone number (see public/).
export const resumeUrl = '/Sanchai_KB_Resume.pdf'

export const modelCredits = [
  'Light Fighter — akselmot',
  'Spaceship 32 — abhayexe',
  'Graviom — WeSVa',
  'Desert colony — Kerem Kavalci',
  'Earth-like, fire & pixel planets — northlogic, AstroJar',
  'PBR planets — mohamedhussien',
  'Space station — boxgizmo',
  'UFO flying saucer — BlackHawk0512',
  'SciFi Drone — Badge 3D Art',
  'Space maintenance robot — norbyscook (CC BY 4.0)',
  'Theia Prime F black hole — ADITYA 3D (CC BY 4.0)',
]
