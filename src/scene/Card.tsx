import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Mesh, MeshStandardMaterial, Raycaster, Vector2 } from 'three'
import { contact, site, words } from '../data/site'
import { Glow, makeGlow } from './glow'
import { bodyFont, displayFont, Kit, paint, roundedRect } from './kit'
import { breathe } from './pace'
import { Stage } from './Stage'
import { ease, mix, step, world } from './world'

const CW = 4.3
const CH = 2.46
const PX = 1400
const PY = Math.round((PX * CH) / CW)

const INK = '#1c2f63'
const RED = '#b5122f'

type Draw = (c: CanvasRenderingContext2D) => void

/** The folded plane of the logo, `s` pixels wide. */
function plane(c: CanvasRenderingContext2D, x: number, y: number, s: number, colors = ['#d42a48', '#7e0a1f', '#b5122f']) {
  const k = s / 32
  const parts = [[31, 1, 1, 12.5, 10, 16.7], [31, 1, 10, 16.7, 11.5, 27, 16.5, 20.2], [31, 1, 14.5, 18.6, 24, 25]]
  parts.forEach((p, i) => {
    c.fillStyle = colors[i]
    c.beginPath()
    for (let n = 0; n < p.length; n += 2) c.lineTo(x + p[n] * k, y + p[n + 1] * k)
    c.fill()
  })
}

const front: Draw = (c) => {
  // The plane's route, then a stamp with the small Earth.
  c.strokeStyle = '#9db4dc'
  c.lineWidth = 7
  c.setLineDash([20, 18])
  c.beginPath()
  c.moveTo(250, 178)
  c.bezierCurveTo(480, 60, 640, 330, 1010, 190)
  c.stroke()
  c.setLineDash([])
  plane(c, 96, 100, 138)
  c.fillStyle = '#2f5aa8'
  c.fillRect(1040, 92, 250, 292)
  c.strokeStyle = '#f8faff'
  c.lineWidth = 12
  c.setLineDash([0.1, 24])
  c.lineCap = 'round'
  c.strokeRect(1040, 92, 250, 292)
  c.setLineDash([])
  c.save()
  c.beginPath()
  c.arc(1165, 218, 82, 0, 7)
  c.fillStyle = '#7cc4ee'
  c.fill()
  c.clip()
  c.fillStyle = '#58b27a'
  for (const [x, y, w, h, r] of [[1128, 186, 54, 40, 0.4], [1202, 226, 44, 62, -0.3], [1144, 270, 60, 22, 0.1], [1186, 152, 40, 18, 0.2]]) {
    c.beginPath()
    c.ellipse(x, y, w, h, r, 0, 7)
    c.fill()
  }
  c.restore()
  c.fillStyle = '#f8faff'
  c.font = `600 46px ${displayFont()}`
  c.textAlign = 'center'
  c.fillText('INDIA', 1165, 354)
  c.textAlign = 'left'
  c.fillStyle = INK
  c.textBaseline = 'alphabetic'
  const [first, ...rest] = site.name.split(' ')
  c.font = `600 134px ${displayFont()}`
  c.fillText(`${first} ${rest[0]}`, 92, 452)
  c.fillText(rest.slice(1).join(' '), 92, 572)
  c.font = `600 47px ${bodyFont()}`
  c.fillStyle = RED
  c.fillText('Any business. Any problem.', 95, 650)
  c.fillStyle = '#43517c'
  c.font = `500 43px ${bodyFont()}`
  c.fillText(site.place, 95, 712)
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

const back: Draw = (c) => {
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  buttons.forEach((b) => {
    c.beginPath()
    c.roundRect(110, b.y, PX - 220, BH, 34)
    c.lineWidth = 5
    c.fillStyle = b.main ? RED : '#f8faff'
    c.fill()
    c.strokeStyle = b.main ? RED : INK
    c.stroke()
    c.fillStyle = b.main ? '#f8faff' : INK
    c.font = `600 ${b.main ? 78 : 62}px ${b.main ? displayFont() : bodyFont()}`
    c.fillText(b.label, PX / 2, b.y + BH / 2 + (b.main ? 6 : 2))
  })
}

/** Warm paper with an airmail border, a few fold lines and the words. */
function face(draw: Draw) {
  return paint(PX, PY, (c, w, h) => {
    c.fillStyle = '#fff8e9'
    c.fillRect(0, 0, w, h)
    c.save()
    c.beginPath()
    c.rect(0, 0, w, h)
    c.rect(30, 30, w - 60, h - 60)
    c.clip('evenodd')
    for (let i = -10, n = 0; i < 40; i++, n++) {
      c.fillStyle = ['#c62845', '#fff8e9', '#2f5aa8', '#fff8e9'][n % 4]
      c.beginPath()
      c.moveTo(i * 56, h); c.lineTo(i * 56 + 56, h); c.lineTo(i * 56 + 56 + h * 0.5, 0); c.lineTo(i * 56 + h * 0.5, 0)
      c.fill()
    }
    c.restore()
    c.strokeStyle = 'rgba(120, 100, 70, 0.13)'
    c.lineWidth = 4
    for (const [x1, y1, x2, y2] of [[30, h / 2, w - 30, h / 2], [30, h - 30, w * 0.42, h / 2], [30, 30, w * 0.42, h / 2]]) {
      c.beginPath()
      c.moveTo(x1, y1)
      c.lineTo(x2, y2)
      c.stroke()
    }
    draw(c)
  })
}

/** Everything the card needs, made in small slices. */
export async function buildCard() {
  const make = async (draw: Draw) => {
    await breathe()
    return new MeshStandardMaterial({ map: face(draw), roughness: 0.75, metalness: 0 })
  }
  const edge = new Kit()
  edge.slab(roundedRect(CW - 0.02, CH - 0.02, 0.05), 0.05, 0, 0, -0.025, '#f1e4c8', undefined, 0.012)
  return {
    front: await make(front),
    back: await make(back),
    body: await edge.build(),
    edge: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    halo: makeGlow('#8fb4ff', 0, 0, 2.2),
    shade: makeGlow('#16234f', 0, 1, 1.7),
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
    const made = step(r, 0.12, 0.34)
    spin.current.scale.setScalar(0.5 + 0.5 * made)
    motion.turn = ease(motion.turn, motion.goal, motion.drag ? 18 : 6.5, delta)
    const sway = Math.sin(world.time * 0.7) * 0.07
    spin.current.visible = made > 0.001
    spin.current.rotation.set(
      ease(spin.current.rotation.x, 0.1 + motion.tilt - world.pointer.y * 0.12, 8, delta),
      motion.turn - 0.3 * (1 - step(r, 0.42, 0.5)) - 0.16 + sway + world.pointer.x * 0.2,
      0.025,
    )
    spin.current.position.y = Math.sin(world.time * 0.9) * 0.05
    parts.halo.uniforms.uPower.value = made * mix(0.24, 0, d)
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
