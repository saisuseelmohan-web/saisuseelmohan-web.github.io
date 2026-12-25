import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, CylinderGeometry, Group, IcosahedronGeometry, MeshStandardMaterial, Shape, SphereGeometry, TorusGeometry, type Object3D } from 'three'
import type { services } from '../data/site'
import { Glow, makeGlow } from './glow'
import { Kit, roundedRect } from './kit'
import { Stage } from './Stage'
import { ease, mix, step, world } from './world'

const NAVY = '#24478c'
const SKY = '#8fc4ea'
const PAPER = '#f8faff'
const RED = '#c8233f'
const GOLD = '#f2b233'
const GREEN = '#2f9b68'
const GREY = '#b9c4da'
const BLUE = '#3a66b8'

const DEEP = '#9c1730'

/** The six services, and the letterbox beside the questions. */
type ServiceId = (typeof services)[number]['id'] | 'letterbox'
const stageOf = (id: ServiceId) => (id === 'letterbox' ? id : `service-${id}`)

interface Part {
  shape: BufferGeometry
  /** Moves the part. `t` is seconds, `o` the part itself. */
  move: (o: Object3D, t: number) => void
}
interface Made {
  still: BufferGeometry
  moving: Part[]
}

const make = async (draw: (k: Kit) => void) => {
  const k = new Kit()
  draw(k)
  return k.build()
}
/** 0 to 1 and back, with a rest at each end. */
const wave = (t: number) => step(Math.sin(t) * 0.5 + 0.5, 0.2, 0.8)
const around = (t: number, length: number) => ((t % length) + length) % length

/** A browser window that faces the viewer. */
function browser(k: Kit) {
  k.slab(roundedRect(2.3, 1.72, 0.12), 0.12, 0, 0, -0.12, NAVY, undefined, 0.02)
  k.slab(roundedRect(2.18, 1.36, 0.05), 0.02, 0, -0.12, 0.01, PAPER)
  ;[RED, GOLD, GREEN].forEach((c, i) => k.add(() => new SphereGeometry(0.05, 14, 10), c, -0.98 + i * 0.16, 0.71, 0.03))
}

