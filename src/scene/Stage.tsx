import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { world } from './world'

interface Props {
  name: string
  /** Size the content was designed for. It is scaled to fit the empty space in the page. */
  size: [number, number]
  /** Different design size on tall phone screens. */
  tall?: [number, number]
  shift?: [number, number]
  tallShift?: [number, number]
  children: ReactNode
}

/** Places a chapter exactly on its empty space in the page and hides it when it is off the screen. */
export function Stage({ name, size, tall, shift = [0, 0], tallShift = shift, children }: Props) {
  const group = useRef<Group>(null)
  useFrame(() => {
    const g = group.current
    const box = world.boxes[name]
    if (!g || !box) return
    g.visible = world.ready.has(name) && world.near(name) && !world.above && world.street.weight === 0
    const [w, h] = world.portrait && tall ? tall : size
    const move = world.portrait ? tallShift : shift
    const scale = Math.min(box.w / w, box.h / h)
    g.position.set(box.x + move[0] * scale, box.y + move[1] * scale, 0)
    g.scale.setScalar(scale)
  }, -3)
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  )
}
