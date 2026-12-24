import { Color, MeshStandardMaterial } from 'three'
import { HASH } from './glsl'

export interface HeatUniforms {
  /** 1 is white hot, 0 is cold metal. */
  uHeat: { value: number }
  /** How much of the object exists: 0 nothing, 1 all of it. */
  uForm: { value: number }
}

export const heatUniforms = (): HeatUniforms => ({ uHeat: { value: 0 }, uForm: { value: 1 } })

/** Gold foil: it keeps a little light of its own, and a bright streak slides over it as the card turns. */
const FOIL = /* glsl */ `
        float foil = smoothstep(.5, .9, metalnessFactor);
        float across = vMade.x * .62 + vMade.y * .36 - uSheen;
        float streak = exp(-across * across * 2.6);
        totalEmissiveRadiance += diffuseColor.rgb * foil * (.2 + 1.5 * streak);
        totalEmissiveRadiance += diffuseColor.rgb * (1. - foil) * streak * (.22 + 1.5 * smoothstep(.5, .2, roughnessFactor));`

/** Adds "forged from fire" to a normal metal: it glows when hot, and appears with a burning edge. */
export function forge(material: MeshStandardMaterial, uniforms: HeatUniforms, grain = 2.2, sheen?: { value: number }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, sheen && { uSheen: sheen })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMade; uniform float uHeat, uForm; ${sheen ? 'uniform float uSheen;' : ''} ${HASH}`)
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float grainy = fbm2(vMade.xy * ${grain.toFixed(2)} + vMade.z * 1.7);
        float made = uForm * 1.35 - .15 - grainy;
        if (made < 0.) discard;
        float edge = smoothstep(.13, 0., made) * step(uForm, .999);
        float hot = clamp(uHeat * 1.5 - grainy * .75, 0., 1.);
        diffuseColor.rgb *= 1. - .92 * smoothstep(0., .5, hot);
        totalEmissiveRadiance += mix(vec3(.55, .015, .004), vec3(1.25, .3, .03), hot) * smoothstep(0., .5, hot);
        totalEmissiveRadiance += vec3(3., .85, .12) * edge;${sheen ? FOIL : ''}`,
      )
  }
  material.customProgramCacheKey = () => `forge${grain}${sheen ? 'foil' : ''}`
  return material
}

export const metal = {
  brassNight: new Color('#e2a548'),
  brassNoon: new Color('#d08c26'),
}