const tick = () => {
  const s = new Shape()
  ;[[-0.2, 0.0], [-0.12, 0.09], [-0.04, 0.0], [0.16, 0.22], [0.25, 0.13], [-0.04, -0.18]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  return s
}

/** Seven small scenes. Each one shows the result of a service, not a symbol for it. */
const build: Record<ServiceId, () => Promise<Made>> = {
  // A page that is being used: a cursor visits the button.
  website: async () => ({
    still: await make((k) => {
      browser(k)
      k.slab(roundedRect(1.0, 0.78, 0.05), 0.03, -0.5, 0.06, 0.03, SKY)
      k.add(() => new SphereGeometry(0.11, 18, 12), GOLD, -0.22, 0.26, 0.06, {}, [1, 1, 0.3])
      k.add(() => new IcosahedronGeometry(0.3, 2), GREEN, -0.7, -0.22, 0.06, {}, [1.1, 0.62, 0.2]).add(() => new IcosahedronGeometry(0.26, 2), '#4bb37e', -0.34, -0.26, 0.07, {}, [1, 0.5, 0.2])
      ;[0.72, 0.72, 0.5].forEach((w, i) => k.slab(roundedRect(w, 0.09, 0.04), 0.02, 0.16 + w / 2, 0.38 - i * 0.17, 0.03, GREY))
      k.slab(roundedRect(0.66, 0.22, 0.08), 0.06, 0.5, -0.24, 0.03, RED, undefined, 0.01)
      ;[-0.72, 0, 0.72].forEach((x, i) => k.slab(roundedRect(0.6, 0.24, 0.04), 0.03, x, -0.6, 0.03, ['#cfe3f5', '#fbe3b0', '#cfeadb'][i]))
    }),
    moving: [
      {
        shape: await make((k) => {
          const s = new Shape()
          ;[[0, 0], [0, -0.42], [0.1, -0.33], [0.17, -0.48], [0.25, -0.44], [0.18, -0.29], [0.31, -0.29]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
          k.slab(s, 0.05, 0, 0, 0, '#1b2444', undefined, 0.02)
        }),
        move: (o, t) => {
          const w = wave(t * 0.8)
          o.position.set(mix(-0.5, 0.52, w), mix(0.02, -0.22, w), 0.24)
          o.scale.setScalar(1 - 0.14 * step(Math.sin(t * 0.8), 0.93, 0.99))
        },
      },
    ],
  }),
  // A phone where the chat goes on by itself.
  booking: async () => {
    const bubble = (w: number, color: string) =>
      make((k) => {
        k.slab(roundedRect(w, 0.32, 0.12), 0.09, 0, 0, 0, color, undefined, 0.02)
        for (const x of [-0.18, 0.02]) k.slab(roundedRect(0.16, 0.05, 0.02), 0.015, x, 0, 0.11, color === GREEN ? PAPER : GREY)
      })
    const pop = (x: number, y: number, at: number) => (o: Object3D, t: number) => {
      const now = around(t, 7)
      o.position.set(x, y, 0.07)
      o.scale.setScalar(Math.max(0.001, step(now, at, at + 0.35) * (1 - step(now, 6.5, 6.9))))
    }
    return {
      still: await make((k) => {
        k.slab(roundedRect(1.3, 2.36, 0.2), 0.14, 0, 0, -0.14, '#1b2444', undefined, 0.02)
        k.slab(roundedRect(1.16, 2.2, 0.13), 0.02, 0, 0, 0.01, '#e3efe6')
        k.slab(roundedRect(1.16, 0.34, 0.1), 0.02, 0, 0.93, 0.03, GREEN)
        k.add(() => new SphereGeometry(0.1, 18, 12), PAPER, -0.4, 0.93, 0.06, {}, [1, 1, 0.3]).slab(roundedRect(0.5, 0.07, 0.03), 0.01, 0.05, 0.93, 0.05, PAPER)
        k.slab(roundedRect(1.0, 0.2, 0.09), 0.02, 0, -0.93, 0.03, PAPER)
      }),
      moving: [
        { shape: await bubble(0.76, GREEN), move: pop(0.24, 0.48, 0.5) },
        { shape: await bubble(0.76, PAPER), move: pop(-0.24, 0.06, 1.9) },
        { shape: await bubble(0.62, GREEN), move: pop(0.3, -0.36, 3.3) },
      ],
    }
  },
  // A small piece of town. The pin lands on one shop.
  maps: async () => ({
    still: await make((k) => {
      const flat = { rx: -1.05 }
      k.slab(roundedRect(2.5, 1.9, 0.16), 0.1, 0, -0.55, 0, '#bfe0c5', flat, 0.02)
      const on = (x: number, y: number): [number, number, number] => [x, -0.55 + y * Math.cos(1.05) + 0.1 * Math.sin(1.05), -y * Math.sin(1.05) + 0.1 * Math.cos(1.05)]
      k.box(2.46, 0.2, 0.012, ...on(0, -0.32), PAPER, flat).box(0.2, 1.84, 0.012, ...on(-0.45, 0), PAPER, flat).box(0.62, 0.42, 0.012, ...on(0.8, 0.62), SKY, flat)
      ;[[-0.88, 0.42, RED], [-0.9, -0.02, GOLD], [0.1, -0.66, NAVY], [0.9, -0.66, GOLD], [1.0, 0.1, '#7a5aa6']].forEach(([x, y, c]) => {
        const [a, b, d] = on(x as number, y as number)
        k.box(0.32, 0.26, 0.28, a, b + 0.12, d, PAPER).add(() => new CylinderGeometry(0.0, 0.27, 0.17, 4, 1), c as string, a, b + 0.33, d, { ry: Math.PI / 4 })
      })
      ;[[-0.8, -0.72], [0.05, 0.62], [0.42, 0.74], [0.6, -0.05], [-1.1, 0.72]].forEach(([x, y]) => {
        const [a, b, d] = on(x, y)
        k.rod(0.02, 0.025, 0.12, a, b + 0.05, d, '#7b553c').add(() => new IcosahedronGeometry(0.12, 2), GREEN, a, b + 0.2, d)
      })
    }),
    moving: [
      {
        shape: await make((k) => {
          k.add(() => new SphereGeometry(0.33, 32, 22), RED, 0, 0.78, 0).add(() => new CylinderGeometry(0.29, 0.02, 0.62, 32, 1), RED, 0, 0.35, 0)
          k.add(() => new SphereGeometry(0.15, 22, 16), PAPER, 0, 0.8, 0.23)
        }),
        move: (o, t) => o.position.set(0.12, -0.36 + Math.abs(Math.sin(t * 1.7)) * 0.2, 0.05),
      },
    ],
  }),
  // The website stays healthy: a check goes round it all the time.
  upkeep: async () => ({
    still: await make((k) => {
      browser(k)
      ;[0.42, 0.78, 0.58, 0.98, 0.86].forEach((h, i) => k.box(0.17, h * 0.8, 0.05, -0.82 + i * 0.27, -0.62 + h * 0.4, 0.05, i % 2 ? SKY : NAVY))
      k.add(() => new CylinderGeometry(0.44, 0.44, 0.12, 44), GREEN, 0.74, -0.42, 0.2, { rx: Math.PI / 2 })
      k.slab(tick(), 0.05, 0.71, -0.45, 0.26, PAPER, undefined, 0.01)
    }),
    moving: [
      {
        shape: await make((k) => {
          k.add(() => new TorusGeometry(0.58, 0.045, 12, 50, Math.PI * 1.55), GOLD)
          k.add(() => new CylinderGeometry(0, 0.13, 0.24, 18), GOLD, 0.58 * Math.cos(Math.PI * 1.55), 0.58 * Math.sin(Math.PI * 1.55), 0, { rz: Math.PI * 1.55 })
        }),
        move: (o, t) => {
          o.position.set(0.74, -0.42, 0.24)
          o.rotation.z = t * 0.8
        },
      },
    ],
  }),
  // Letters go in, sorted and stamped letters come out.
  ai: async () => {
    const letter = (done: boolean) =>
      make((k) => {
        k.box(0.36, 0.05, 0.27, 0, 0, 0, done ? '#d5efdf' : PAPER)
        if (done) k.box(0.1, 0.02, 0.1, 0.09, 0.035, 0.04, GREEN)
        else k.box(0.2, 0.02, 0.03, -0.04, 0.035, 0.02, GREY)
      })
    const ride = (offset: number, done: boolean) => (o: Object3D, t: number) => {
      const x = around(t * 0.32 + offset, 2.7) - 1.35
      o.position.set(x, -0.565, 0.34)
      o.scale.setScalar(Math.max(0.001, (1 - step(Math.abs(x), 1.15, 1.32)) * (x > 0 === done ? 1 : 0)))
    }
    const moving: Part[] = []
    for (const offset of [0, 0.9, 1.8]) for (const done of [false, true]) moving.push({ shape: await letter(done), move: ride(offset, done) })
    moving.push({
      shape: await make((k) => {
        for (const x of [-0.17, 0.17]) k.add(() => new SphereGeometry(0.075, 20, 14), '#7fe0ff', x, 0, 0, {}, [1, 1.2, 0.5])
      }),
      move: (o, t) => {
        o.position.set(Math.sin(t * 0.9) * 0.05, 0.62, 0.41)
        o.scale.y = around(t, 4.2) > 4.05 ? 0.12 : 1
      },
    })
    return {
      still: await make((k) => {
        k.box(2.7, 0.12, 0.52, 0, -0.67, 0.34, '#3a4668').box(2.7, 0.2, 0.44, 0, -0.84, 0.34, GREY)
        for (let i = 0; i < 9; i++) k.add(() => new CylinderGeometry(0.06, 0.06, 0.56, 14), GOLD, -1.2 + i * 0.3, -0.84, 0.34, { rx: Math.PI / 2 })
        k.slab(roundedRect(1.12, 0.78, 0.16), 0.6, 0, -0.08, -0.18, NAVY, undefined, 0.04).box(0.64, 0.3, 0.05, 0, -0.42, 0.47, '#141b35')
        k.slab(roundedRect(0.9, 0.56, 0.2), 0.42, 0, 0.62, -0.08, '#c9d8f0', undefined, 0.04).slab(roundedRect(0.72, 0.36, 0.13), 0.02, 0, 0.62, 0.37, '#1b2444')
        k.rod(0.025, 0.025, 0.24, 0, 1.0, 0.12, GREY).add(() => new SphereGeometry(0.075, 18, 12), RED, 0, 1.14, 0.12)
      }),
      moving,
    }
  },
  // Blocks of different shapes come together as one building.
  custom: async () => {
    const drop = (x: number, y: number, at: number) => (o: Object3D, t: number) => {
      const now = around(t, 8)
      const down = step(now, at, at + 0.8) * (1 - step(now, 7.1, 7.7))
      o.position.set(x, mix(y + 0.75, y, down), 0)
      o.rotation.y = (1 - down) * 0.8
    }
    return {
      still: await make((k) => {
        k.rod(1.15, 1.2, 0.12, 0, -1.02, 0, '#bfe0c5', undefined, 56)
        k.box(1.25, 0.5, 0.86, 0, -0.71, 0, NAVY).box(0.28, 0.36, 0.03, 0, -0.78, 0.44, GOLD)
        for (const x of [-0.4, 0.4]) k.box(0.26, 0.2, 0.03, x, -0.68, 0.44, '#cfe8ff')
        for (const [x, z] of [[-0.92, 0.2], [0.93, 0.05], [0.8, 0.5]]) k.rod(0.022, 0.028, 0.14, x, -0.9, z, '#7b553c').add(() => new IcosahedronGeometry(0.15, 2), GREEN, x, -0.72, z)
      }),
      moving: [
        { shape: await make((k) => k.box(0.6, 0.44, 0.8, 0, 0, 0, RED).box(0.24, 0.2, 0.03, 0, 0, 0.41, PAPER)), move: drop(-0.31, -0.24, 0.3) },
        { shape: await make((k) => k.box(0.6, 0.44, 0.8, 0, 0, 0, GOLD).box(0.24, 0.2, 0.03, 0, 0, 0.41, PAPER)), move: drop(0.31, -0.24, 1.3) },
        { shape: await make((k) => k.box(1.0, 0.4, 0.72, 0, 0, 0, GREEN).box(0.62, 0.17, 0.03, 0, 0, 0.37, PAPER)), move: drop(0, 0.18, 2.3) },
        { shape: await make((k) => k.add(() => new CylinderGeometry(0, 0.74, 0.46, 4, 1), '#7a5aa6', 0, 0, 0, { ry: Math.PI / 4 })), move: drop(0, 0.61, 3.3) },
      ],
    }
  },
  // A pillar letterbox, first modelled in Spline. An airmail letter posts itself, and the box gives a small gulp.
  letterbox: async () => {
    const GROUND = -1.2
    const LOOP = 6.5
    return {
      still: await make((k) => {
        k.rod(1.12, 1.16, 0.13, 0, -1.31, 0, '#bfe0c5', undefined, 56).rod(0.78, 0.8, 0.06, 0, -1.22, 0, '#d8d2c4', undefined, 48)
        for (const [x, z, s] of [[-0.88, 0.3, 1], [0.9, 0.2, 0.8], [0.62, -0.7, 1.15]]) k.add(() => new IcosahedronGeometry(0.23, 2), GREEN, x, -1.24 + 0.15 * s, z, {}, [s, s * 0.8, s])
      }),
      moving: [
        {
          shape: await make((k) => {
            k.rod(0.6, 0.63, 0.31, 0, -1.03, 0, NAVY, undefined, 48).rod(0.59, 0.59, 0.08, 0, -0.84, 0, DEEP, undefined, 48)
            k.rod(0.54, 0.54, 1.72, 0, 0, 0, RED, undefined, 56).rod(0.6, 0.57, 0.1, 0, 0.86, 0, DEEP, undefined, 48)
            k.rod(0.64, 0.64, 0.12, 0, 0.98, 0, RED, undefined, 48).add(() => new TorusGeometry(0.63, 0.065, 12, 56), RED, 0, 0.98, 0, { rx: Math.PI / 2 })
            for (let i = 0; i < 28; i++) k.add(() => new SphereGeometry(0.04, 8, 6), DEEP, Math.cos((i / 28) * Math.PI * 2) * 0.68, 0.98, Math.sin((i / 28) * Math.PI * 2) * 0.68, {}, [1, 1.5, 1])
            k.add(() => new SphereGeometry(0.6, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), RED, 0, 1.03, 0, {}, [1, 0.5, 1]).add(() => new SphereGeometry(0.08, 18, 12), GOLD, 0, 1.36, 0)
            k.box(0.8, 0.09, 0.26, 0, 0.66, 0.51, DEEP, { rx: 0.24 }).box(0.66, 0.15, 0.1, 0, 0.53, 0.51, '#120a18').box(0.74, 0.05, 0.14, 0, 0.42, 0.53, GOLD)
            k.slab(roundedRect(0.5, 0.6, 0.03), 0.03, 0, -0.05, 0.53, PAPER, undefined, 0.008).slab(roundedRect(0.38, 0.09, 0.02), 0.012, 0, 0.14, 0.565, RED)
            ;[0.38, 0.38, 0.38, 0.22].forEach((w, i) => k.slab(roundedRect(w, 0.04, 0.015), 0.012, (w - 0.38) / 2, 0.01 - i * 0.09, 0.565, '#8fa0c4'))
            k.rod(0.055, 0.055, 0.04, 0, -0.52, 0.545, GOLD, { rx: Math.PI / 2 }, 22)
          }),
          move: (o, t) => {
            const now = around(t, LOOP)
            const gulp = 1 - 0.05 * Math.sin(step(now, 2.5, 3.2) * Math.PI * 2) * (1 - step(now, 3, 3.3))
            o.scale.set(2 - gulp, gulp, 2 - gulp)
            o.position.y = GROUND * (1 - gulp)
          },
        },
        {
          shape: await make((k) => {
            k.slab(roundedRect(0.6, 0.42, 0.02), 0.02, 0, 0, -0.01, PAPER)
            for (let i = 0; i < 8; i++) for (const y of [-0.19, 0.19]) k.box(0.05, 0.035, 0.03, -0.245 + i * 0.07, y, 0, i % 2 ? BLUE : RED, { rz: 0 })
            k.box(0.1, 0.12, 0.03, 0.2, 0.09, 0.002, BLUE)
            for (const [w, y] of [[0.26, 0.02], [0.18, -0.06]]) k.box(w, 0.022, 0.03, -0.06, y, 0.001, '#8fa0c4')
          }),
          move: (o, t) => {
            const now = around(t, LOOP)
            const near = step(now, 0.5, 1.9)
            const push = step(now, 1.9, 2.7)
            o.position.set(mix(0.72, 0, near), mix(1.1 + Math.sin(t * 2) * 0.03, 0.54, near), mix(1.25, 0.86, near) - push * 0.62)
            o.rotation.set(mix(-0.35, -1.42, near), mix(-0.3, 0, near), mix(0.3, 0, near))
            o.scale.setScalar(Math.max(0.001, step(now, 0, 0.5) * (1 - step(now, 2.7, 2.8))))
          },
        },
      ],
    }
  },
}

export async function buildService(id: ServiceId) {
  return {
    shape: await build[id](),
    paint: new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.02 }),
    halo: makeGlow('#8fb4ff', 0, 0, 2.3),
    turn: -0.8,
  }
}

