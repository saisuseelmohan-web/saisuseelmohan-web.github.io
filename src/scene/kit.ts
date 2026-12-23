import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SRGBColorSpace,
  Vector3,
  type ColorRepresentation,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

interface Turn {
  rx?: number
  ry?: number
  rz?: number
}

/** Collects many simple shapes, each with its own colour, and joins them into one fast object. */
export class Kit {
  private parts: BufferGeometry[] = []
  private m = new Matrix4()
  private c = new Color()

  add(geometry: BufferGeometry, color: ColorRepresentation, x = 0, y = 0, z = 0, turn: Turn = {}, scale: [number, number, number] = [1, 1, 1]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    this.m.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0)), new Vector3(...scale))
    g.applyMatrix4(this.m)
    const n = g.attributes.position.count
    const colors = new Float32Array(n * 3)
    this.c.set(color)
    for (let i = 0; i < n; i++) colors.set([this.c.r, this.c.g, this.c.b], i * 3)
    g.setAttribute('color', new BufferAttribute(colors, 3))
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(name)) g.deleteAttribute(name)
    this.parts.push(g)
    return this
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: ColorRepresentation, turn?: Turn) {
    return this.add(new BoxGeometry(w, h, d), color, x, y, z, turn)
  }

  rod(r1: number, r2: number, h: number, x: number, y: number, z: number, color: ColorRepresentation, turn?: Turn, sides = 14) {
    return this.add(new CylinderGeometry(r1, r2, h, sides), color, x, y, z, turn)
  }

  slab(shape: Shape, depth: number, x: number, y: number, z: number, color: ColorRepresentation, turn?: Turn, bevel = 0) {
    const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 })
    return this.add(g, color, x, y, z, turn)
  }

  build() {
    const g = mergeGeometries(this.parts, false)
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    return g
  }
}

export function roundedRect(w: number, h: number, r: number) {
  const s = new Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** The site's own headline font, for signs and the visiting card. */
export const displayFont = () => getComputedStyle(document.documentElement).getPropertyValue('--font-anek') || 'sans-serif'
export const bodyFont = () => getComputedStyle(document.documentElement).getPropertyValue('--font-atkinson') || 'sans-serif'

export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}
