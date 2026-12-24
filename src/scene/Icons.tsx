import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Group, LatheGeometry, MeshStandardMaterial, Path, Shape, SphereGeometry, TorusGeometry, Vector2 } from 'three'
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
  // A painted shop signboard, hanging on two chains.
  website: async () => {
    const e = new Kit()
    const m = new Kit()
    m.rod(0.045, 0.045, 2.1, 0, 1.12, 0, GOLD, { rz: Math.PI / 2 }, 18)
    for (const x of [-1.07, 1.07]) m.add(new SphereGeometry(0.095, 18, 12), GOLD, x, 1.12, 0)
    for (const x of [-0.68, 0.68]) for (let i = 0; i < 4; i++) m.add(new TorusGeometry(0.068, 0.02, 8, 20), GOLD, x, 1.0 - i * 0.105, 0, { ry: i % 2 ? Math.PI / 2 : 0 })
    e.slab(roundedRect(2, 1.42, 0.16), 0.14, 0, -0.12, -0.08, RED, undefined, 0.035)
    m.slab(roundedRect(1.78, 1.2, 0.1), 0.02, 0, -0.12, 0.09, GOLD, undefined, 0.006)
    e.slab(roundedRect(1.7, 1.12, 0.08), 0.02, 0, -0.12, 0.105, PALE, undefined, 0.006)
    e.slab(roundedRect(1.7, 0.24, 0.06), 0.02, 0, 0.32, 0.125, DEEP, undefined, 0.006)
    for (let i = 0; i < 3; i++) m.add(new SphereGeometry(0.045, 14, 10), GOLD, -0.7 + i * 0.15, 0.32, 0.15)
    e.slab(roundedRect(0.62, 0.52, 0.05), 0.02, -0.44, -0.24, 0.125, RED, undefined, 0.006)
    for (const [y, w] of [[-0.05, 0.72], [-0.22, 0.72], [-0.39, 0.46]]) e.slab(roundedRect(w, 0.08, 0.035), 0.015, 0.03 + w / 2, y, 0.125, '#c98a63')
    return { enamel: await e.build(), metal: await m.build() }
  },
  // A brass temple bell with a red cord.
  booking: async () => {
    const e = new Kit()
    const m = new Kit()
    const side: [number, number][] = [[0, 0.62], [0.2, 0.61], [0.36, 0.52], [0.45, 0.34], [0.5, 0.08], [0.56, -0.2], [0.67, -0.46], [0.84, -0.66], [0.9, -0.74], [0.88, -0.8], [0.8, -0.79], [0.6, -0.5], [0.45, -0.1], [0.3, 0.4], [0, 0.5]]
    m.add(new LatheGeometry(side.map(([x, y]) => new Vector2(x, y)).reverse(), 56), GOLD)
    for (const [y, r] of [[-0.42, 0.665], [-0.5, 0.71], [0.28, 0.475]]) m.add(new TorusGeometry(r, 0.022, 10, 56), GOLD, 0, y, 0, { rx: Math.PI / 2 })
    m.add(new TorusGeometry(0.17, 0.05, 14, 36), GOLD, 0, 0.78, 0)
    m.rod(0.035, 0.035, 0.7, 0, -0.62, 0, GOLD).add(new SphereGeometry(0.17, 24, 16), GOLD, 0, -0.96, 0)
    e.add(new TorusGeometry(0.21, 0.07, 14, 36), RED, 0, 1.02, 0, { ry: 1.2 })
    for (const x of [-1, 1]) e.add(new SphereGeometry(0.2, 20, 14), RED, x * 0.24, 1.08, 0.04, { rz: x * 0.5 }, [1.25, 0.62, 0.5])
    for (const x of [-1, 1]) e.slab(roundedRect(0.13, 0.62, 0.03), 0.03, x * 0.15, 0.74, 0.5, RED, { rz: x * 0.24, rx: -0.22 }, 0.008)
    e.add(new TorusGeometry(0.585, 0.05, 12, 56), DEEP, 0, -0.27, 0, { rx: Math.PI / 2 })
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
  // A storm lantern that is kept burning.
  upkeep: async () => {
    const e = new Kit()
    const m = new Kit()
    e.rod(0.62, 0.7, 0.34, 0, -0.98, 0, RED, undefined, 48).rod(0.5, 0.62, 0.12, 0, -0.75, 0, DEEP, undefined, 48)
    m.add(new TorusGeometry(0.69, 0.035, 10, 56), GOLD, 0, -1.13, 0, { rx: Math.PI / 2 })
    m.rod(0.42, 0.46, 0.1, 0, -0.64, 0, GOLD, undefined, 40)
    const glass: [number, number][] = [[0.3, -0.58], [0.42, -0.42], [0.47, -0.2], [0.42, 0.06], [0.31, 0.28], [0.27, 0.36]]
    e.add(new LatheGeometry(glass.map(([x, y]) => new Vector2(x, y)), 44), '#ffd79a')
    e.add(new SphereGeometry(0.17, 20, 16), '#ff8a1c', 0, -0.2, 0.36, {}, [0.8, 1.7, 0.5])
    m.rod(0.3, 0.36, 0.12, 0, 0.41, 0, GOLD, undefined, 40)
    e.rod(0.2, 0.46, 0.26, 0, 0.6, 0, RED, undefined, 44)
    m.rod(0.17, 0.17, 0.12, 0, 0.78, 0, GOLD, undefined, 30)
    for (const x of [-1, 1]) m.rod(0.042, 0.042, 1.3, x * 0.63, -0.18, 0, GOLD).rod(0.036, 0.036, 0.42, x * 0.45, 0.5, 0, GOLD, { rz: x * 1.2 })
    m.add(new TorusGeometry(0.56, 0.032, 10, 48, Math.PI), GOLD, 0, 0.62, 0)
    m.add(new TorusGeometry(0.505, 0.022, 8, 44), GOLD, 0, -0.18, 0, { rx: Math.PI / 2 })
    return { enamel: await e.build(), metal: await m.build() }
  },
  // Two wheels that turn each other: work that runs by itself.
  ai: async () => {
    const e = new Kit()
    const m = new Kit()
    const wheel = (r: number, teeth: number, turn: number) => {
      const s = new Shape()
      const n = teeth * 4
      for (let i = 0; i <= n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2 + turn
        const out = i % 4 < 2 ? r : r * 0.84
        if (i) s.lineTo(Math.cos(a) * out, Math.sin(a) * out)
        else s.moveTo(Math.cos(a) * out, Math.sin(a) * out)
      }
      const hole = new Path()
      hole.absarc(0, 0, r * 0.52, 0, Math.PI * 2, true)
      s.holes.push(hole)
      return s
    }
    e.slab(wheel(0.86, 12, 0.1), 0.2, -0.3, -0.26, -0.1, RED, undefined, 0.03)
    m.add(new TorusGeometry(0.46, 0.05, 12, 48), GOLD, -0.3, -0.26, 0.12)
    for (let i = 0; i < 3; i++) m.rod(0.055, 0.055, 0.9, -0.3, -0.26, 0.02, GOLD, { rz: (i * Math.PI) / 3 })
    m.add(new SphereGeometry(0.18, 24, 16), GOLD, -0.3, -0.26, 0.08)
    m.slab(wheel(0.54, 8, 0.3), 0.18, 0.72, 0.66, -0.08, GOLD, undefined, 0.025)
    e.add(new TorusGeometry(0.3, 0.045, 12, 40), DEEP, 0.72, 0.66, 0.13)
    e.add(new SphereGeometry(0.17, 24, 16), RED, 0.72, 0.66, 0.05)
    for (let i = 0; i < 2; i++) m.rod(0.04, 0.04, 0.56, 0.72, 0.66, 0.02, GOLD, { rz: (i * Math.PI) / 2 + 0.4 })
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
    turn: -0.95,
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
    parts.turn = ease(parts.turn, mix(-0.95, -0.3, step(r, 0.12, 0.34)) + world.pointer.x * 0.3, 6, delta)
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
