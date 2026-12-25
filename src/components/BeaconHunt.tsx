import { useEffect, useRef, useState } from 'react'
import { BEACON_COUNT, beacons, reward, useBeacons } from '../lib/beacons'
import { chapters } from '../data/chapters'
import { emailLink, profile } from '../data/profile'
import { sound } from '../lib/sound'

/** Header tracker: "◇ 3/8". Opens a small panel with the rules and progress. */
export function BeaconTracker() {
  const found = useBeacons()
  const n = found.size
  const done = n >= BEACON_COUNT
  const [bump, setBump] = useState(false)
  const last = useRef(n)

  // Little pop each time a beacon is found.
  useEffect(() => {
    if (n > last.current) {
      setBump(true)
      const t = setTimeout(() => setBump(false), 600)
      last.current = n
      return () => clearTimeout(t)
    }
    last.current = n
  }, [n])

  return (
    <>
      <button
        type="button"
        data-tour="drones"
        popoverTarget="beacon-panel"
        aria-label={`Drone hunt: ${n} of ${BEACON_COUNT} destroyed`}
        className={`flex items-center gap-2 text-[11px] tracking-[0.25em] uppercase transition-transform ${bump ? 'scale-125' : ''}`}
      >
        <span className={done ? 'text-flare' : 'text-[#5ef2ff]'} aria-hidden="true">
          {done ? '◆' : '◇'}
        </span>
        <span className="tabular-nums">
          {n}
          <span className="text-dim">/{BEACON_COUNT}</span>
        </span>
        <span className="hidden text-dim sm:inline">Drones</span>
      </button>

      <div
        id="beacon-panel"
        popover="auto"
        className="m-auto w-[min(90vw,22rem)] rounded-sm border border-line bg-void/95 p-6 text-left text-ink backdrop:bg-void/50"
      >
        <p className="text-[10px] tracking-[0.3em] text-[#5ef2ff] uppercase">Drone hunt</p>
        <p className="mt-3 text-sm leading-relaxed text-ink/80">
          A hostile drone is lurking somewhere in every chapter, marked by a red glow. Click it to fire: three hits
          bring it down. Clear all {BEACON_COUNT} and something answers.
        </p>
        <ol className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
          {chapters.map((c, i) => (
            <li key={c.id} className={found.has(i) ? 'text-ink' : 'text-dim'}>
              <span className={found.has(i) ? 'text-[#5ef2ff]' : ''} aria-hidden="true">
                {found.has(i) ? '◆' : '◇'}
              </span>{' '}
              {String(i).padStart(2, '0')} {found.has(i) ? c.title : '???'}
            </li>
          ))}
        </ol>
        {done && (
          <button
            type="button"
            onClick={() => {
              document.getElementById('beacon-panel')?.hidePopover()
              reward.request()
            }}
            className="mt-5 mr-5 text-[10px] tracking-[0.2em] text-[#5ef2ff] uppercase underline decoration-line underline-offset-4 hover:text-flare"
          >
            Call the UFO
          </button>
        )}
        {n > 0 && (
          <button
            type="button"
            onClick={() => beacons.reset()}
            className="mt-5 text-[10px] tracking-[0.2em] text-dim uppercase underline decoration-line underline-offset-4 hover:text-flare"
          >
            Reset hunt
          </button>
        )}
      </div>
    </>
  )
}

/**
 * Hint toast after entering, and the reward when the last beacon is found.
 * Rendered once in App.
 */
