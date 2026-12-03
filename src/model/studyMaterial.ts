// Both WebGL scenes sample the same registered photograph in the mesh's own coordinates.
export const studyMaterial = `
vec3 studyClay(vec3 local, float side, sampler2D outside, sampler2D inside) {
  vec2 st = vec2(.5 + .5*local.x, .5 - .5*local.y);
  if (side < .5) return SAMPLE_CLAY(outside,st).rgb;
  if (side < 1.5) return SAMPLE_CLAY(inside,st).rgb;
  if (side > 2.5) return SAMPLE_CLAY(outside,st).rgb;
  vec3 fired = SAMPLE_CLAY(outside, mix(vec2(.5),st,.992)).rgb;
  float temper = fract(sin(dot(floor(local*360.),vec3(37.7,83.1,57.2)))*4375.83);
  return fired * vec3(.95,.91,.86) * (.83+.26*temper);
}`
