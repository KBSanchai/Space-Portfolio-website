import { forwardRef, useEffect, useRef } from 'react'
import type { Chapter } from '../data/chapters'
import { Credits, chapterContent } from './ChapterContent'

type Props = { chapter: Chapter; index: number; visible: boolean }

const alignClass = {
  // Left-aligned chapters clear the fixed chapter menu (titles show from xl).
  left: 'items-start text-left lg:pl-[18vw] xl:pl-[max(18vw,18rem)]',
  right: 'items-end text-right lg:pr-[10vw]',
  center: 'items-center text-center',
}

/** Shrinks a heading just enough that its longest word never overflows its column. */
function useFitText<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = ''
      if (el.scrollWidth > el.clientWidth + 1) {
        const size = parseFloat(getComputedStyle(el).fontSize)
        el.style.fontSize = `${Math.floor(size * (el.clientWidth / el.scrollWidth) * 0.98)}px`
      }
    }
    fit()
    void document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit)
    // Watch the full-width section, not the column: the column's own width follows the heading.
    ro.observe(el.closest('section') ?? el)
    return () => ro.disconnect()
  }, [])
  return ref
}

export const ChapterSection = forwardRef<HTMLElement, Props>(({ chapter, index, visible }, ref) => {
  const isFirst = index === 0
  const Content = chapterContent[chapter.id]
  const heading = useFitText<HTMLHeadingElement>()
  return (
    <section
      ref={ref}
      id={chapter.id}
      data-index={index}
      className={`relative flex min-h-svh flex-col justify-center px-4 py-28 sm:px-8 ${alignClass[chapter.align]}`}
    >
      <div
        className={`w-full min-w-0 ${isFirst ? '' : 'max-w-xl'} transition-all duration-1000 ease-out ${
          visible ? 'translate-y-0 opacity-100 blur-0' : 'translate-y-8 opacity-0 blur-sm'
        }`}
      >
        <p className="mb-5 text-[11px] tracking-[0.3em] text-flare uppercase">
          Ch. {String(index).padStart(2, '0')} — {chapter.kicker}
        </p>
        {isFirst ? (
          <h1 className="font-display text-[clamp(2rem,8vw,7.5rem)] leading-[0.9] whitespace-nowrap font-extrabold tracking-tight uppercase">
            {chapter.title}
          </h1>
        ) : (
          <h2 ref={heading} className="font-display text-[clamp(2.5rem,8vw,6rem)] leading-[0.95] font-extrabold tracking-tight">
            {chapter.title}
          </h2>
        )}
        <p
          className={`mt-5 max-w-md text-sm leading-relaxed text-ink/75 ${
            chapter.align === 'center' ? 'mx-auto' : chapter.align === 'right' ? 'ml-auto' : ''
          }`}
        >
          {chapter.body}
        </p>
        {Content && <Content />}
      </div>
      {chapter.id === 'signal' && <Credits />}
    </section>
  )
})
ChapterSection.displayName = 'ChapterSection'
