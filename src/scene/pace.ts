import { Material, Mesh, Texture, type Camera, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three'

/** Waits for a quiet moment in the browser. */
export const idle = () =>
  new Promise<void>((done) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => done(), { timeout: 400 })
    else setTimeout(done, 24)
  })

let sliceStart = 0

/**
 * Long work calls this between small steps. After a few milliseconds the browser gets a turn,
 * so taps, scrolling and drawing never wait, and the work still moves on quickly on slow phones.
 */
export async function breathe(limit = 5) {
  if (performance.now() - sliceStart < limit) return
  await new Promise((done) => setTimeout(done))
  sliceStart = performance.now()
}

interface Program {
  isReady(): boolean
  getUniforms(): unknown
  getAttributes(): unknown
  program?: WebGLProgram
}

/**
 * Gets everything inside `object` ready to draw while the page stays free: shaders are compiled in the
 * background by the graphics driver, then pictures are sent to the graphics card one at a time.
 *
 * three has compileAsync for the first half, but it crashes if the graphics chip resets while it waits,
 * because the renderer then forgets its programs. Here a forgotten program simply counts as done.
 */
export async function prepare(gl: WebGLRenderer, object: Object3D, camera: Camera, scene: Scene | null = null, target: WebGLRenderTarget | null = null) {
  const materials = new Set<Material>()
  const owners: Object3D[] = []
  object.traverse((o) => {
    const { material } = o as Mesh
    if (!material || Array.isArray(material) || materials.has(material)) return
    materials.add(material)
    owners.push(o)
  })

  for (const owner of owners) {
    await breathe()
    const { children } = owner
    const before = gl.getRenderTarget()
    owner.children = []
    gl.setRenderTarget(target)
    gl.compile(owner, camera, scene ?? undefined)
    gl.setRenderTarget(before)
    owner.children = children
  }

  const programOf = (m: Material) => (gl.properties.get(m) as { currentProgram?: Program }).currentProgram
  const waiting = new Set(materials)
  while (waiting.size) {
    waiting.forEach((m) => {
      const program = programOf(m)
      if (!program || program.isReady()) waiting.delete(m)
    })
    if (waiting.size) await new Promise((done) => setTimeout(done, 12))
  }

  // A program that this device could not build would leave an empty space, so the page is told.
  const chip = gl.getContext()
  for (const m of materials) {
    const program = programOf(m)?.program
    if (program && !chip.isContextLost() && !chip.getProgramParameter(program, chip.LINK_STATUS)) throw new Error(`Shader failed: ${chip.getProgramInfoLog(program)}`)
  }

  const pictures = new Set<Texture>()
  for (const m of materials) {
    await breathe()
    programOf(m)?.getUniforms()
    programOf(m)?.getAttributes()
    for (const value of Object.values(m)) if (value instanceof Texture) pictures.add(value)
  }
  for (const picture of pictures) {
    if (picture.isRenderTargetTexture) continue
    await breathe()
    gl.initTexture(picture)
  }
}

/** Loads a picture without blocking the page. It arrives upside down compared with other three textures. */
export async function picture(src: string) {
  // Weak mobile data often fails once, so there is a second try.
  const file = await fetch(src).catch(() => new Promise<Response>((done) => setTimeout(() => done(fetch(src)), 1200)))
  if (!file.ok) throw new Error(`Picture not found: ${src}`)
  const t = new Texture(await createImageBitmap(await file.blob()))
  t.flipY = false
  t.needsUpdate = true
  return t
}

