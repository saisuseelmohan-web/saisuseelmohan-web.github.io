import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Group, MeshStandardMaterial, Path, Shape, SphereGeometry, TorusGeometry } from 'three'
import type { services } from '../data/site'
import { Glow, makeGlow } from './glow'
import { forge, heatUniforms } from './heat'
import { Kit, roundedRect } from './kit'
import { Stage } from './Stage'
import { ease, mix, step, world } from './world'

const RED = '#b3122c'
const DEEP = '#6f0a1d'
const PALE = '#ffe6c2'
const GOLD = '#e2a548'

interface Made {
  enamel: BufferGeometry
  metal: BufferGeometry
}

type ServiceId = (typeof services)[number]['id']

/** Six small objects, built from simple shapes: enamel for the body, brass for the details. */
const build: Record<ServiceId, () => Promise<Made>> = {
  website: async () => {
    const e = new Kit()
    const m = new Kit()
    e.slab(roundedRect(2.05, 1.56, 0.14), 0.16, 0, 0, -0.1, RED, undefined, 0.03)
    e.slab(roundedRect(1.8, 1.02, 0.06), 0.03, 0, -0.14, 0.09, PALE, undefined, 0.01)
    e.slab(roundedRect(0.78, 0.44, 0.04), 0.03, -0.42, 0.06, 0.13, DEEP, undefined, 0.008)
    e.slab(roundedRect(0.62, 0.09, 0.04), 0.02, 0.44, 0.19, 0.13, DEEP).slab(roundedRect(0.62, 0.09, 0.04), 0.02, 0.44, 0.02, 0.13, '#d99b7a')
    e.slab(roundedRect(1.52, 0.09, 0.04), 0.02, -0.02, -0.33, 0.13, '#d99b7a')
    m.slab(roundedRect(0.46, 0.17, 0.08), 0.05, 0.36, -0.17, 0.13, GOLD, undefined, 0.012)
    for (let i = 0; i < 3; i++) m.add(new SphereGeometry(0.062, 18, 12), GOLD, -0.83 + i * 0.19, 0.59, 0.1)
    const arrow = new Shape()
    ;[[0, 0], [0, -0.52], [0.13, -0.4], [0.22, -0.6], [0.31, -0.56], [0.22, -0.37], [0.39, -0.37]].forEach(([x, y], i) => (i ? arrow.lineTo(x, y) : arrow.moveTo(x, y)))
    m.slab(arrow, 0.08, 0.52, -0.16, 0.3, GOLD, undefined, 0.025)
    return { enamel: await e.build(), metal: await m.build() }
  },
  booking: async () => {
    const e = new Kit()
    const m = new Kit()
    const b = new Shape()
    b.absellipse(0, 0.08, 1.02, 0.84, -2.05, Math.PI * 2 - 2.42, false)
    b.lineTo(-0.94, -0.92)
    e.slab(b, 0.3, 0, 0, -0.16, RED, undefined, 0.06)
    const inner = new Shape()
    inner.absellipse(0, 0.08, 0.84, 0.67, 0, Math.PI * 2, false)
    e.slab(inner, 0.03, 0, 0, 0.19, PALE, undefined, 0.012)
    const tick = new Shape()
    ;[[-0.46, 0.08], [-0.3, 0.24], [-0.1, 0.03], [0.32, 0.47], [0.47, 0.32], [-0.1, -0.28]].forEach(([x, y], i) => (i ? tick.lineTo(x, y) : tick.moveTo(x, y)))
    m.slab(tick, 0.12, 0, 0, 0.23, GOLD, undefined, 0.03)
    return { enamel: await e.build(), metal: await m.build() }
  },
  maps: async () => {
    const e = new Kit()
    const m = new Kit()
    for (let i = 0; i < 3; i++) {
      const up = i % 2 ? 0.28 : -0.28
      e.slab(roundedRect(0.72, 1.1, 0.03), 0.04, -0.7 + i * 0.7, -0.82, 0, i % 2 ? '#f3c795' : PALE, { rx: -1.2, ry: up }, 0.01)
    }
    m.box(1.7, 0.02, 0.05, 0, -0.79, 0.1, GOLD, { ry: 0.5 })
    const pin = new Shape()
    pin.absarc(0, 0, 0.62, -0.5, Math.PI + 0.5, false)
    pin.quadraticCurveTo(-0.28, -0.72, 0, -1.16)
    pin.quadraticCurveTo(0.28, -0.72, 0.62 * Math.cos(-0.5), 0.62 * Math.sin(-0.5))
    const hole = new Path()
    hole.absarc(0, 0, 0.27, 0, Math.PI * 2, true)
    pin.holes.push(hole)
    e.slab(pin, 0.26, 0, 0.42, -0.14, RED, undefined, 0.055)
    m.add(new TorusGeometry(0.3, 0.05, 14, 44), GOLD, 0, 0.42, 0.17)
    return { enamel: await e.build(), metal: await m.build() }
  },
  upkeep: async () => {
    const e = new Kit()
    const m = new Kit()
    for (let i = 0; i < 3; i++) {
      const y = 0.68 - i * 0.68
      e.slab(roundedRect(1.9, 0.52, 0.1), 0.78, 0, y, -0.44, i === 1 ? DEEP : RED, undefined, 0.03)
      m.add(new SphereGeometry(0.07, 18, 12), GOLD, -0.7, y, 0.38).add(new SphereGeometry(0.07, 18, 12), GOLD, -0.48, y, 0.38)
      for (let k = 0; k < 5; k++) e.slab(roundedRect(0.055, 0.26, 0.027), 0.02, 0.22 + k * 0.13, y, 0.37, PALE)
    }
    for (const x of [-0.72, 0.72]) for (const y of [0.34, -0.34]) m.rod(0.06, 0.06, 0.2, x, y, -0.05, GOLD)
    return { enamel: await e.build(), metal: await m.build() }
  },
  ai: async () => {
    const e = new Kit()
    const m = new Kit()
    const dots: [number, number, number, number][] = [[0, 0, 0.1, 0.38], [-0.88, 0.62, -0.1, 0.22], [0.86, 0.7, -0.15, 0.25], [0.94, -0.52, 0.1, 0.21], [-0.72, -0.72, 0.08, 0.26], [0.08, 1.02, -0.05, 0.16], [0.16, -1.0, -0.05, 0.17]]
    dots.forEach(([x, y, z, r], i) => {
      e.add(new SphereGeometry(r, 30, 20), i === 0 ? RED : i % 2 ? PALE : DEEP, x, y, z)
      if (i) {
        const long = Math.hypot(x, y)
        m.rod(0.045, 0.045, long, x / 2, y / 2, (z + 0.1) / 2, GOLD, { rz: Math.atan2(y, x) - Math.PI / 2 })
        m.add(new TorusGeometry(r * 1.02, 0.028, 10, 34), GOLD, x, y, z)
      }
    })
    m.add(new TorusGeometry(0.46, 0.045, 12, 48), GOLD, 0, 0, 0.1, { rx: 0.5, ry: 0.35 })
    return { enamel: await e.build(), metal: await m.build() }
  },
  custom: async () => {
    const e = new Kit()
    const m = new Kit()
    m.add(new TorusGeometry(0.44, 0.115, 18, 54), GOLD, 0, 0.62, 0)
    m.rod(0.1, 0.1, 1.5, 0, -0.56, 0, GOLD, undefined, 22).rod(0.16, 0.16, 0.1, 0, 0.12, 0, GOLD, undefined, 22).rod(0.14, 0.14, 0.07, 0, -0.04, 0, GOLD, undefined, 22)
    m.slab(roundedRect(0.42, 0.17, 0.03), 0.1, 0.27, -1.16, -0.05, GOLD, undefined, 0.015).slab(roundedRect(0.3, 0.15, 0.03), 0.1, 0.21, -0.88, -0.05, GOLD, undefined, 0.015)
    m.add(new SphereGeometry(0.12, 18, 12), GOLD, 0, -1.33, 0)
    e.add(new SphereGeometry(0.24, 28, 20), RED, 0, 0.62, 0, {}, [1, 1, 0.7])
    return { enamel: await e.build(), metal: await m.build() }
  },
}

