import { useState, type ReactNode } from 'react'
import { emailLink, profile, modelCredits, resumeUrl } from '../data/profile'
import { skillGroups } from '../data/skills'
import { projects } from '../data/projects'
import { certifications, experience, hackathons } from '../data/experience'
import { projectStore } from '../lib/projectStore'
import { sound } from '../lib/sound'
import { BEACON_COUNT, useBeacons } from '../lib/beacons'
import { chapters } from '../data/chapters'
import { stationChat } from '../components/StationChat'

// The detailed content under each chapter's title.

/** Glass panel so text stays readable over the 3D scene. */
export function Panel({ children, className = '', needs3d = false }: { children: ReactNode; className?: string; needs3d?: boolean }) {
  return (
    <div data-needs-3d={needs3d || undefined} className={`rounded-sm border border-line bg-void/55 p-5 text-left backdrop-blur-md sm:p-6 ${className}`}>{children}</div>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-[10px] tracking-[0.3em] text-dim uppercase">{children}</h3>
}

function Chip({ children }: { children: ReactNode }) {
  return <li className="rounded-full border border-line px-3 py-1 text-[11px] text-ink/85">{children}</li>
}

function LaunchContent() {
  return (
    <p className="mt-5 text-[11px] tracking-[0.3em] text-dim uppercase">
      {profile.role} · {profile.location}
    </p>
  )
}

function LiftoffContent() {
  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-4">
        {profile.stats.map((s) => (
          <div key={s.label} className="bg-void/70 p-4 backdrop-blur-md">
            <dt className="text-[10px] tracking-[0.2em] text-dim uppercase">{s.label}</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold text-flare">{s.value}</dd>
          </div>
        ))}
      </dl>
      <DroneBriefing />
    </>
  )
}

/** A small hostile drone: dome, red sensor eye, side thrusters. */
function DroneIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="drone-eye" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffd2c8" />
          <stop offset="0.35" stopColor="#ff3b30" />
          <stop offset="1" stopColor="#ff3b30" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#drone-eye)" opacity="0.25" className="drone-pulse" />
      <rect x="6" y="28" width="10" height="8" rx="2" fill="#2a2d36" stroke="#6b7180" strokeWidth="1" />
      <rect x="48" y="28" width="10" height="8" rx="2" fill="#2a2d36" stroke="#6b7180" strokeWidth="1" />
      <circle cx="32" cy="32" r="15" fill="#1d2029" stroke="#8a91a3" strokeWidth="1.5" />
      <path d="M19 30 a13 13 0 0 1 26 0" fill="none" stroke="#b9c0d0" strokeWidth="1" opacity="0.6" />
      <circle cx="32" cy="34" r="5.5" fill="url(#drone-eye)" />
      <circle cx="32" cy="34" r="2" fill="#fff1ec" />
    </svg>
  )
}

