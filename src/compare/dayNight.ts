// Reusable Day-to-Night Lighting & Atmosphere Rig for Three.js.
// Exposes setTimeOfDay(hour: 0..24) which smoothly drives sun/moon arc, shadow angle,
// sky/fog color, hemisphere bounce, stars, lamppost lights, Arch uplights, and glowing windows.
import * as THREE from 'three';

export interface NightLightRig {
  lampLights: THREE.PointLight[];
  lampGlobes: THREE.MeshStandardMaterial[];
  archLights: THREE.PointLight[];
  cartLight?: THREE.PointLight;
  windowMaterials: THREE.MeshStandardMaterial[];
  stars: THREE.Points;
}

interface TimeStop {
  hour: number;
  sky: number;
  fog: number;
  sunColor: number;
  sunInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  nightGlow: number;
}

const STOPS: TimeStop[] = [
  { hour: 0.0, sky: 0x0b1226, fog: 0x0e1630, sunColor: 0x7b9ce8, sunInt: 0.35, hemiSky: 0x253566, hemiGround: 0x161926, hemiInt: 0.55, nightGlow: 1.0 },
  { hour: 5.2, sky: 0x1a2040, fog: 0x2a294d, sunColor: 0x9aa9e6, sunInt: 0.35, hemiSky: 0x3b4478, hemiGround: 0x222033, hemiInt: 0.6, nightGlow: 0.92 },
  { hour: 6.5, sky: 0xf4a27e, fog: 0xf7bfa0, sunColor: 0xffb37a, sunInt: 1.35, hemiSky: 0xffd1b0, hemiGround: 0x6b5c58, hemiInt: 0.78, nightGlow: 0.35 },
  { hour: 9.0, sky: 0x8cc9f2, fog: 0xbde0f7, sunColor: 0xfff5de, sunInt: 1.85, hemiSky: 0xcbe8ff, hemiGround: 0x9a8c78, hemiInt: 0.9, nightGlow: 0.0 },
  { hour: 12.5, sky: 0x7ec0ee, fog: 0xc4e2f7, sunColor: 0xfff9eb, sunInt: 2.05, hemiSky: 0xdaf0ff, hemiGround: 0xa69882, hemiInt: 0.96, nightGlow: 0.0 },
  { hour: 16.5, sky: 0x94c6e8, fog: 0xd9d8cf, sunColor: 0xffe0a6, sunInt: 1.8, hemiSky: 0xffe8c7, hemiGround: 0x8f7a62, hemiInt: 0.88, nightGlow: 0.06 },
  { hour: 18.0, sky: 0xe88a68, fog: 0xf0ab86, sunColor: 0xff9248, sunInt: 1.45, hemiSky: 0xffbe94, hemiGround: 0x5c474e, hemiInt: 0.76, nightGlow: 0.55 },
  { hour: 19.3, sky: 0x3a285c, fog: 0x452d6b, sunColor: 0x9a7ad9, sunInt: 0.55, hemiSky: 0x60468f, hemiGround: 0x292136, hemiInt: 0.65, nightGlow: 0.92 },
  { hour: 21.0, sky: 0x0e162e, fog: 0x121b38, sunColor: 0x7b9ce8, sunInt: 0.38, hemiSky: 0x283a6e, hemiGround: 0x171b2b, hemiInt: 0.56, nightGlow: 1.0 },
  { hour: 24.0, sky: 0x0b1226, fog: 0x0e1630, sunColor: 0x7b9ce8, sunInt: 0.35, hemiSky: 0x253566, hemiGround: 0x161926, hemiInt: 0.55, nightGlow: 1.0 },
];

const cA = new THREE.Color();
const cB = new THREE.Color();

function lerpColor(hexA: number, hexB: number, t: number, out = new THREE.Color()): THREE.Color {
  cA.setHex(hexA);
  cB.setHex(hexB);
  return out.copy(cA).lerp(cB, t);
}

export class DayNightController {
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly stars: THREE.Points;
  private rig: NightLightRig;
  private currentHour = 15.5;
  private bgColor = new THREE.Color();
  private fogColor = new THREE.Color();
  private mode: '2d' | '2.5d' | '3d' = '2.5d';

  constructor(private scene: THREE.Scene) {
    this.hemiLight = new THREE.HemisphereLight(0xdaf0ff, 0xa69882, 0.95);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5de, 1.9);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Starfield dome that fades in smoothly at twilight & night
    const starCount = 260;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 68;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r * 0.65 + 16;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.45, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.stars = new THREE.Points(geo, mat);
    scene.add(this.stars);

