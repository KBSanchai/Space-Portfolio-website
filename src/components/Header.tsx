import { BeaconTracker } from './BeaconHunt'
import { resumeUrl } from '../data/profile'

type Props = {
  soundOn: boolean
  onToggleSound: () => void
  onHome: () => void
}

export function Header({ soundOn, onToggleSound, onHome }: Props) {
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-linear-to-b from-void via-void/80 to-transparent px-4 py-5 sm:px-8 lg:bg-none">
      <a
        href="#launch"
        onClick={(e) => {
          e.preventDefault()
          onHome()
        }}
        className="group flex items-baseline gap-3"
        aria-label="Sanchai — back to launch"
      >
        <span className="font-display text-lg font-extrabold tracking-tight">SANCHAI</span>
        <span className="hidden text-[10px] tracking-[0.3em] text-dim uppercase transition-colors group-hover:text-flare sm:inline">
          Mission Log
        </span>
      </a>

      <div className="flex items-center gap-4 sm:gap-8">
      <a
        data-tour="resume"
        href={resumeUrl}
        target="_blank"
        rel="noopener"
        className="hidden items-center gap-2 text-[11px] tracking-[0.25em] whitespace-nowrap uppercase transition-colors hover:text-flare sm:flex"
        aria-label="Resume (PDF, opens in a new tab)"
      >
        <span className="text-flare" aria-hidden="true">↓</span>
        <span>Resume</span>
      </a>
      <span data-needs-3d className="contents">
        <BeaconTracker />
      </span>
      <button
        data-tour="sound"
        onClick={onToggleSound}
        className="flex items-center gap-2 text-[11px] tracking-[0.2em] whitespace-nowrap uppercase sm:gap-3 sm:tracking-[0.25em]"
        aria-pressed={soundOn}
        aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
      >
        <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="h-full w-[2px] origin-bottom bg-ink"
              style={{
                animation: soundOn ? `bar ${0.7 + i * 0.17}s ease-in-out ${i * 0.1}s infinite` : 'none',
                transform: soundOn ? undefined : 'scaleY(0.25)',
              }}
            />
          ))}
        </span>
        <span>
          Sound <span className={soundOn ? 'text-flare' : 'text-dim'}>{soundOn ? 'on' : 'off'}</span>
        </span>
      </button>
      </div>
    </header>
  )
}
