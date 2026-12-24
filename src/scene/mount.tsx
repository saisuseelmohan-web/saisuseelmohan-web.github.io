import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei/core/PerformanceMonitor'
import { NeutralToneMapping, PCFShadowMap, type Group } from 'three'
import { projects, services } from '../data/site'
import { currentTheme } from '../scripts/theme'
import { buildCard, Card } from './Card'
import { Director } from './Director'
import { buildDoor, Door } from './Doors'
import { backstage } from './Flame'
import { buildService, Service } from './Icons'
import { Lamp } from './Lamp'
import { Lights } from './Lights'
import { Sparks } from './Spark'
import { loop } from './loop'
import { idle, prepare } from './pace'
import { Stage } from './Stage'
import { buildStreet, Street } from './Street'
import { openSurroundings } from './surroundings'
import { FOV, DISTANCE, world, type Tier } from './world'

/** If anything in the 3D world breaks, the page goes back to its still pictures. */
class Safety extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Shows a chapter in 3D only when it is ready. Until then the page keeps its still picture. */
function Chapter({ name, onReady, onFail, children }: { name: string; onReady: () => void; onFail: () => void; children: ReactNode }) {
  const group = useRef<Group>(null)
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    prepare(gl, group.current!, camera, scene)
      .then(() => {
        if (!live) return
        world.open(name)
        onReady()
      })
      .catch(() => live && onFail())
    return () => {
      live = false
    }
    // Runs once: a chapter never changes after it is built.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <group ref={group}>{children}</group>
}

/** The later chapters. Each one is built in small slices while the visitor reads. */
const chapters: { name: string; build: () => Promise<ReactNode> }[] = [
  { name: 'street', build: async () => <Street parts={await buildStreet()} /> },
  ...projects.map((p, i) => ({ name: p.id, build: async () => <Door project={p} index={i} parts={await buildDoor(p, i)} /> })),
  ...services.map((s, i) => ({ name: `service-${s.id}`, build: async () => <Service id={s.id} index={i} parts={await buildService(s.id)} /> })),
  { name: 'card', build: async () => <Card parts={await buildCard()} /> },
]

/** Distance from the middle of the screen to a chapter, so the one the visitor needs next is built first. */
function distance(name: string) {
  const r = document.querySelector(`[data-stage="${name}"]`)?.getBoundingClientRect()
  return r ? Math.max(0, r.top - innerHeight / 2, innerHeight / 2 - r.bottom) : Infinity
}

function World({ onFail }: { onFail: () => void }) {
  const { gl, scene, camera } = useThree()
  const first = useRef<Group>(null)
  const [built, setBuilt] = useState<ReactNode[]>([])

  useEffect(() => {
    let live = true
    let close = () => {}
    const run = async () => {
      // Reflections first: brass needs something to reflect.
      const workshop = await openSurroundings(gl, world.full ? 256 : 128)
      close = workshop.close
      const side = currentTheme() === 'light' ? 1 : 0
      world.surroundings[side] = scene.environment = await workshop.make(side === 1)
      // Then the lamp and its flame. Drawing starts only when nothing has to be waited for.
      const flame = backstage.current
      if (flame) await prepare(gl, flame.scene, flame.camera, flame.scene, flame.target)
      await prepare(gl, first.current!, camera, scene)
      if (!live) return
      world.live = true
      world.open('hero')
      loop.open(gl.getContext() as WebGL2RenderingContext)
      loop.start()
      requestAnimationFrame(() => requestAnimationFrame(() => live && (document.documentElement.dataset.scene = 'on')))

      const left = [...chapters]
      while (left.length && live) {
        await idle()
        left.sort((a, b) => distance(a.name) - distance(b.name))
        const { name, build } = left.shift()!
        const node = await build()
        if (!live) return
        await new Promise<void>((done) => setBuilt((all) => [...all, <Chapter key={name} name={name} onReady={done} onFail={onFail}>{node}</Chapter>]))
      }
      // The other theme's reflections, so switching the theme never has to wait.
      if (live) world.surroundings[1 - side] = await workshop.make(side === 0)
    }
    run().catch((error) => {
      if (!live) return
      console.warn('3D is off, still pictures are shown instead.', error)
      onFail()
    })
    return () => {
      live = world.live = false
      loop.close()
      close()
    }
    // Runs once for the whole visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <Director />
      <Lights />
      <group ref={first}>
        <Stage name="hero" size={[4.6, 6.4]} tall={[3.5, 5.95]} shift={[0, -0.6]} tallShift={[0, -0.36]}>
          <Lamp />
        </Stage>
        <Sparks />
      </group>
      {built}
    </>
  )
}

export function mountScene(onFail: () => void) {
  const host = document.getElementById('scene')
  if (!host) return
  world.canvas = host
  world.tier = (document.documentElement.dataset.tier === 'mobile' ? 'mobile' : 'full') as Tier
  const root = createRoot(host)
  let failed = false
  /** Closes the 3D world for good and hands the page back to its still pictures. */
  const fail = () => {
    if (failed) return
    failed = true
    onFail()
    setTimeout(() => root.unmount())
  }
  const best = Math.min(devicePixelRatio, world.full ? 2 : 1.5)
  function Shell() {
    const [ratio, setRatio] = useState(best)
    return (
      <Safety onFail={fail}>
        <Canvas
          dpr={ratio}
          frameloop="never"
          shadows={world.full ? { type: PCFShadowMap, autoUpdate: false, needsUpdate: true } : false}
          camera={{ fov: FOV, near: 0.1, far: 80, position: [0, 0, DISTANCE] }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
          resize={{ debounce: 120 }}
          fallback={null}
          onCreated={({ gl }) => {
            gl.toneMapping = NeutralToneMapping
            gl.setClearColor(0x000000, 0)
            gl.debug.checkShaderErrors = import.meta.env.DEV
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              fail()
            })
          }}
        >
          <PerformanceMonitor flipflops={3} onDecline={() => {
              world.slow += 1
              setRatio((r) => Math.max(0.85, r * 0.8))
            }} onIncline={() => setRatio((r) => Math.min(best, r * 1.15))} />
          <World onFail={fail} />
        </Canvas>
      </Safety>
    )
  }
  root.render(<Shell />)
}
