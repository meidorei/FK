// Continuous world-space grain stays fixed to the soil while the player orbits the cut.
export const earthMaterial = `
float soilHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.37, 0.53));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float soilNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(mix(soilHash(i),soilHash(i+vec3(1,0,0)),f.x),
                 mix(soilHash(i+vec3(0,1,0)),soilHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(soilHash(i+vec3(0,0,1)),soilHash(i+vec3(1,0,1)),f.x),
                 mix(soilHash(i+vec3(0,1,1)),soilHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float soilTone(vec3 p){
  float bed = soilNoise(p*vec3(2.2,14.0,2.2) + soilNoise(p*3.0));
  float sand = soilNoise(p*61.0), grit = soilNoise(p*135.0);
  float chalk = smoothstep(0.72,0.88,soilNoise(p*24.0));
  return 0.71 + 0.30*bed + 0.17*sand + 0.14*grit + 0.13*chalk;
}
`
