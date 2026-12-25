import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { NeutralToneMapping, PCFShadowMap, type Group } from 'three'
import { projects, services } from '../data/site'
import { currentTheme } from '../scripts/theme'
import { buildCard, Card } from './Card'
import { Courier } from './Courier'
import { Director } from './Director'
import { buildDoor, Door } from './Doors'
import { buildGlobe, EarthPlace, Globe } from './Globe'
import { buildHeavens, Heavens } from './Heavens'
import { buildService, Service } from './Icons'
import { Lights } from './Lights'
import { loop } from './loop'
import { idle, prepare } from './pace'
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
  { name: 'letterbox', build: async () => <Service id="letterbox" index={6} parts={await buildService('letterbox')} /> },
  { name: 'card', build: async () => <Card parts={await buildCard()} /> },
]

/** Distance from the middle of the screen to a chapter, so the one the visitor needs next is built first. */
function distance(name: string) {
  const r = document.querySelector(`[data-stage="${name}"]`)?.getBoundingClientRect()
  return r ? Math.max(0, r.top - innerHeight / 2, innerHeight / 2 - r.bottom) : Infinity
}

function World({ onFail, onPace }: { onFail: () => void; onPace: (change: number) => void }) {
  const { gl, scene, camera } = useThree()
  const first = useRef<Group>(null)
  const [built, setBuilt] = useState<ReactNode[]>([])

  useEffect(() => {
    let live = true
    let close = () => {}
    const run = async () => {
      // The Earth comes first and needs no reflections. Drawing starts only when nothing has to be waited for.
      const show = (name: string, node: ReactNode) =>
        new Promise<void>((done) => setBuilt((all) => [...all, <Chapter key={name} name={name} onReady={done} onFail={onFail}>{node}</Chapter>]))
      await prepare(gl, first.current!, camera, scene)
      const globe = await buildGlobe()
      if (!live) return
      await show('hero', (
        <>
          <Heavens parts={buildHeavens()} />
          <EarthPlace>
            <Globe parts={globe} />
          </EarthPlace>
        </>
      ))
      if (!live) return
      world.live = true
      loop.open(gl.getContext() as WebGL2RenderingContext, {
        onPace,
        onError: (error) => {
          console.warn('3D stopped, still pictures are shown instead.', error)
          onFail()
        },
      })
      loop.start()
      requestAnimationFrame(() => requestAnimationFrame(() => live && (document.documentElement.dataset.scene = 'on')))

      // Reflections come next, because the later chapters have metal and glass.
      const workshop = await openSurroundings(gl, world.full ? 256 : 128)
      close = workshop.close
      if (!live) return close()
      const side = currentTheme() === 'light' ? 1 : 0
      world.surroundings[side] = scene.environment = await workshop.make(side === 1)

      const left = [...chapters]
      while (left.length && live) {
        await idle()
        left.sort((a, b) => distance(a.name) - distance(b.name))
        const { name, build } = left.shift()!
        try {
          const node = await build()
          if (!live) return
          await show(name, node)
        } catch (error) {
          // One missing chapter keeps its still picture. Only the walk along the street cannot do without 3D.
          if (!live) return
          if (name === 'street') throw error
          console.warn(`3D is off for ${name}, its still picture stays.`, error)
        }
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
        <Courier />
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
  /** Large sharp screens would have to draw too many points, so the total is limited. */
  const best = () => Math.min(devicePixelRatio, 2, Math.sqrt((world.full ? 2.8e6 : 1.6e6) / (innerWidth * innerHeight)))
  function Shell() {
    const [ratio, setRatio] = useState(best)
    // Another window size, zoom level or monitor needs another sharpness. A device that was too slow is not pushed up again.
    useEffect(() => {
      let wait = 0
      const change = () => {
        clearTimeout(wait)
        wait = window.setTimeout(() => setRatio((r) => (world.slow ? Math.min(best(), r) : best())), 200)
      }
      addEventListener('resize', change)
      return () => {
        clearTimeout(wait)
        removeEventListener('resize', change)
      }
    }, [])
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
          <World
            onFail={fail}
            onPace={(change) => {
              if (change < 1) world.slow += 1
              setRatio((r) => Math.min(best(), Math.max(0.7, r * change)))
            }}
          />
        </Canvas>
      </Safety>
    )
  }
  root.render(<Shell />)
}
