import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { keysBusy } from '../lib/cinema'
import { sound } from '../lib/sound'
import { complete, execute, type Line, type Ship } from '../lib/terminal'

type Props = {
  ship: Ship
  onOpenChange: (open: boolean) => void
}

type Entry = { id: number; command?: string; lines: Line[] }

const WELCOME: Line[] = [
  { text: 'Ship terminal online.', tone: 'accent' },
  { text: 'Type a command and press Enter, or tap one below. Start with help.' },
]
const QUICK = ['help', 'about', 'projects', 'warp', 'resume', 'contact']
const KEEP = 60 // entries kept on screen

const tones = { dim: 'text-dim', accent: 'text-flare', error: 'text-[#ff8a80]' }

function Output({ line, onRun }: { line: Line; onRun: (command: string) => void }) {
  const link = 'underline decoration-ink/25 underline-offset-4 transition-colors hover:text-flare hover:decoration-flare'
  const text = line.url ? (
    <a href={line.url} target="_blank" rel="noreferrer" className={link}>
      {line.text} ↗
    </a>
  ) : line.run ? (
    <button type="button" onClick={() => onRun(line.run!)} className={`text-left ${link}`}>
      {line.text}
    </button>
  ) : (
    line.text
  )
  const tone = line.tone ? tones[line.tone] : 'text-ink/90'
  if (!line.label) return <p className={`min-h-[1em] ${tone}`}>{text}</p>
  return (
    <p className={`sm:flex sm:gap-4 ${tone}`}>
      <span className="mr-3 shrink-0 text-[#5ef2ff] sm:mr-0 sm:w-40">{line.label}</span>
      <span className="min-w-0">{text}</span>
    </p>
  )
}

