import * as THREE from 'three';

// Paint one wrapping band of fair-weather clouds. The red channel holds
// the silvery edges, alpha the billows. The sky shader lights both at dusk.
function cloudBank() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  let seed = 711;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [cx, base, size] of [[146, 113, 0.85], [382, 152, 1.32], [676, 121, 0.55],
    [842, 158, 1], [1142, 103, 1.18], [1410, 146, 0.7]]) {
    c.save();
    c.translate(cx, base);
    c.scale(size, size);
    const lobes = Array.from({ length: 34 }, () => {
      const x = (random() - 0.5) * 264, rise = Math.max(0, 1 - Math.abs(x + 17) / 156);
      const r = (7 + 26 * random()) * (0.4 + rise * 0.76);
      return { x, y: -rise * rise * (12 + random() * 29), r };
    });
    // Draw the rim as a continuous silhouette so overlapping lobes
    // don't form rings. The broad undersides catch the cool sky light.
    for (const [dy, tint] of [[-4, '#fff'], [0, '#ddd'], [11, '#999'], [26, '#555']] as const) {
      c.fillStyle = tint;
      for (const { x, y, r } of lobes) {
        if (y + dy > 4) continue;
        c.beginPath();
        c.ellipse(x, y + dy, r * 1.6, r * 0.8, 0, 0, 2 * Math.PI);
        c.fill();
      }
    }
    for (let i = 0; i < 12; i++) {
      c.fillStyle = '#ffffff88';
      c.fillRect(random() * 240 - 139, random() * 20 + 4, 12 + random() * 54, 1 + random() * 2);
    }
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

/** Project the clouds by viewing direction. Translating the camera leaves
 * them at infinity, while turning toward a campus building reveals new sky. */
export function addParkSky(scene: THREE.Scene) {
  const clouds = cloudBank();
  const uniforms = {
    clouds: { value: clouds },
    zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    sunlight: { value: new THREE.Color() }, day: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 zenith, horizon, sunlight;
      uniform float day;
      uniform sampler2D clouds;
      void main() {
        vec3 dir = normalize(ray);
        float y = dir.y;
        vec3 sky = mix(horizon, zenith, smoothstep(-.054, .10, y));
        float u = atan(dir.x, -dir.z) / 1.5707963 + .395;
        vec4 bank = texture2D(clouds, vec2(u, (y + .056) * 3.6));
        vec3 pale = mix(horizon, sunlight, .72);
        vec3 color = mix(mix(sky, horizon, .28), pale, bank.r);
        gl_FragColor = vec4(mix(sky, color, bank.a * (.025 + .8 * day)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => clouds.dispose());
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  sky.frustumCulled = false;
  // Draw only where opaque scenery hasn't already filled the depth buffer.
  sky.renderOrder = 100;
  scene.add(sky);
  const blue = new THREE.Color(0x479fdf), pearl = new THREE.Color(0xfff7d6);
  return (background: THREE.Color, fog: THREE.Color, sun: THREE.Color, night: number) => {
    const day = 1 - night;
    uniforms.zenith.value.copy(background).lerp(blue, day ** 1.5);
    uniforms.horizon.value.copy(fog).lerp(pearl, day * 0.34);
    uniforms.sunlight.value.copy(sun).lerp(pearl, day * 0.62);
    uniforms.day.value = day;
  };
}
