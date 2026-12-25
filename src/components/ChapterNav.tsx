import { chapters } from '../data/chapters'

type Props = {
  active: number
  onSelect: (index: number) => void
}

const pad = (n: number) => String(n).padStart(2, '0')

export function ChapterNav({ active, onSelect }: Props) {
  return (
    <>
      {/* Desktop: vertical chapter list on the left */}
      <nav data-tour="chapters" aria-label="Chapters" className="fixed top-1/2 left-8 z-30 hidden -translate-y-1/2 lg:block">
        <ol className="flex flex-col gap-3">
          {chapters.map((c, i) => {
            const isActive = i === active
            return (
              <li key={c.id}>
                <a
                  href={`#${c.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    onSelect(i)
                  }}
                  aria-current={isActive ? 'step' : undefined}
                  aria-label={`${pad(i)} ${c.title}`}
                  className="group flex items-center gap-3 text-[11px] tracking-[0.2em] uppercase"
                >
                  <span className={`tabular-nums transition-colors ${isActive ? 'text-flare' : 'text-dim group-hover:text-ink'}`}>
                    {pad(i)}
                  </span>
                  <span
                    className={`h-px transition-all duration-500 ${isActive ? 'w-8 bg-flare' : 'w-3 bg-dim group-hover:w-5'}`}
                  />
                  <span
                    // Titles need room beside the content: from 1280px they show for the
                    // active chapter; narrower desktops show them only on hover.
                    className={`whitespace-nowrap transition-all duration-500 max-xl:hidden max-xl:group-hover:inline ${
                      isActive ? 'text-ink opacity-100' : 'text-dim opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {c.title}
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* Mobile: current chapter + progress ticks at the bottom */}
      <div data-tour="chapters" className="fixed inset-x-4 bottom-4 z-30 lg:hidden" aria-hidden="true">
        <div className="mb-2 flex justify-between text-[10px] tracking-[0.2em] uppercase">
          <span className="text-flare">{pad(active)}</span>
          <span className="text-ink">{chapters[active].title}</span>
        </div>
        <div className="flex gap-1">
          {chapters.map((c, i) => (
            <span key={c.id} className={`h-px flex-1 transition-colors ${i <= active ? 'bg-flare' : 'bg-line'}`} />
          ))}
        </div>
      </div>
    </>
  )
}
