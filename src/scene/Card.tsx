import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Mesh, MeshStandardMaterial, NoColorSpace, Raycaster, Vector2 } from 'three'
import { contact, site, words } from '../data/site'
import { Glow, makeGlow } from './glow'
import { forge, heatUniforms } from './heat'
import { bodyFont, displayFont, Kit, paint, roundedRect } from './kit'
import { breathe } from './pace'
import { Stage } from './Stage'
import { ease, mix, step, world } from './world'

const CW = 4.3
const CH = 2.46
const PX = 1400
const PY = Math.round((PX * CH) / CW)

type Draw = (c: CanvasRenderingContext2D, ink: string, soft: string, varnish: string) => void

function flame(c: CanvasRenderingContext2D, x: number, y: number, s: number, line = false) {
  c.beginPath()
  c.moveTo(x, y - s)
  c.bezierCurveTo(x + s * 0.16, y - s * 0.5, x + s * 0.62, y - s * 0.26, x + s * 0.5, y + s * 0.26)
  c.bezierCurveTo(x + s * 0.42, y + s * 0.62, x - s * 0.42, y + s * 0.62, x - s * 0.5, y + s * 0.26)
  c.bezierCurveTo(x - s * 0.56, y - s * 0.04, x - s * 0.24, y - s * 0.16, x - s * 0.2, y - s * 0.44)
  c.bezierCurveTo(x - s * 0.06, y - s * 0.3, x + s * 0.02, y - s * 0.6, x, y - s)
  c.closePath()
  if (line) c.stroke()
  else c.fill()
}

const front: Draw = (c, ink, soft, varnish) => {
  // A large flame in glossy varnish. It shows best when the light slides over it.
  c.save()
  c.beginPath()
  c.roundRect(38, 38, PX - 76, PY - 76, 44)
  c.clip()
  c.strokeStyle = varnish
  for (let i = 0; i < 6; i++) {
    c.lineWidth = 30 - i * 3
    flame(c, 1090, 520 + i * 16, 560 - i * 96, true)
  }
  c.restore()
  c.strokeStyle = ink
  c.lineWidth = 5
  c.beginPath()
  c.roundRect(38, 38, PX - 76, PY - 76, 44)
  c.stroke()
  c.fillStyle = ink
  flame(c, 158, 190, 86)
  c.font = `800 134px ${displayFont()}`
  c.textBaseline = 'alphabetic'
  const [first, ...rest] = site.name.split(' ')
  c.fillText(`${first} ${rest[0]}`, 92, 486)
  c.fillText(rest.slice(1).join(' '), 92, 606)
  c.fillStyle = soft
  c.font = `500 43px ${bodyFont()}`
  c.fillText('Websites for clinics, hospitals', 95, 686)
  c.fillText('and local businesses', 95, 738)
}

interface Button {
  label: string
  href: string
  y: number
  main?: boolean
}
const buttons: Button[] = [
  { label: words.quote, href: contact.whatsapp, y: 96, main: true },
  { label: `${words.call}: ${contact.phoneText}`, href: contact.phoneHref, y: 316 },
  { label: words.email, href: contact.emailHref, y: 536 },
]
const BH = 172

const back: Draw = (c, ink, soft) => {
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  buttons.forEach((b) => {
    c.beginPath()
    c.roundRect(110, b.y, PX - 220, BH, 34)
    c.lineWidth = 5
    if (b.main) {
      c.fillStyle = ink
      c.fill()
      c.fillStyle = soft === '#000' ? '#000' : '#2a0c0e'
    } else {
      c.strokeStyle = ink
      c.stroke()
      c.fillStyle = ink
    }
    c.font = `${b.main ? 800 : 700} ${b.main ? 78 : 62}px ${b.main ? displayFont() : bodyFont()}`
    c.fillText(b.label, PX / 2, b.y + BH / 2 + (b.main ? 6 : 2))
  })
}

/** Colour picture plus a mask that makes the lettering real metal foil. */
function face(draw: Draw) {
  const color = paint(PX, PY, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#a30f35')
    g.addColorStop(1, '#5c0822')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    draw(c, '#ffd68a', '#ffe9cc', '#a81a3c')
  })
  const mask = paint(PX, PY, (c, w, h) => {
    c.fillStyle = 'rgb(0,170,0)'
    c.fillRect(0, 0, w, h)
    draw(c, 'rgb(0,70,245)', '#000', 'rgb(0,46,0)')
  })
  mask.colorSpace = NoColorSpace
  return { color, mask }
}

/** Everything the card needs, made in small slices. */
export async function buildCard() {
  const heat = heatUniforms()
  const sheen = { value: 0 }
  const make = async (draw: Draw) => {
    await breathe()
    const { color, mask } = face(draw)
    return forge(new MeshStandardMaterial({ map: color, metalnessMap: mask, roughnessMap: mask, metalness: 1, roughness: 1 }), heat, 1.5, sheen)
  }
  const edge = new Kit()
  edge.slab(roundedRect(CW - 0.02, CH - 0.02, 0.12), 0.05, 0, 0, -0.025, '#e2a548', undefined, 0.012)
  return {
    heat,
    sheen,
    front: await make(front),
    back: await make(back),
    body: await edge.build(),
    edge: forge(new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.25 }), heat, 1.5),
    halo: makeGlow('#ff4a12', 0, 0, 2.2),
    shade: makeGlow('#5a1408', 0, 1, 1.7),
  }
}

