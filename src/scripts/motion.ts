import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

/** Values the page shares with the 3D scene. */
export const shared = { fuse: 0, fuseX: 0, fuseY: 0, fuseOn: false }

export async function startMotion() {
  gsap.registerPlugin(ScrollTrigger, SplitText)

  // Smooth wheel scrolling on computers. Phones keep their own natural scrolling.
  if (matchMedia('(pointer: fine)').matches) {
    const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add((time) => lenis.raf(time * 1000))
    gsap.ticker.lagSmoothing(0)
  }

  // One small job at a time, so the page can react to a tap in between.
  for (const job of [walkStreet, burnFuse, growFlames, heatHeadings]) {
    await quiet()
    job()
  }
  document.fonts.ready.then(() => ScrollTrigger.refresh())
}

const quiet = () => new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 300 }) : setTimeout(done, 16)))

/** The small flames beside each list light up one after another. */
function growFlames() {
  document.querySelectorAll('.points').forEach((list) => {
    gsap.from(list.querySelectorAll('svg'), {
      scale: 0,
      transformOrigin: '50% 100%',
      duration: 0.5,
      ease: 'back.out(2.4)',
      stagger: 0.12,
      scrollTrigger: { trigger: list, start: 'top 78%', once: true },
    })
  })
}

/** Headings arrive like hot metal: each word glows, then cools to the text colour. */
function heatHeadings() {
  document.querySelectorAll<HTMLElement>('[data-heat]').forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight * 0.8) return
    SplitText.create(el, {
      type: 'words',
      onSplit: (self) =>
        gsap.from(self.words, {
          onComplete: () => self.revert(),
          color: '#ff6a1a',
          opacity: 0,
          yPercent: 45,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.05,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        }),
    })
  })
}

/** In the street, the words change as the spark reaches each building. */
function walkStreet() {
  const street = document.querySelector<HTMLElement>('[data-street]')
  if (!street) return
  const stops = [...street.querySelectorAll<HTMLElement>('[data-stop]')]
  const show = (p: number) => {
    const now = p < 0.07 ? -1 : p < 0.35 ? 0 : p < 0.61 ? 1 : p < 0.93 ? 2 : -1
    stops.forEach((s, i) => s.toggleAttribute('data-now', i === now))
    street.toggleAttribute('data-open', p >= 0.93)
  }
  ScrollTrigger.create({ trigger: street, start: 'top top', end: 'bottom bottom', onUpdate: (s) => show(s.progress), onRefresh: (s) => show(s.progress) })
}

/** The fuse in "How it works" burns as you scroll. */
function burnFuse() {
  const track = document.querySelector<HTMLElement>('[data-fuse]')
  if (!track) return
  const svg = track.querySelector('svg')!
  const burnt = track.querySelector<SVGPathElement>('.fuse-burnt')!
  const hot = track.querySelector<SVGPathElement>('.fuse-hot')!
  // Draw the fuse in real pixels, so the burning part is measured correctly at any height.
  const draw = () => {
    const w = svg.clientWidth
    const h = svg.clientHeight
    if (!w || !h) return
    const bends = Math.max(4, Math.round(h / 110))
    let d = `M ${w / 2} 0`
    for (let i = 0; i < bends; i++) {
      const y = (h / bends) * i
      const side = i % 2 ? -1 : 1
      const out = w / 2 + side * w * (0.24 + 0.1 * Math.sin(i * 2.3))
      d += ` C ${out} ${y + h / bends / 3}, ${out} ${y + (h / bends) * 0.66}, ${w / 2} ${y + h / bends}`
    }
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    svg.querySelectorAll('path').forEach((p) => {
      p.setAttribute('d', d)
      p.style.vectorEffect = 'none'
    })
  }
  draw()
  const items = [...track.querySelectorAll<HTMLElement>('[data-step]')]
  gsap.set(items.map((i) => i.querySelector('h3 span')), { opacity: 0.75 })
  const state = { v: 0 }
  gsap.to(state, {
    v: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top 62%',
      end: 'bottom 55%',
      scrub: 0.4,
      onToggle: (s) => (shared.fuseOn = s.isActive),
      onRefresh: draw,
    },
    onUpdate: () => {
      const v = state.v
      burnt.style.strokeDasharray = `${v} 1`
      hot.style.strokeDasharray = `0 ${Math.max(0, v - 0.035)} ${Math.min(v, 0.035)} 1`
      const box = svg.getBoundingClientRect()
      const at = burnt.getPointAtLength(v * burnt.getTotalLength())
      shared.fuse = v
      shared.fuseX = box.left + at.x
      shared.fuseY = box.top + scrollY + at.y
      items.forEach((item) => {
        const lit = item.offsetTop / track.offsetHeight < v + 0.02
        if (lit !== item.hasAttribute('data-lit')) {
          item.toggleAttribute('data-lit', lit)
          gsap.to(item.querySelector('h3 span'), { opacity: lit ? 1 : 0.75, scale: lit ? 1.12 : 1, duration: 0.4, ease: 'back.out(3)' })
        }
      })
    },
  })
}