/** Side mission card: the drone hunt rules and live progress. */
function DroneBriefing() {
  const found = useBeacons()
  const n = found.size
  const done = n >= BEACON_COUNT
  return (
    <Panel className="mt-4 border-[#ff3b30]/30" needs3d>
      <div className="flex items-start gap-4">
        <DroneIcon />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] tracking-[0.3em] text-[#ff6a5f] uppercase">Side mission · Drone hunt</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">
            {done ? (
              <>All {BEACON_COUNT} drones are down and the sky is clear. Visit the last chapter to see who answered.</>
            ) : (
              <>
                {BEACON_COUNT} hostile drones are hiding along this route, one per chapter, each marked by a red glow.{' '}
                <span className="text-ink">Click one to fire: three hits bring it down.</span> Clear them all and
                something comes out of the black hole.
              </>
            )}
          </p>
        </div>
      </div>
      <ol className="mt-4 grid grid-cols-8 gap-1" aria-label={`${n} of ${BEACON_COUNT} drones destroyed`}>
        {chapters.map((c, i) => (
          <li key={c.id} title={`${String(i).padStart(2, '0')} ${c.title}${found.has(i) ? ' · destroyed' : ''}`}>
            <span
              className={`block h-1.5 rounded-full transition-colors duration-500 ${found.has(i) ? 'bg-[#ff3b30]' : 'bg-line'}`}
            />
            <span className={`mt-1 block text-center text-[9px] tabular-nums ${found.has(i) ? 'text-[#ff6a5f]' : 'text-dim'}`}>
              {String(i).padStart(2, '0')}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between text-[11px] tracking-[0.15em] uppercase">
        <span className="text-dim">
          <span className="text-ink tabular-nums">{n}</span>/{BEACON_COUNT} destroyed
        </span>
        <button
          type="button"
          popoverTarget="beacon-panel"
          className="underline decoration-line underline-offset-4 transition-colors hover:text-flare"
        >
          Mission log
        </button>
      </div>
    </Panel>
  )
}

function HomeContent() {
  return (
    <Panel className="mt-8 space-y-6">
      <div className="space-y-3 text-sm leading-relaxed text-ink/80">
        {profile.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <div>
        <Label>Education</Label>
        <ul className="space-y-3">
          {profile.education.map((e) => (
            <li key={e.school} className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span>
                <span className="text-ink">{e.school}</span>
                <span className="block text-xs text-dim">
                  {e.detail} · {e.place}
                </span>
              </span>
              <span className="text-xs text-dim tabular-nums">{e.years}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <Label>Interests</Label>
          <ul className="flex flex-wrap gap-2">
            {profile.interests.map((i) => (
              <Chip key={i}>{i}</Chip>
            ))}
          </ul>
        </div>
        <div>
          <Label>Speaks</Label>
          <ul className="flex flex-wrap gap-2">
            {profile.languages.map((l) => (
              <Chip key={l}>{l}</Chip>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  )
}

function SkillsContent() {
  return (
    <Panel className="mt-8 space-y-5">
      {skillGroups.map((g) => (
        <div key={g.name}>
          <Label>{g.name}</Label>
          <ul className="flex flex-wrap gap-2">
            {g.items.map((i) => (
              <Chip key={i}>{i}</Chip>
            ))}
          </ul>
        </div>
      ))}
    </Panel>
  )
}

function ProjectsContent() {
  return (
    <ol className="mt-8 divide-y divide-line overflow-hidden rounded-sm border border-line bg-void/55 text-left backdrop-blur-md">
      {projects.map((p, i) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => {
              sound.blip(700 + i * 40)
              projectStore.open(p.id)
            }}
            onMouseEnter={() => sound.blip(900 + i * 30)}
            className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/5 focus-visible:bg-white/5"
          >
            <span className="text-[11px] text-dim tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            <span className="flex-1">
              <span className="block font-display text-lg font-bold transition-colors group-hover:text-flare">{p.title}</span>
              <span className="block text-xs text-dim">{p.summary}</span>
            </span>
            <span aria-hidden="true" className="text-dim transition-transform group-hover:translate-x-1 group-hover:text-flare">
              →
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function InternshipContent() {
  return (
    <ol className="mt-8 space-y-4 text-left">
      {experience.map((e, i) => (
        <li key={e.org}>
          <Panel className="relative overflow-hidden">
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 h-full w-0.5 bg-gradient-to-b from-flare to-flare/0"
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="text-[10px] tracking-[0.3em] text-dim uppercase">
                Mission {String(i + 1).padStart(2, '0')} · {e.when}
              </p>
              <p className="text-[10px] tracking-[0.3em] text-dim uppercase">{e.place}</p>
            </div>
            <h3 className="mt-3 font-display text-xl leading-tight font-bold">{e.org}</h3>
            <p className="text-xs text-flare">{e.role}</p>
            <ul className="mt-4 space-y-2 text-[13px] leading-relaxed text-ink/80">
              {e.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-flare" aria-hidden="true" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            {e.stack && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tools used">
                {e.stack.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </ul>
            )}
          </Panel>
        </li>
      ))}
    </ol>
  )
}

function AchievementsContent() {
  const [winner, ...rest] = hackathons
  return (
    <div className="mt-8 space-y-4 text-left">
      {/* The podium finish, featured */}
      <Panel className="relative overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-4 -right-2 font-display text-[7rem] leading-none font-extrabold text-transparent [-webkit-text-stroke:1px_rgba(255,138,61,0.3)]"
        >
          3rd
        </span>
        <p className="text-[10px] tracking-[0.3em] text-flare uppercase">Podium · {winner.when}</p>
        <h3 className="mt-2 font-display text-xl font-bold">{winner.name}</h3>
        <p className="text-xs text-dim">{winner.by}</p>
      </Panel>

      <Panel>
        <Label>Hackathons</Label>
        <ul className="divide-y divide-line">
          {rest.map((h) => (
            <li key={h.name} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 text-[13px]">
              <span>
                <span className="text-ink">{h.name}</span>
                <span className="block text-[11px] text-dim">{h.by}</span>
              </span>
              <span className="text-[11px] text-dim tabular-nums">{h.when}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <div>
        <Label>Certifications</Label>
        <ul className="grid gap-2 sm:grid-cols-2">
          {certifications.map((c) => (
            <li key={c.name} className="rounded-sm border border-line bg-void/55 p-3.5 backdrop-blur-md">
              <p className="text-[10px] tracking-[0.2em] text-flare uppercase">{c.by}</p>
              <p className="mt-1 text-[12px] leading-snug text-ink">{c.name}</p>
              <p className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-dim">
                <span>
                  {c.when}
                  {c.id && <span className="ml-2 tabular-nums">· ID {c.id}</span>}
                </span>
                {c.links && (
                  <span className="flex gap-3">
                    {c.links.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${l.label === 'Verify' ? 'Verify' : `Verify ${l.label}`}: ${c.name} (opens in a new tab)`}
                        className="whitespace-nowrap underline decoration-line underline-offset-4 hover:text-flare"
                      >
                        {l.label === 'Verify' ? 'Verify' : `Verify ${l.label}`} ↗
                      </a>
                    ))}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ContactContent() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      sound.blip(880)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.open(emailLink(), '_blank', 'noopener')
    }
  }
  return (
    <div className="mt-10 flex flex-col items-center gap-8">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <a
          data-tour="contact"
          href={emailLink()}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-flare px-6 py-3 text-xs font-semibold tracking-[0.2em] text-void uppercase transition-transform hover:scale-105"
        >
          Send a transmission
        </a>
        <button
          type="button"
          onClick={copy}
          className="rounded-full border border-line px-6 py-3 text-xs tracking-[0.2em] uppercase transition-colors hover:border-flare hover:text-flare"
        >
          <span aria-live="polite">{copied ? 'Copied ✓' : profile.email}</span>
        </button>
        <button
          type="button"
          onClick={() => stationChat.open()}
          className="rounded-full border border-[#5ef2ff]/50 px-6 py-3 text-xs tracking-[0.2em] text-[#5ef2ff] uppercase transition-colors hover:bg-[#5ef2ff] hover:text-void"
        >
          Ask the Station AI
        </button>
        <a
          href={resumeUrl}
          download="Sanchai_KB_Resume.pdf"
          className="rounded-full border border-line px-6 py-3 text-xs tracking-[0.2em] uppercase transition-colors hover:border-flare hover:text-flare"
        >
          Download resume ↓
        </a>
      </div>
      <ul className="flex gap-6 text-[11px] tracking-[0.2em] uppercase">
        {profile.links
          .filter((l) => l.label !== 'Email')
          .map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noreferrer" className="text-dim transition-colors hover:text-flare">
                {l.label} ↗
              </a>
            </li>
          ))}
        <li className="xl:hidden">
          <button type="button" popoverTarget="credits-popover" className="tracking-[0.2em] text-dim uppercase hover:text-flare">
            Credits
          </button>
        </li>
      </ul>
      {/* Phones: the ship covers the bottom of the screen, so credits open in a popup. */}
      <div
        id="credits-popover"
        popover="auto"
        className="m-auto w-[min(88vw,22rem)] rounded-sm border border-line bg-void/95 p-5 text-left text-[11px] leading-relaxed text-ink/80 backdrop:bg-void/50"
      >
        <p className="mb-2 text-[10px] tracking-[0.3em] text-flare uppercase">Credits</p>
        <p>
          © {new Date().getFullYear()} {profile.name}. 3D models from Sketchfab:
        </p>
        <ul className="mt-2 space-y-1 text-dim">
          {modelCredits.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Model credits, required by the Sketchfab Standard licence. */
export function Credits() {
  return (
    <footer className="absolute bottom-24 left-8 hidden max-w-xs text-left text-[10px] leading-relaxed text-dim/70 xl:block">
      <p>
        © {new Date().getFullYear()} {profile.name}. 3D models from Sketchfab: {modelCredits.join(' · ')}.
      </p>
    </footer>
  )
}

export const chapterContent: Record<string, () => ReactNode> = {
  launch: LaunchContent,
  liftoff: LiftoffContent,
  home: HomeContent,
  nebula: SkillsContent,
  systems: ProjectsContent,
  living: InternshipContent,
  achievements: AchievementsContent,
  signal: ContactContent,
}
