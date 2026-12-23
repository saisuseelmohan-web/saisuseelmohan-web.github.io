import { forwardRef, useMemo } from 'react'
import { Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type ColorRepresentation } from 'three'
import type { ThreeElements } from '@react-three/fiber'
import { HASH, TO_SCREEN } from './glsl'

/** Settings for light that must work on dark and on pale pages: `cover` 0 only adds light, 1 paints over. */
export const paintLight = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  premultipliedAlpha: true,
} as const

export interface GlowUniforms {
  uColor: { value: Color }
  uPower: { value: number }
  uCover: { value: number }
}

export function makeGlow(color: ColorRepresentation, power = 1, cover = 0, falloff = 2.4) {
  return new ShaderMaterial({
    ...paintLight,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform vec3 uColor; uniform float uPower, uCover;
      ${HASH}${TO_SCREEN}
      void main(){
        float r = length(vUv);
        float a = pow(max(1. - r, 0.), ${falloff.toFixed(2)}) * uPower;
        a += (hash12(gl_FragCoord.xy) - .5) / 180. * step(.004, a);
        a = clamp(a, 0., 1.);
        gl_FragColor = vec4(toScreen(uColor) * a, a * uCover);
      }`,
    uniforms: { uColor: { value: new Color(color) }, uPower: { value: power }, uCover: { value: cover } },
  })
}

type Props = Omit<ThreeElements['mesh'], 'material' | 'ref'> & { material: ShaderMaterial; size: [number, number] }

export const Glow = forwardRef<Mesh, Props>(function Glow({ material, size, ...rest }, ref) {
  return (
    <mesh ref={ref} material={material} {...rest}>
      <planeGeometry args={size} />
    </mesh>
  )
})

export const useGlow = (color: ColorRepresentation, power = 1, cover = 0, falloff = 2.4) =>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(() => makeGlow(color, power, cover, falloff), [])