export function BeaconHuntOverlay({ entered }: { entered: boolean }) {
  const found = useBeacons()
  const n = found.size
  const [hint, setHint] = useState(false)
  const [down, setDown] = useState(0) // kill toast: which count to announce (0 = hidden)
  const rewardDialog = useRef<HTMLDialogElement>(null)
  const prev = useRef(n)
  const awaitingReward = useRef(false)
  const openReward = () => {
    if (!awaitingReward.current) return
    awaitingReward.current = false
    rewardDialog.current?.showModal()
    ;[523, 659, 784, 1047].forEach((p, i) => setTimeout(() => sound.blip(p), i * 140))
  }

  // One hint per visit, a few seconds after entering, unless the hunt is done.
  useEffect(() => {
    if (!entered || beacons.get().size >= BEACON_COUNT) return
    const show = setTimeout(() => setHint(true), 2500)
    const hide = setTimeout(() => setHint(false), 10000)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [entered])

  // Hide the hint as soon as they find one; open the reward on the final beacon.
  useEffect(() => {
    if (n > prev.current) setHint(false)
    if (n > prev.current && n > 0) setDown(n)
    if (n >= BEACON_COUNT && prev.current < BEACON_COUNT) {
      // Last signal: summon the UFO, and show the reward once it has arrived
      // (or after a while regardless, in case the 3D scene can't run).
      awaitingReward.current = true
      const t = setTimeout(() => reward.request(), 900)
      const fallback = setTimeout(openReward, 22000)
      prev.current = n
      return () => {
        clearTimeout(t)
        clearTimeout(fallback)
      }
    }
    prev.current = n
  }, [n])

  // The kill toast clears itself.
  useEffect(() => {
    if (!down) return
    const t = setTimeout(() => setDown(0), 2600)
    return () => clearTimeout(t)
  }, [down])

  useEffect(
    () =>
      reward.on((e) => {
        if (e === 'settled') openReward()
      }),
    [],
  )

  return (
    <>
      <div
        role="status"
        className={`hunt-hint pointer-events-none fixed inset-x-0 top-20 z-30 lg:top-26 flex justify-center px-4 transition-all duration-700 ${
          hint ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
        }`}
      >
        {hint && (
          <p className="rounded-full border border-[#5ef2ff]/40 bg-void/80 px-4 py-2 text-[11px] tracking-[0.15em] text-ink/90 backdrop-blur-md">
            <span className="text-[#5ef2ff]">◇</span> {BEACON_COUNT} hostile drones are hiding in this system — one per
            chapter. Can you take them all down?
          </p>
        )}
      </div>

      {/* Kill confirmation, HUD style */}
      <div
        role="status"
        className={`pointer-events-none fixed inset-x-0 top-[38%] z-30 flex justify-center px-4 transition-all duration-500 ${
          down ? 'scale-100 opacity-100' : 'scale-110 opacity-0'
        }`}
      >
        {down > 0 && (
          <div key={down} className="kill-toast text-center">
            <p className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">Drone down</p>
            <p className="mt-2 text-[11px] tracking-[0.4em] text-[#ff6a5f] uppercase tabular-nums">
              {down >= BEACON_COUNT ? 'Sky clear · all drones destroyed' : `${down}/${BEACON_COUNT} · ${BEACON_COUNT - down} remaining`}
            </p>
          </div>
        )}
      </div>

      <dialog
        ref={rewardDialog}
        aria-labelledby="reward-title"
        onClick={(e) => {
          if (e.target === rewardDialog.current) rewardDialog.current?.close()
        }}
        className="project-dossier-reward m-auto w-[min(92vw,30rem)] rounded-sm border border-[#5ef2ff]/40 bg-void/95 p-0 text-ink backdrop:bg-void/70 backdrop:backdrop-blur-sm"
      >
        <div className="reward-body p-8 text-center sm:p-10">
          <p className="text-[10px] tracking-[0.3em] text-[#5ef2ff] uppercase">All {BEACON_COUNT} drones destroyed</p>
          <h2 id="reward-title" className="mt-4 font-display text-4xl leading-[0.95] font-extrabold tracking-tight sm:text-5xl">
            Mission complete
          </h2>
          <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-ink/80">
            The sky is clear — and something out there noticed. You explored every corner of this little universe,
            and that same curiosity is how I work: look closely, find the hidden detail, ship something people enjoy.
            Let's build something together.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <a
              href={emailLink('Destroyed all 8 drones')}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-flare px-6 py-3 text-[11px] font-semibold tracking-[0.2em] text-void uppercase transition-transform hover:scale-105"
            >
              Send a transmission
            </a>
            <button
              type="button"
              onClick={() => rewardDialog.current?.close()}
              className="rounded-full border border-line px-6 py-3 text-[11px] tracking-[0.2em] uppercase transition-colors hover:border-flare hover:text-flare"
            >
              Keep exploring
            </button>
          </div>
          {/* The address in plain sight, for visitors without an email app to open. */}
          <p className="mt-6 text-[11px] tracking-[0.2em] text-dim uppercase">
            Or write to{' '}
            <a
              href={emailLink('Destroyed all 8 drones')}
              target="_blank"
              rel="noreferrer"
              className="text-ink normal-case tracking-normal underline decoration-line underline-offset-4 transition-colors select-all hover:text-flare hover:decoration-flare"
            >
              {profile.email}
            </a>
          </p>
        </div>
      </dialog>
    </>
  )
}