// A command line for the ship: explore the site by typing. Opens from the
// header, the phone button, or the T key.
export function Terminal({ ship, onOpenChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const phoneButton = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)
  const leaving = useRef(0)
  const [entries, setEntries] = useState<Entry[]>([{ id: 0, lines: WELCOME }])
  const [draft, setDraft] = useState('')
  // Up and Down step through what was typed before.
  const past = useRef<string[]>([])
  const at = useRef(0)

  const show = useCallback(() => {
    const d = dialog.current
    if (!d || d.open) return
    sound.blip(660)
    d.showModal()
    // On touch screens, focusing would throw the keyboard over the commands.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus()
    onOpenChange(true)
  }, [onOpenChange])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (phoneButton.current?.closest('[inert]') || keysBusy(e.target)) return
      e.preventDefault() // or the "t" lands in the input
      show()
    }
    window.addEventListener('keydown', down)
    return () => {
      window.removeEventListener('keydown', down)
      clearTimeout(leaving.current)
    }
  }, [show])

  useEffect(() => {
    // Start at the top of the latest answer, so a long one reads from its first line.
    const el = log.current
    const last = el?.lastElementChild
    if (el && last) el.scrollTop += last.getBoundingClientRect().top - el.getBoundingClientRect().top - 12
  }, [entries])

  const run = (command: string) => {
    const text = command.trim()
    if (!text || leaving.current) return
    setDraft('')
    if (past.current.at(-1) !== text) past.current.push(text)
    at.current = past.current.length
    const r = execute(text, ship)
    sound.blip(r.lines[0]?.tone === 'error' ? 300 : 820)
    if (r.clear) setEntries([])
    else setEntries((all) => [...all, { id: nextId.current++, command: text, lines: r.lines }].slice(-KEEP))
    if (r.visit) window.open(r.visit, '_blank', 'noopener')
    if (r.leave) {
      // Long enough to read the last line before the terminal closes.
      const leave = r.leave
      leaving.current = window.setTimeout(() => {
        leaving.current = 0
        dialog.current?.close()
        leave()
      }, r.lines.length ? 650 : 0)
    }
  }

  const recall = (step: number) => {
    at.current = Math.min(Math.max(at.current + step, 0), past.current.length)
    setDraft(past.current[at.current] ?? '')
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      recall(e.key === 'ArrowUp' ? -1 : 1)
    } else if (e.key === 'Tab' && !e.shiftKey && draft) {
      // Only when there's something to finish: otherwise Tab moves on as usual.
      const done = complete(draft, ship)
      if (done === null) return
      e.preventDefault()
      setDraft(done)
    }
  }

  return (
    <>
      <button
        type="button"
        data-tour="terminal"
        onClick={show}
        aria-haspopup="dialog"
        aria-keyshortcuts="T"
        className="fixed top-14 right-48 z-30 hidden h-9 items-center gap-2 text-[11px] tracking-[0.25em] uppercase transition-colors hover:text-flare lg:flex"
      >
        <span className="tracking-normal text-[#5ef2ff]" aria-hidden="true">&gt;_</span>
        Terminal
        <span className="rounded-xs border border-line px-1.5 text-[10px] tracking-normal text-dim">T</span>
      </button>
      <button
        ref={phoneButton}
        type="button"
        data-tour="terminal"
        onClick={show}
        aria-haspopup="dialog"
        aria-label="Terminal"
        className="warp-button fixed bottom-16 left-27 z-30 grid h-10 w-12 place-items-center rounded-full border border-[#5ef2ff]/50 bg-void/75 text-xs text-[#5ef2ff] backdrop-blur-sm lg:hidden"
      >
        &gt;_
      </button>

      {/* Outside #root, so clicks in here never reach the 3D scene behind it. */}
      {createPortal(
        <dialog
          ref={dialog}
          aria-labelledby="terminal-title"
          onClose={() => {
            // Closed by hand before a command could act: drop the command.
            clearTimeout(leaving.current)
            leaving.current = 0
            onOpenChange(false)
          }}
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current?.close()
          }}
          className="ship-terminal m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-[#5ef2ff]/40 bg-void/95 p-0 text-ink backdrop:bg-void/50 sm:m-auto sm:h-[min(34rem,82svh)] sm:w-[min(92vw,50rem)] sm:rounded-sm sm:border"
        >
          <div className="dossier-grid flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-line py-2 pr-2 pl-4 sm:pl-5">
              <h2 id="terminal-title" className="text-[11px] tracking-[0.25em] uppercase">
                <span className="tracking-normal text-[#5ef2ff]" aria-hidden="true">&gt;_ </span>
                Ship terminal
              </h2>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close terminal"
                className="grid size-10 place-items-center text-dim transition-colors hover:text-flare"
              >
                ✕
              </button>
            </div>

            <div
              ref={log}
              role="log"
              tabIndex={0}
              aria-label="Terminal output"
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 text-[13px] leading-relaxed break-words sm:px-5"
            >
              {entries.map((e) => (
                <div key={e.id} className="space-y-1">
                  {e.command && (
                    <p className="text-dim">
                      <span className="text-flare" aria-hidden="true">&gt; </span>
                      {e.command}
                    </p>
                  )}
                  {e.lines.map((l, i) => (
                    <Output key={i} line={l} onRun={run} />
                  ))}
                </div>
              ))}
            </div>

            <div className="border-t border-line px-4 pt-3 pb-4 sm:px-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  run(draft)
                }}
                className="flex items-center gap-2"
              >
                <span className="text-flare" aria-hidden="true">&gt;</span>
                <label htmlFor="terminal-input" className="sr-only">
                  Command
                </label>
                <input
                  ref={input}
                  id="terminal-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="help"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  maxLength={200}
                  className="h-10 min-w-0 flex-1 bg-transparent text-base text-ink caret-[#5ef2ff] outline-none! placeholder:text-dim/60 sm:text-sm"
                />
              </form>
              <div className="mt-1 flex flex-wrap gap-2">
                {QUICK.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => run(c)}
                    className="h-8 rounded-full border border-[#5ef2ff]/35 px-3 text-[11px] text-ink/85 transition-colors hover:border-[#5ef2ff] hover:text-[#5ef2ff]"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