export async function buildService(id: ServiceId) {
  const heat = heatUniforms()
  return {
    heat,
    shape: await build[id](),
    enamel: forge(new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12 }), heat),
    metal: forge(new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 1 }), heat),
    halo: makeGlow('#ff4a12', 0, 0, 2.3),
    warm: 0,
    turn: -1.5,
  }
}

export function Service({ id, index, parts }: { id: ServiceId; index: number; parts: Awaited<ReturnType<typeof buildService>> }) {
  const spin = useRef<Group>(null)
  const name = `service-${id}`

  useFrame((_, delta) => {
    if (!spin.current || !world.near(name)) return
    const r = world.reach(name)
    const d = world.day
    // The object grows whole out of the ember, like glowing metal, and is cool before it can be read.
    const made = step(r, 0.12, 0.24)
    // Hot when the ember lands, then it cools. A little warmth stays at night.
    const hot = made * (1 - step(r, 0.19, 0.31)) + mix(0.16, 0, d) * made
    parts.warm = ease(parts.warm, hot, 7, delta)
    parts.heat.uHeat.value = parts.warm
    spin.current.scale.setScalar(0.35 + 0.65 * made)
    parts.turn = ease(parts.turn, mix(-1.5, -0.3, step(r, 0.12, 0.34)) + world.pointer.x * 0.3, 6, delta)
    spin.current.visible = made > 0.001
    spin.current.rotation.set(0.14 - world.pointer.y * 0.16, parts.turn + Math.sin(world.time * 0.6 + index) * 0.08, 0)
    spin.current.position.y = Math.sin(world.time * 0.9 + index * 1.3) * 0.045
    parts.halo.uniforms.uPower.value = made * mix(0.2, 0.05, d) + parts.warm * 0.35
    parts.halo.uniforms.uCover.value = d * 0.7
  })

  return (
    <Stage name={name} size={[2.95, 2.95]}>
      <Glow material={parts.halo} size={[4.6, 4.6]} position={[0, 0, -0.9]} renderOrder={1} />
      <group ref={spin} visible={false}>
        <mesh geometry={parts.shape.enamel} material={parts.enamel} />
        <mesh geometry={parts.shape.metal} material={parts.metal} />
      </group>
    </Stage>
  )
}
