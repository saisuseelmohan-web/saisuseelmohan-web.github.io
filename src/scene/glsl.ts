/** Small shader pieces shared by several objects. */

// Hash after Dave Hoskins (MIT): gives the same result on phones and computers.
export const HASH = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ return vnoise(p)*.55 + vnoise(p*2.03+7.1)*.28 + vnoise(p*4.1+3.7)*.17; }
`

/** Shows linear colour correctly on screen, without the scene's tone curve. */
export const TO_SCREEN = /* glsl */ `
vec3 toScreen(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
`
