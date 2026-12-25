import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { answer, GREETING, type Reply } from '../lib/stationBot'
import { projectStore } from '../lib/projectStore'
import { sound } from '../lib/sound'

// Opening the station chat from anywhere (the 3D station, the contact chapter).
let open = false
const subs = new Set<() => void>()
export const stationChat = {
  open() {
    open = true
    subs.forEach((f) => f())
  },
  close() {
    open = false
    subs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
  get: () => open,
}

type Message = { from: 'bot' | 'you'; reply: Reply; id: number }

/** Bot text appears as if transmitted, a few characters at a time. */
export function Transmission({ text, onDone }: { text: string; onDone: () => void }) {
  const [n, setN] = useState(0)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(text.length)
      done.current()
      return
    }
    let i = 0
    const id = window.setInterval(() => {
      i = Math.min(text.length, i + 3)
      setN(i)
      if (i >= text.length) {
        window.clearInterval(id)
        done.current()
      }
    }, 16)
    return () => window.clearInterval(id)
  }, [text])
  return <>{text.slice(0, n)}</>
}

export function StationChat({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const isOpen = useSyncExternalStore(stationChat.subscribe, stationChat.get)
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)
  const [messages, setMessages] = useState<Message[]>([{ from: 'bot', reply: GREETING, id: 0 }])
  const [typing, setTyping] = useState(false)
  const [settled, setSettled] = useState<Set<number>>(() => new Set())
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (isOpen && !d.open) {
      d.showModal()
      onOpenChange(true)
      sound.blip(740)
      setTimeout(() => input.current?.focus(), 50)
    } else if (!isOpen && d.open) {
      d.close()
    }
  }, [isOpen, onOpenChange])

  // Keep the latest message in view.
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' })
  }, [messages, typing, settled])

  const ask = (q: string) => {
    const text = q.trim()
    if (!text || typing) return
    setDraft('')
    setMessages((m) => [...m, { from: 'you', reply: { text }, id: nextId.current++ }])
    setTyping(true)
    sound.blip(600)
    // A short "processing" beat makes it feel like a reply, not a lookup.
    window.setTimeout(() => {
      setTyping(false)
      setMessages((m) => [...m, { from: 'bot', reply: answer(text), id: nextId.current++ }])
      sound.blip(880)
    }, 450 + Math.random() * 350)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(draft)
  }

  const last = messages[messages.length - 1]

  return (
    <dialog
      ref={dialog}
      aria-labelledby="station-chat-title"
      onClose={() => {
        stationChat.close()
        onOpenChange(false)
      }}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close()
      }}
      className="project-dossier station-chat m-0 ml-auto h-dvh max-h-none w-full max-w-[30rem] border-l border-[#5ef2ff]/30 bg-void/95 p-0 text-ink backdrop:bg-void/60 backdrop:backdrop-blur-sm"
    >
      <div className="dossier-content flex h-full flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] tracking-[0.3em] text-[#5ef2ff] uppercase">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#5ef2ff] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#5ef2ff]" />
              </span>
              Online · Deep Space Station
            </p>
            <h2 id="station-chat-title" className="mt-1 font-display text-2xl font-extrabold tracking-tight">
              Station AI
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="rounded-full border border-line px-3 py-1.5 text-xs transition-colors hover:border-flare hover:text-flare"
            aria-label="Close the station chat"
          >
            ✕
          </button>
        </div>

        {/* Messages */}
        <div ref={log} data-lenis-prevent className="dossier-grid flex-1 space-y-4 overflow-y-auto px-6 py-6" aria-live="polite">
          {messages.map((m) =>
            m.from === 'you' ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-sm rounded-br-none bg-flare px-4 py-2.5 text-sm text-void">{m.reply.text}</p>
              </div>
            ) : (
              <div key={m.id} className="max-w-[92%]">
                <p className="mb-1.5 text-[9px] tracking-[0.3em] text-dim uppercase">Station AI</p>
                <div className="rounded-sm rounded-tl-none border border-[#5ef2ff]/25 bg-[#5ef2ff]/[0.04] px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-ink/90">
                  {settled.has(m.id) ? (
                    m.reply.text
                  ) : (
                    <Transmission text={m.reply.text} onDone={() => setSettled((s) => new Set(s).add(m.id))} />
                  )}
                </div>
                {settled.has(m.id) && (m.reply.links?.length || m.reply.project) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.reply.project && (
                      <button
                        type="button"
                        onClick={() => {
                          dialog.current?.close()
                          projectStore.open(m.reply.project!)
                        }}
                        className="rounded-full border border-flare/60 px-3 py-1 text-[11px] text-flare transition-colors hover:bg-flare hover:text-void"
                      >
                        Open the dossier
                      </button>
                    )}
                    {m.reply.links?.map((l) => (
                      <a
                        key={l.url + l.label}
                        href={l.url}
                        target={l.url.startsWith('mailto:') ? undefined : '_blank'}
                        rel="noreferrer"
                        className="rounded-full border border-line px-3 py-1 text-[11px] text-ink/85 transition-colors hover:border-flare hover:text-flare"
                      >
                        {l.label} ↗
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
          {typing && (
            <div className="flex items-center gap-1.5 text-[#5ef2ff]" aria-label="Station AI is typing">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
              ))}
            </div>
          )}
        </div>

        {/* Suggestions + input */}
        <div className="border-t border-line px-6 py-4">
          {last.from === 'bot' && settled.has(last.id) && last.reply.chips && !typing && (
            <div className="mb-3 flex flex-wrap gap-2">
              {last.reply.chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => ask(c)}
                  className="rounded-full border border-[#5ef2ff]/35 px-3 py-1 text-[11px] text-ink/85 transition-colors hover:border-[#5ef2ff] hover:text-[#5ef2ff]"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="flex gap-2">
            <label htmlFor="station-chat-input" className="sr-only">
              Ask the station about Sanchai
            </label>
            <input
              ref={input}
              id="station-chat-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about projects, skills, contact…"
              autoComplete="off"
              maxLength={200}
              className="min-w-0 flex-1 rounded-full border border-line bg-transparent px-4 py-2.5 text-sm text-ink placeholder:text-dim focus:border-[#5ef2ff] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || typing}
              className="rounded-full bg-[#5ef2ff] px-5 py-2.5 text-xs font-semibold tracking-[0.15em] text-void uppercase transition-opacity disabled:opacity-40"
            >
              Send
            </button>
          </form>
          <p className="mt-2 text-[10px] text-dim">Runs in your browser and answers from this site's data.</p>
        </div>
      </div>
    </dialog>
  )
}
