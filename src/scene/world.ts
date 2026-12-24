import { MathUtils, Vector2, Vector3, type Texture } from 'three'

/**
 * The page and the 3D world share one ruler: at depth 0, one page pixel is always `unit` world units.
 * So a 3D object can be placed exactly on an empty space of the page.
 */
export const DISTANCE = 10
export const FOV = 35
export const VIEW_HEIGHT = 2 * DISTANCE * Math.tan(MathUtils.degToRad(FOV / 2))

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export type Tier = 'full' | 'mobile'

const { smoothstep, clamp } = MathUtils

class World {
  tier: Tier = 'full'
  width = 1
  height = 1
  unit = 1
  /** Page scroll without the part where the street is pinned. */
  flat = 0
  scroll = 0
  street = { top: 0, travel: 1, progress: 0, weight: 0 }
  boxes: Record<string, Box> = {}
  /** 0 is the night design, 1 is the day design. */
  day = 0
  dayGoal = 0
  time = 0
  pointer = new Vector2()
  /** Speed of the pointer, used to bend the flame. */
  wind = new Vector2()
  flare = 0
  flame = new Vector3()
  spark = new Vector3()
  sparkPower = 0
  lamps = [0, 0, 0]
  /** Strength of the one moving light: the flame, an open door, or the glow on the card. */
  key = { power: 0 }
  portrait = false
  /** Goes up each time the device cannot keep up. */
  slow = 0
  canvas: HTMLElement | null = null
  /** True once the first screen is ready to draw. Nothing is drawn before that. */
  live = false
  /** Reflections for night and day. */
  surroundings: [Texture | null, Texture | null] = [null, null]
  /** Chapters whose 3D is ready. Until then the page shows the still picture of that chapter. */
  ready = new Set<string>()

  open(name: string) {
    this.ready.add(name)
    document.querySelector(`[data-stage="${name}"]`)?.setAttribute('data-ready', '')
  }

  get full() {
    return this.tier === 'full'
  }

  /** Where the words are, in pixels of the page without the long street scroll: left, top, right, bottom. */
  private words: [number, number, number, number][] = []

  private findWords() {
    const range = document.createRange()
    this.words = []
    document.querySelectorAll<HTMLElement>('main h1, main h2, main h3, main p, main .points li, main .link, main .proof').forEach((el) => {
      if (el.closest('[data-street], .sr-only')) return
      range.selectNodeContents(el)
      const r = range.getBoundingClientRect()
      if (!r.width) return
      let top = r.top + scrollY
      if (top > this.street.top + 10) top -= this.street.travel
      this.words.push([r.left, top, r.right, top + r.height])
    })
  }

  /**
   * 0 right behind words, 1 in open space. Bright sparks use it to dim themselves, so every word stays easy to read.
   * `x` and `y` are in world units on the page plane, `reach` is how far the light spreads, in pixels.
   */
  room(x: number, y: number, reach: number) {
    const px = x / this.unit + this.width / 2
    const py = -y / this.unit
    let nearest = Infinity
    for (const [left, top, right, bottom] of this.words) {
      if (py < top - reach * 2 || py > bottom + reach * 2) continue
      nearest = Math.min(nearest, Math.hypot(Math.max(left - px, 0, px - right), Math.max(top - py, 0, py - bottom)))
    }
    return smoothstep(nearest, reach * 0.55, reach * 1.6)
  }

  measure() {
    const canvas = this.canvas
    if (!canvas) return
    this.width = canvas.clientWidth
    this.height = canvas.clientHeight
    this.unit = VIEW_HEIGHT / this.height
    this.portrait = this.width / this.height < 0.9
    const street = document.querySelector<HTMLElement>('[data-street]')
    if (street) {
      this.street.top = street.getBoundingClientRect().top + scrollY
      this.street.travel = Math.max(1, street.offsetHeight - innerHeight)
    }
    this.findWords()
    document.querySelectorAll<HTMLElement>('[data-stage], #about, #portrait').forEach((el) => {
      const r = el.getBoundingClientRect()
      const name = el.dataset.stage ?? el.id
      let top = r.top + scrollY
      if (name === 'street') top = this.street.top
      else if (top > this.street.top + 10) top -= this.street.travel
      this.boxes[name] = {
        x: (r.left + r.width / 2 - this.width / 2) * this.unit,
        y: -(top + r.height / 2) * this.unit,
        w: r.width * this.unit,
        h: r.height * this.unit,
      }
    })
  }

  /** Page position (pixels from the top) to world height. */
  toY(pagePixels: number) {
    const flat = pagePixels > this.street.top + 10 ? pagePixels - this.street.travel : pagePixels
    return -flat * this.unit
  }

  read() {
    const y = scrollY
    const s = this.street
    this.scroll = y
    this.flat = y - clamp(y - s.top, 0, s.travel)
    s.progress = clamp((y - s.top) / s.travel, 0, 1)
    const h = this.height
    s.weight = smoothstep(y, s.top - h * 0.8, s.top - h * 0.02) * (1 - smoothstep(y, s.top + s.travel + h * 0.02, s.top + s.travel + h * 0.8))
  }

  /** How far a chapter has come into view: 0 below the screen, 0.5 in the middle, 1 above. */
  reach(name: string) {
    const b = this.boxes[name]
    if (!b) return 0
    const middle = -b.y / this.unit - this.flat
    return clamp(1 - middle / this.height, 0, 1)
  }

  near(name: string, margin = 0.25) {
    const b = this.boxes[name]
    if (!b) return false
    const middle = -b.y / this.unit - this.flat
    const half = b.h / this.unit / 2
    return middle + half > -this.height * margin && middle - half < this.height * (1 + margin)
  }
}

export const world = new World()

/** Moves `from` towards `to` at a speed that does not depend on the frame rate. */
export const ease = (from: number, to: number, speed: number, dt: number) => MathUtils.damp(from, to, speed, dt)
export const step = (v: number, a: number, b: number) => smoothstep(v, a, b)
export const mix = MathUtils.lerp
