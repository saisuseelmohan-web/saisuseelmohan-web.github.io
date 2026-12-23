import { Component, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei/core/PerformanceMonitor'
import { NeutralToneMapping, PCFShadowMap, type Camera, type Scene, type WebGLRenderer } from 'three'
import { useEffect } from 'react'
import { Card } from './Card'
import { Director } from './Director'
import { Doors } from './Doors'
import { Icons } from './Icons'
import { Lamp } from './Lamp'
import { Lights } from './Lights'
import { Sparks } from './Spark'
import { Stage } from './Stage'
import { Street } from './Street'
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

/**
 * Prepares every material before it is needed, without blocking the page.
 * three has compileAsync for this, but it crashes if the graphics chip resets while it waits:
 * the renderer then forgets its programs. Here a forgotten program simply counts as done.
 */
function prepare(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const waiting = gl.compile(scene, camera)
  return new Promise<void>((resolve) => {
    const look = () => {
      waiting.forEach((material) => {
        const { currentProgram } = gl.properties.get(material) as { currentProgram?: { isReady(): boolean } }
        if (!currentProgram || currentProgram.isReady()) waiting.delete(material)
      })
      if (waiting.size) setTimeout(look, 10)
      else resolve()
    }
    look()
  })
}

/** Shows the 3D once the first screen is ready to draw. */
function Ready() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    const show = () => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (live) document.documentElement.dataset.scene = 'on'
        }),
      )
    }
    prepare(gl, scene, camera).then(show)
    return () => {
      live = false
    }
  }, [gl, scene, camera])
  return null
}

function World() {
  // The first screen is built first. The rest follows while the visitor reads it.
  const [part, setPart] = useState(0)
  useEffect(() => {
    if (part > 3) return
    const id = setTimeout(() => setPart(part + 1), part === 0 ? 350 : 180)
    return () => clearTimeout(id)
  }, [part])
  return (
    <>
      <Director />
      <Lights />
      <Stage name="hero" size={[4.6, 6.4]} tall={[3.5, 5.75]} shift={[0, -0.6]}>
        <Lamp />
      </Stage>
      <Sparks />
      <Ready />
      {part > 0 && <Street />}
      {part > 1 && <Doors />}
      {part > 2 && <Icons />}
      {part > 3 && <Card />}
      {part > 3 && <Warm />}
    </>
  )
}

function Warm() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    void prepare(gl, scene, camera)
  }, [gl, scene, camera])
  return null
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
          <World />
        </Canvas>
      </Safety>
    )
  }
  root.render(<Shell />)
}