    this.rig = {
      lampLights: [],
      lampGlobes: [],
      archLights: [],
      windowMaterials: [],
      stars: this.stars,
    };
  }

  registerLamp(light: THREE.PointLight, globeMat: THREE.MeshStandardMaterial) {
    this.rig.lampLights.push(light);
    this.rig.lampGlobes.push(globeMat);
  }

  registerArchLight(light: THREE.PointLight) {
    this.rig.archLights.push(light);
  }

  registerCartLight(light: THREE.PointLight) {
    this.rig.cartLight = light;
  }

  registerWindowMaterial(mat: THREE.MeshStandardMaterial) {
    this.rig.windowMaterials.push(mat);
  }

  setMode(mode: '2d' | '2.5d' | '3d') {
    this.mode = mode;
    this.setTimeOfDay(this.currentHour);
  }

  get hour() { return this.currentHour; }

  /**
   * Reusable day-to-night renderer function!
   * Pass any hour in [0, 24) (e.g. 6.5 = Dawn, 12.5 = Noon, 17.5 = Golden Hour, 21.5 = Night)
   * and the entire scene's sky, fog, sun/moon arc, shadows, streetlamps, Arch uplights, and windows update live.
   */
  setTimeOfDay(hour: number) {
    const h = ((hour % 24) + 24) % 24;
    this.currentHour = h;

    // Find surrounding keyframes
    let a = STOPS[0];
    let b = STOPS[STOPS.length - 1];
    for (let i = 0; i < STOPS.length - 1; i++) {
      if (h >= STOPS[i].hour && h <= STOPS[i + 1].hour) {
        a = STOPS[i];
        b = STOPS[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, b.hour - a.hour);
    const t = THREE.MathUtils.smoothstep((h - a.hour) / span, 0, 1);

    lerpColor(a.sky, b.sky, t, this.bgColor);
    lerpColor(a.fog, b.fog, t, this.fogColor);
    this.scene.background = this.bgColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.fogColor);
      this.scene.fog.density = this.mode === '2d' ? 0.0015 : this.mode === '2.5d' ? 0.0095 : 0.0075;
    }
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(this.fogColor);

    // Sun orbits East -> South -> West during daytime (6:00..19:00); Moon takes over at night
    const isDay = h >= 6 && h <= 19;
    const dayFrac = isDay ? (h - 6) / 13 : ((h > 19 ? h - 19 : h + 5) / 11);
    const arcAngle = dayFrac * Math.PI;
    const radius = 38;
    // Slight warm southern elevation so shadows fall naturally toward north/east/west
    const sx = -Math.cos(arcAngle) * radius;
    const sy = Math.max(7, Math.sin(arcAngle) * radius * 0.92);
    const sz = isDay ? 14 - Math.sin(arcAngle) * 8 : 18;
    this.sunLight.position.set(sx, sy, sz);
    this.sunLight.target.position.set(0, 0, -4);

    lerpColor(a.sunColor, b.sunColor, t, this.sunLight.color);
    this.sunLight.intensity = THREE.MathUtils.lerp(a.sunInt, b.sunInt, t) * (this.mode === '2d' ? 0.85 : 1.0);
    this.sunLight.castShadow = this.mode !== '2d';

    lerpColor(a.hemiSky, b.hemiSky, t, this.hemiLight.color);
    lerpColor(a.hemiGround, b.hemiGround, t, this.hemiLight.groundColor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t) * (this.mode === '2d' ? 1.25 : 1.0);

    // Night illumination (lampposts, Arch uplights, apartment windows, halal cart light, stars)
    const glow = THREE.MathUtils.lerp(a.nightGlow, b.nightGlow, t);
    for (const l of this.rig.lampLights) l.intensity = glow * 14;
    for (const m of this.rig.lampGlobes) m.emissiveIntensity = 0.15 + glow * 2.4;
    for (const al of this.rig.archLights) al.intensity = glow * 22;
    if (this.rig.cartLight) this.rig.cartLight.intensity = glow * 10;
    for (const wm of this.rig.windowMaterials) wm.emissiveIntensity = glow * 1.45;

    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.opacity = this.mode === '2d' ? 0 : Math.max(0, (glow - 0.55) / 0.45) * 0.9;
    return glow;
  }
}

export function fmtHour(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${m.toString().padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