export function Card({ parts }: { parts: Awaited<ReturnType<typeof buildCard>> }) {
  const camera = useThree((s) => s.camera)
  const spin = useRef<Group>(null)
  const frontMesh = useRef<Mesh>(null)
  const backMesh = useRef<Mesh>(null)
  const motion = useMemo(() => ({ turn: 0, goal: 0, tilt: 0, drag: false, x: 0, y: 0, moved: 0, base: 0, speed: 0 }), [])

  useEffect(() => {
    const stage = document.querySelector<HTMLElement>('[data-stage=card]')
    const turnButton = document.querySelector<HTMLElement>('[data-turn-card]')
    if (!stage) return
    const caster = new Raycaster()
    const flip = () => {
      motion.goal = (Math.round(motion.goal / Math.PI) + 1) * Math.PI
    }
    const linkAt = (e: PointerEvent) => {
      if (!backMesh.current) return null
      const at = new Vector2((e.clientX / world.width) * 2 - 1, 1 - (e.clientY / world.height) * 2)
      caster.setFromCamera(at, camera)
      const hit = caster.intersectObject(backMesh.current)[0]
      if (!hit?.uv || Math.cos(motion.turn) > 0) return null
      const y = (1 - hit.uv.y) * PY
      const x = hit.uv.x * PX
      return buttons.find((b) => y > b.y - 12 && y < b.y + BH + 12 && x > 90 && x < PX - 90) ?? null
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      Object.assign(motion, { drag: true, x: e.clientX, y: e.clientY, moved: 0, base: motion.goal, speed: 0 })
      stage.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!motion.drag) {
        stage.style.cursor = linkAt(e) ? 'pointer' : ''
        return
      }
      const dx = e.clientX - motion.x
      motion.moved = Math.max(motion.moved, Math.abs(dx), Math.abs(e.clientY - motion.y))
      motion.speed = e.movementX
      motion.goal = motion.base + (dx / Math.max(260, stage.clientWidth)) * Math.PI * 1.5
      motion.tilt = MathUtils.clamp((e.clientY - motion.y) / 500, -0.35, 0.35)
    }
    const up = (e: PointerEvent) => {
      if (!motion.drag) return
      motion.drag = false
      motion.tilt = 0
      if (motion.moved < 7) {
        const link = linkAt(e)
        if (!link) flip()
        else if (link.href.startsWith('http')) window.open(link.href, '_blank', 'noopener')
        else location.href = link.href
      } else motion.goal = Math.round((motion.goal + motion.speed * 0.04) / Math.PI) * Math.PI
    }
    const stop = () => {
      motion.drag = false
      motion.goal = Math.round(motion.goal / Math.PI) * Math.PI
    }
    stage.addEventListener('pointerdown', down)
    stage.addEventListener('pointermove', move)
    stage.addEventListener('pointerup', up)
    stage.addEventListener('pointercancel', stop)
    turnButton?.addEventListener('click', flip)
    return () => {
      stage.removeEventListener('pointerdown', down)
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerup', up)
      stage.removeEventListener('pointercancel', stop)
      turnButton?.removeEventListener('click', flip)
    }
  }, [camera, motion])

  useFrame((_, delta) => {
    if (!spin.current || !world.near('card')) return
    const r = world.reach('card')
    const d = world.day
    const made = step(r, 0.24, 0.44)
    parts.heat.uForm.value = made
    parts.heat.uHeat.value = (1 - step(r, 0.36, 0.52)) * 0.9
    motion.turn = ease(motion.turn, motion.goal, motion.drag ? 18 : 6.5, delta)
    const sway = Math.sin(world.time * 0.7) * 0.07
    spin.current.visible = made > 0.001
    spin.current.rotation.set(
      ease(spin.current.rotation.x, 0.1 + motion.tilt - world.pointer.y * 0.12, 8, delta),
      motion.turn - 0.3 * (1 - step(r, 0.42, 0.5)) - 0.16 + sway + world.pointer.x * 0.2,
      0.025,
    )
    spin.current.position.y = Math.sin(world.time * 0.9) * 0.05
    parts.sheen.value = Math.sin(spin.current.rotation.y) * 6.5 + spin.current.rotation.x * 2 + 0.5
    parts.halo.uniforms.uPower.value = made * mix(0.44, 0.2, d)
    parts.halo.uniforms.uCover.value = d * 0.6
    parts.halo.uniforms.uColor.value.set(d > 0.5 ? '#ffb27a' : '#ff3d10')
    parts.shade.uniforms.uPower.value = made * mix(0, 0.4, d)
  })

  return (
    <Stage name="card" size={[5.3, 3.7]} tall={[4.75, 3.3]}>
      <Glow material={parts.halo} size={[9, 7]} position={[0, 0, -1.2]} renderOrder={1} />
      <Glow material={parts.shade} size={[4.6, 0.6]} position={[0.1, -1.66, -0.6]} renderOrder={1} />
      <group ref={spin} visible={false}>
        <mesh geometry={parts.body} material={parts.edge} />
        <mesh ref={frontMesh} material={parts.front} position={[0, 0, 0.0385]}>
          <planeGeometry args={[CW - 0.09, CH - 0.09]} />
        </mesh>
        <mesh ref={backMesh} material={parts.back} position={[0, 0, -0.0385]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[CW - 0.09, CH - 0.09]} />
        </mesh>
      </group>
    </Stage>
  )
}
