// The Living Planet chapter: roles, certifications and hackathons.
export const experience = [
  {
    role: 'Software Intern',
    org: 'ACA Technologies',
    place: 'Chennai',
    when: 'Jun – Aug 2026',
    stack: ['Electron', 'React', 'TypeScript', 'FastAPI', 'Ollama', 'Tesseract OCR'],
    points: [
      'Built DocGen, a local-first Windows desktop app (Electron, React, TypeScript, FastAPI) that automates document workflows.',
      'PO field extraction with PDF/DOCX parsing, Tesseract OCR and an on-device LLM (Ollama).',
      'Template-driven PDF/DOCX generation, trainer / intern / finance modules with SMTP email, and a Windows installer.',
    ],
  },
  {
    role: 'Software Intern',
    org: 'Stabilitas Solvents & Chemicals',
    place: 'Tirupati',
    when: 'Mar – Apr 2025',
    stack: ['DBMS', 'SQL', 'Database design'],
    points: [
      'Hands-on database design, querying, optimisation and system management.',
      'Worked with the technical team to build a customised DBMS solution for the organisation.',
    ],
  },
]

type Cert = {
  name: string
  by: string
  when: string
  /** Credential ID to quote on the issuer's verification page. */
  id?: string
  links?: { label: string; url: string }[]
}

// Verify links are the ones on the resume (Credly badges, Salesforce Trailhead).
export const certifications: Cert[] = [
  {
    name: 'Salesforce Certified Agentforce Specialist',
    by: 'Salesforce',
    when: 'Dec 2025',
    id: '7204077',
    links: [{ label: 'Verify', url: 'https://sforce.co/verifycerts' }],
  },
  { name: 'Cloud-Based CRM and SaaS with Internship', by: 'TechForce Academy Australia', when: 'Aug – Nov 2025' },
  {
    name: 'AWS Academy Graduate — Data Engineering & Generative AI Foundations',
    by: 'AWS Academy',
    when: 'Mar 2026',
    links: [
      { label: 'Data Eng.', url: 'https://www.credly.com/badges/850134c5-98c1-4117-9aaf-db366bc3c05e' },
      { label: 'Gen AI', url: 'https://www.credly.com/badges/fad5c510-2a96-47b4-90c2de00ab55fe73' },
    ],
  },
  {
    name: 'Google Cloud Computing Foundations',
    by: 'Google Cloud',
    when: 'Apr 2026',
    links: [{ label: 'Verify', url: 'https://www.credly.com/badges/deacdd31-fd7d-4373-bb07-b2a452f2ec5a' }],
  },
  {
    name: 'Google Cloud Engineering Certificate',
    by: 'Google Cloud',
    when: 'Apr 2026',
    links: [{ label: 'Verify', url: 'https://www.credly.com/badges/f394e856-9235-4f3b-ab42-85eb5ca933d3' }],
  },
]

export const hackathons = [
  { name: '3rd Place — SRM SDG Hackathon', by: 'School of Computing, SRMIST', when: 'Nov 2024' },
  { name: 'TechXcelerate Hackathon', by: 'BITS Pilani, Hyderabad', when: 'Mar 2025' },
  { name: 'IdeaSpark Hackathon', by: 'Founders Club, SRMIST', when: 'Mar 2025' },
  { name: "HACKRIX '25 Open Innovation", by: 'SRMIST & Techvantage', when: 'Oct 2025' },
]
