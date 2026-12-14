import * as THREE from 'three';
import { S } from '../../config';
import { session } from '../../game/state';
import { DayNightController } from '../../compare/dayNight';
import type { WorldScene } from '../../scenes/WorldScene';
import type { Direction, ParkRenderer } from '../worldView';
import type { SubwayScene } from '../../scenes/SubwayScene';
import { ThreeStation } from './ThreeStation';
import { disposeScene } from './disposeScene';
import { Actors } from './actors';
import { addBuildings } from './buildings';
import { addSubwayEntrance } from './entrance';
import { addGround } from './ground';
import { addBenches, addLamps } from './furniture';
import { arch, fountainBasin } from '../mapData';
import { addLandmarks } from './landmarks';
import { Overlay } from './overlay';
import { addPlantings } from './plantings';
import { addTrees } from './trees';

const PITCH = THREE.MathUtils.degToRad(23);
const MAX_BUFFER_PIXELS = 6_000_000;

/** Game (x,y) meters map to Three (x,0,z). The north-facing camera translates
 * with the player but never orbits, keeping the movement axes screen-aligned. */
export class ThreeWorld implements ParkRenderer {
  readonly element = document.createElement('div');
  // Reserve multisampling for small, low-density displays. On Retina screens
  // spend the memory on native pixels instead of extra color and depth samples.
  private renderer = new THREE.WebGLRenderer({
    antialias: window.devicePixelRatio < 1.5 && window.innerWidth * window.innerHeight <= 2_100_000,
  });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.5, 315);
  private fog = new THREE.Fog(0xc4e2f7, 80, 200);
  private lighting = new DayNightController(this.scene);
  private bounce = new THREE.DirectionalLight(0xffe6c8);
  private poolLight = new THREE.PointLight(0x67e8f5, 0, 21);
  private lightMinute = -1;
  private night = 0;
  private shadowAnchor = new THREE.Vector2(Infinity, Infinity);
  private lamps = addLamps(this.scene);
  private entrance: ReturnType<typeof addSubwayEntrance>;
  private buildings = addBuildings(this.scene);
  private landmarks = addLandmarks(this.scene);
  private trees: ReturnType<typeof addTrees>;
  private actors: Actors;
  private overlay: Overlay;
  private width = 0;
  private height = 0;
  private ratio = 0;
  private lastDraw = -Infinity;

  constructor(private world: WorldScene, private onLost: () => void) {
    this.element.className = 'park-view';
    this.element.setAttribute('aria-hidden', 'true');
    this.scene.fog = this.fog;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const shadow = this.lighting.sunLight.shadow;
    const span = 66;
    shadow.camera.left = shadow.camera.bottom = -span;
    shadow.camera.top = shadow.camera.right = span;
    shadow.camera.far = 190;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = 0.07;
    shadow.radius = 2.3;
    if (world.scale.width < 1024) shadow.mapSize.set(1024, 1024);
    const light = new THREE.PointLight(0xffc781, 0, 26);
    light.position.set((arch.b.minX + arch.b.maxX) / 2, 6, arch.b.maxY + 4);
    this.lighting.registerArchLight(light);
    this.bounce.position.set(0.52, 0.07, 1);
    this.poolLight.position.set(fountainBasin.x, 5, fountainBasin.z);
    this.scene.add(light, this.bounce, this.poolLight);
    this.camera.rotation.x = -PITCH;
    this.entrance = addSubwayEntrance(this.scene, world.npcs.find(n => n.def.prop === 'subway')!.home);
    addGround(this.scene, this.entrance.opening);
    addPlantings(this.scene);
    addBenches(this.scene, world.map.benchSpots);
    this.trees = addTrees(this.scene, world.npcs.filter(n => n.def.behavior === 'static').map(n => n.home), this.camera);
    this.actors = new Actors(this.scene, world);
    this.overlay = new Overlay(world, this.camera);
    this.element.append(this.renderer.domElement, this.overlay.canvas);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onLost);
  }

  private resize() {
    const { width, height } = this.world.scale;
    const ratio = Math.min(window.devicePixelRatio, 3, Math.sqrt(MAX_BUFFER_PIXELS / (width * height)));
    if (width === this.width && height === this.height && ratio === this.ratio) return;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    // Resize once. setPixelRatio followed by setSize allocates an intermediate
    // buffer at the previous dimensions during rotation or a monitor change.
    this.renderer.setDrawingBufferSize(width, height, ratio);
    this.overlay.resize(this.renderer.domElement);
    // Frame the Arch and both towers below the controls on narrow screens.
    // setViewOffset also refreshes the projection after the FOV change.
    const portrait = width < height;
    this.camera.fov = portrait ? 47 : 42;
    this.camera.setViewOffset(width, height, 0, -height * (portrait ? 0.235 : 0.26), width, height);
  }

  private lightPark(x: number, z: number) {
    // Only the scenery casts into the shadow map. Reuse it while standing
    // still, including while paused or talking to a character.
    const minute = Math.floor(session.clock);
    const { sunLight, hemiLight, stars } = this.lighting;
    const { x: sx, y: sz } = this.shadowAnchor;
    if (this.lightMinute !== minute || Math.hypot(x - sx, z - sz) > 0.25) {
      this.lightMinute = minute;
      this.shadowAnchor.set(x, z);
      this.night = this.lighting.setTimeOfDay(minute / 60);
      const day = 1 - this.night;
      // Backlight the leaves across Fifth Avenue. A softer light reflected
      // from the plaza keeps the stone faces and brickwork legible in shade.
      const sun = sunLight.position;
      sun.z = -23;
      sun.y *= 0.82;
      sun.setLength(92);
      sunLight.target.position.set(x, 0, z - 18);
      sun.add(sunLight.target.position);
      sunLight.intensity *= 1.65;
      sunLight.color.g *= 1 - 0.09 * day;
      sunLight.color.b *= 1 - 0.23 * day;
      hemiLight.intensity *= 3.25 - day * 1.83;
      this.bounce.color.setHex(0xffe6c8).lerp(sunLight.color, this.night);
      this.bounce.intensity = 0.42 + 0.65 * day;
      this.poolLight.intensity = 75 * this.night;
      stars.position.set(x, 0, z);
      this.fog.color.lerp(sunLight.color, 0.58 * day);
      this.scene.background = this.fog.color;
      this.element.style.setProperty('--sunlight', String(day));
      this.element.style.setProperty('--sun-x', (50 + (sun.x - x) * 0.35) + '%');
      this.lamps(this.night);
      this.entrance.illuminate(this.night);
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.buildings(x, z, this.night);
  }

  render(direction: Direction | null) {
    const w = this.world, cam = w.cameras.main;
    const { x, y: z } = w.player;
    if (!w.scale.width || !w.scale.height) return;
    // Keep full-rate movement. When the student is still, 30 fps is enough
    // for the spray and ambient characters, even on a 120 Hz display.
    const now = w.time.now;
    if (!w.player.moving && now - this.lastDraw < 31 && !cam.fadeEffect.isRunning
      && this.width === w.scale.width && this.height === w.scale.height) return;
    this.lastDraw = now;
    this.resize();
    // The classic camera is alpha-zero. Advance its existing follow smoothing
    // here so the camera can be switched back mid-walk without a jump.
    cam.preRender();
    const distance = (this.width < this.height ? 58 : 43) * w.defaultZoom() / cam.zoom;
    const followX = THREE.MathUtils.clamp(cam.midPoint.x / S, x - 3, x + 3);
    const followZ = THREE.MathUtils.clamp((cam.midPoint.y + 20) / S, z - 3, z + 3);
    this.camera.position.set(followX, distance * Math.sin(PITCH), followZ + distance * Math.cos(PITCH));
    this.fog.near = distance + 50;
    this.fog.far = distance + 225;
    this.lightPark(x, z);
    this.landmarks(w.time.now / 1000, x, z);
    this.trees(x, z);
    this.actors.update(this.lighting.sunLight, this.night);
    this.renderer.render(this.scene, this.camera);
    this.overlay.draw(direction);
  }

  openStation(scene: SubwayScene) {
    return new ThreeStation(scene, this.renderer, this.overlay.canvas, () => this.resize());
  }

  pick(x: number, y: number) {
    return this.overlay.pick(x, y);
  }

  dispose() {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onLost);
    this.element.remove();
    this.actors.dispose();
    disposeScene(this.scene);
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
  }
}