export function Service({ id, index, parts }: { id: ServiceId; index: number; parts: Awaited<ReturnType<typeof buildService>> }) {
  const spin = useRef<Group>(null)
  const movers = useRef<(Object3D | null)[]>([])
  const name = stageOf(id)

  useFrame((_, delta) => {
    if (!spin.current || !world.near(name)) return
    const r = world.reach(name)
    const made = step(r, 0.04, 0.2)
    spin.current.visible = made > 0.001
    spin.current.scale.setScalar(0.6 + 0.4 * made)
    parts.turn = ease(parts.turn, mix(-0.9, id === 'letterbox' ? 0.34 : -0.3, made) + world.pointer.x * 0.3, 6, delta)
    spin.current.rotation.set(0.16 - world.pointer.y * 0.14, parts.turn + Math.sin(world.time * 0.5 + index) * 0.05, 0)
    parts.shape.moving.forEach((p, i) => movers.current[i] && p.move(movers.current[i]!, world.time + index * 0.7))
    parts.halo.uniforms.uPower.value = made * mix(0.22, 0, world.day)
  })

  return (
    <Stage name={name} size={id === 'letterbox' ? [3.3, 3.3] : [2.95, 2.95]}>
      <Glow material={parts.halo} size={[4.4, 4.4]} position={[0, 0, -0.9]} renderOrder={1} />
      <group ref={spin} visible={false}>
        <mesh geometry={parts.shape.still} material={parts.paint} />
        {parts.shape.moving.map((p, i) => (
          <mesh key={i} ref={(o) => void (movers.current[i] = o)} geometry={p.shape} material={parts.paint} />
        ))}
      </group>
    </Stage>
  )
}
