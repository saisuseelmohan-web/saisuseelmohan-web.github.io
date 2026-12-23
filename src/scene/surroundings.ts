import { BackSide, Color, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, type Material, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import { breathe, prepare } from './pace'

type Panel = [color: string, power: number, w: number, h: number, x: number, y: number, z: number]

/** Glowing panels around the objects. Brass and glass only look real when they have something to reflect. */
const night: Panel[] = [
  ['#ff9d45', 6.5, 2, 5, -5, 1.5, 3],
  ['#ffb765', 9, 0.7, 5.5, 5, 1.5, 2.6],
  ['#ff7428', 3.4, 7, 1.6, 0, -4.5, 3],
  ['#ffd9a0', 6, 3, 0.7, 0, 5.2, 2.2],
  ['#ff9a4a', 2.2, 5, 5, 4, 2, -5],
  ['#ff5a1e', 2.6, 4, 4, -4, 0, -5],
  ['#ffc98a', 2, 7, 3.4, 1.5, 3.4, 7],
  ['#ffc67a', 2, 9, 3.4, -1.5, -2, 7.5],
]
const noon: Panel[] = [
  ['#ffffff', 5, 4, 5, -5, 2, 3],
  ['#fff2dc', 6.5, 1.6, 6, 5, 1.5, 3],
  ['#ffd3a0', 2.4, 8, 3, 0, -5, 2],
  ['#ffffff', 5.5, 6, 2, 0, 5.4, 1],
  ['#f2b48a', 1.8, 6, 6, 3, 1, -5.5],
  ['#ffe9d0', 2.6, 6, 6, -4, 0, -5.5],
  ['#fff3dc', 2.6, 9, 4, -1.5, -1.8, 7.5],
]

/** The parts of three's own generator that hold its blur shaders. They exist only after the first two calls. */
interface Workshop {
  _setSize?(size: number): void
  _allocateTargets?(): WebGLRenderTarget
  _blurMaterial?: Material | null
  _ggxMaterial?: Material | null
}

/**
 * Makes the reflections. The blur shaders are heavy, so they are compiled in the background first.
 * Without that step the page would freeze for more than half a second on a phone.
 */
export async function openSurroundings(gl: WebGLRenderer, size: number) {
  const maker = new PMREMGenerator(gl)
  const flat = new OrthographicCamera()
  const { _setSize, _allocateTargets } = maker as unknown as Workshop
  const spare = _setSize && _allocateTargets ? (_setSize.call(maker, size), _allocateTargets.call(maker)) : null
  if (spare) {
    const { _blurMaterial, _ggxMaterial } = maker as unknown as Workshop
    for (const material of [_blurMaterial, _ggxMaterial]) if (material) await prepare(gl, new Mesh(new PlaneGeometry(), material), flat, null, spare)
  }

  const make = async (day: boolean) => {
    const scene = new Scene()
    scene.add(new Mesh(new SphereGeometry(9, 24, 16), new MeshBasicMaterial({ color: new Color(day ? '#e9cfae' : '#1c0b10').multiplyScalar(day ? 0.8 : 1), side: BackSide })))
    for (const [color, power, w, h, x, y, z] of day ? noon : night) {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: 2, toneMapped: false }))
      m.position.set(x, y, z)
      m.lookAt(0, 0, 0)
      scene.add(m)
    }
    if (spare) await prepare(gl, scene, flat, scene, spare)
    await breathe(0)
    const target = maker.fromScene(scene, 0.03, 0.1, 20, { size })
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    return target.texture
  }
  const close = () => {
    maker.dispose()
    spare?.dispose()
  }
  return { make, close }
}
