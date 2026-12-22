import { useEffect, useRef } from 'react'
import { projects } from '../data/projects'
import { projectStore, useOpenProject } from '../lib/projectStore'
import { sound } from '../lib/sound'

type Props = { onOpenChange: (open: boolean) => void }

const pad = (n: number) => String(n).padStart(2, '0')

// Project "mission dossier": a full-height panel that slides in from the right,
// leaving the scene (and the moon you clicked) visible on the left.
// A native <dialog> gives focus trapping, Escape to close and a modal role.
export function ProjectDialog({ onOpenChange }: Props) {
  const openId = useOpenProject()
  const ref = useRef<HTMLDialogElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const index = projects.findIndex((p) => p.id === openId)
  const project = index >= 0 ? projects[index] : null
  const prev = projects[(index - 1 + projects.length) % projects.length]
  const next = projects[(index + 1) % projects.length]

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (project && !d.open) d.showModal()
    if (!project && d.open) d.close()
    onOpenChange(!!project)
  }, [project, onOpenChange])

  // New project in the same panel: start at the top.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [openId])

  const go = (id: string, pitch: number) => {
    sound.blip(pitch)
    projectStore.open(id)
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="project-title"
      onClose={() => projectStore.close()}
      onClick={(e) => {
        if (e.target === ref.current) projectStore.close()
      }}
      className="project-dossier fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-void/55 backdrop:backdrop-blur-[2px] sm:w-[min(100vw,36rem)]"
    >
      {project && (
        <div
          ref={scroller}
          className="dossier-grid relative flex h-full flex-col overflow-y-auto border-l border-flare/40 bg-void/95 backdrop-blur-xl"
        >
          {/* Top bar */}
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-void/90 px-6 py-4 backdrop-blur-md sm:px-10">
            <p className="text-[10px] tracking-[0.3em] text-dim uppercase">
              Project dossier · <span className="text-flare">Moon {pad(index + 1)}</span> / {pad(projects.length)}
            </p>
            <button
              type="button"
              onClick={() => projectStore.close()}
              aria-label="Close project"
              className="grid size-9 place-items-center rounded-full border border-line text-dim transition-colors hover:border-flare hover:text-flare"
            >
              ✕
            </button>
          </div>

          <article key={project.id} className="dossier-body flex-1 px-6 pt-8 pb-10 sm:px-10">
            {/* Big outlined moon number behind the title */}
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 right-0 font-display text-[9rem] leading-none font-extrabold text-transparent select-none [-webkit-text-stroke:1px_rgba(255,138,61,0.25)]"
              >
                {pad(index + 1)}
              </span>
              <p className="text-[10px] tracking-[0.3em] text-flare uppercase">{project.kind}</p>
              <h2 id="project-title" className="mt-3 font-display text-4xl leading-[0.95] font-extrabold tracking-tight sm:text-5xl">
                {project.title}
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/75">{project.summary}</p>
            </div>

            {/* Headline numbers */}
            <dl
              className={`mt-8 grid gap-px overflow-hidden rounded-sm border border-line bg-line ${
                project.highlights.length === 3 ? 'grid-cols-1 min-[360px]:grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {project.highlights.map((h) => (
                <div key={h.label} className="min-w-0 bg-void p-3 sm:p-4">
                  <dt className="sr-only">{h.label}</dt>
                  <dd>
                    <span className="block font-display text-lg leading-tight whitespace-nowrap sm:text-2xl font-extrabold text-flare">{h.value}</span>
                    <span className="mt-1 block text-[11px] leading-snug text-dim">{h.label}</span>
                  </dd>
                </div>
              ))}
            </dl>

            {/* Mission log */}
            <section className="mt-9">
              <h3 className="text-[10px] tracking-[0.3em] text-dim uppercase">Mission log</h3>
              <ol className="mt-4 space-y-4">
                {project.points.map((p, i) => (
                  <li key={p} className="flex gap-4 text-sm leading-relaxed text-ink/85">
                    <span className="mt-0.5 text-[11px] text-flare tabular-nums">{pad(i + 1)}</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Payload: the stack */}
            <section className="mt-9">
              <h3 className="text-[10px] tracking-[0.3em] text-dim uppercase">Payload</h3>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Tech stack">
                {project.stack.map((s) => (
                  <li
                    key={s}
                    className="flex items-center gap-2 rounded-sm border border-line px-3 py-2 text-[11px] text-ink/85"
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-flare/80" aria-hidden="true" />
                    {s}
                  </li>
                ))}
              </ul>
            </section>

            {project.link && (
              <a
                href={project.link}
                target="_blank"
                rel="noreferrer"
                className="mt-10 inline-flex items-center gap-2 rounded-full bg-flare px-6 py-3 text-[11px] font-semibold tracking-[0.2em] text-void uppercase transition-transform hover:scale-105"
              >
                View source on GitHub ↗
              </a>
            )}
          </article>

          {/* Prev / next, named */}
          <nav aria-label="Other projects" className="grid grid-cols-2 border-t border-line">
            <button
              type="button"
              onClick={() => go(prev.id, 600)}
              className="group border-r border-line px-6 py-5 text-left transition-colors hover:bg-white/5 sm:px-10"
            >
              <span className="block text-[10px] tracking-[0.3em] text-dim uppercase">← Previous moon</span>
              <span className="mt-1 block font-display text-sm font-bold group-hover:text-flare">{prev.title}</span>
            </button>
            <button
              type="button"
              onClick={() => go(next.id, 760)}
              className="group px-6 py-5 text-right transition-colors hover:bg-white/5 sm:px-10"
            >
              <span className="block text-[10px] tracking-[0.3em] text-dim uppercase">Next moon →</span>
              <span className="mt-1 block font-display text-sm font-bold group-hover:text-flare">{next.title}</span>
            </button>
          </nav>
        </div>
      )}
    </dialog>
  )
}
