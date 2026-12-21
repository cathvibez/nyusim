import { parkPixelRatio } from '../resolution';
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
import { campusName, facesWest, nearbyCampus } from '../campusArt';
import { arch, findBuilding, fountainBasin } from '../mapData';
import { addLandmarks } from './landmarks';
import { Overlay } from './overlay';
import { addPlantings } from './plantings';
import { addParkSky } from './parkSky';
import { addTrees } from './trees';

const goddard = findBuilding('Paulette Goddard Hall');
const PITCH = THREE.MathUtils.degToRad(26.5);
const SETUP_SLICE_MS = 14;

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
  private sky = addParkSky(this.scene);
  private coolSky = new THREE.Color(0xb9dcff);
  private bounce = new THREE.DirectionalLight(0xffe6c8);
  private archLight = new THREE.PointLight(0xffce8c, 0, 36);
  private poolLight = new THREE.PointLight(0x67e8f5, 0, 21);
  private lightMinute = -1;
  private night = 0;
  private shadowAnchor = new THREE.Vector2(Infinity, Infinity);
  private lamps = addLamps(this.scene);
  private entrance: ReturnType<typeof addSubwayEntrance>;
  private buildings!: Awaited<ReturnType<typeof addBuildings>>;
  private landmarks!: ReturnType<typeof addLandmarks>;
  private trees!: ReturnType<typeof addTrees>;
  private actors: Actors;
  private overlay: Overlay;
  private width = 0;
  private height = 0;
  private ratio = 0;
  private exterior = false;
  private atWindow = false;
  private entryZoom = 1;
  private lastDraw = -Infinity;

  private constructor(private world: WorldScene, private onLost: () => void) {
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
    this.archLight.position.set((arch.b.minX + arch.b.maxX) / 2 - 1.5, 8, arch.b.maxY + 8);
    this.bounce.position.set(-0.42, 0.16, 1);
    this.poolLight.position.set(fountainBasin.x, 5, fountainBasin.z);
    this.scene.add(this.archLight, this.bounce, this.poolLight);
    this.camera.rotation.x = -PITCH;
    this.entrance = addSubwayEntrance(this.scene, world.npcs.find(n => n.def.prop === 'subway')!.home);
    this.actors = new Actors(this.scene, world);
    this.overlay = new Overlay(world, this.camera);
    this.element.append(this.renderer.domElement, this.overlay.canvas);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onLost);
  }

  /** Build offscreen while Phaser keeps drawing Classic. Leave time for input
   * between batches, especially on small devices with slower canvas uploads. */
  static async create(world: WorldScene, onLost: () => void, signal: AbortSignal) {
    const park = new ThreeWorld(world, onLost);
    // Shader compilation can outlive the request. Release its context even
    // when the GPU has not signalled completion or the page is hidden.
    const cancelSetup = () => park.dispose();
    signal.addEventListener('abort', cancelSetup, { once: true });
    let deadline = 0;
    async function checkpoint() {
      signal.throwIfAborted();
      if (performance.now() < deadline) return;
      // A hidden page may never receive another animation frame.
      await new Promise<void>((resolve, reject) => {
        const frame = requestAnimationFrame(() => {
          signal.removeEventListener('abort', cancel);
          resolve();
        });
        function cancel() {
          cancelAnimationFrame(frame);
          reject(signal.reason);
        }
        signal.addEventListener('abort', cancel, { once: true });
      });
      deadline = performance.now() + SETUP_SLICE_MS;
    }
    try {
      await checkpoint();
      park.resize();
      await checkpoint();
      park.buildings = await addBuildings(park.scene, checkpoint);
      await checkpoint();
      park.landmarks = addLandmarks(park.scene);
      await addGround(park.scene, park.entrance.opening, checkpoint);
      await checkpoint();
      addPlantings(park.scene);
      addBenches(park.scene, world.map.benchSpots);
      await checkpoint();
      park.trees = addTrees(park.scene, world.npcs.filter(n => n.def.behavior === 'static').map(n => n.home), park.camera);
      await checkpoint();
      park.lightPark(world.player.x, world.player.y);
      park.actors.update(park.lighting.sunLight, park.night);
      const compiled = park.renderer.compileAsync(park.scene, park.camera);
      // Upload the sprite sheets and façade textures while the GPU links programs.
      const textures = new Set<THREE.Texture>();
      park.scene.traverse(object => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
        const { map, emissiveMap } = object.material;
        if (map) textures.add(map);
        if (emissiveMap) textures.add(emissiveMap);
      });
      for (const texture of textures) {
        await checkpoint();
        park.renderer.initTexture(texture);
      }
      await compiled;
      // The first shadow pass also creates GPU buffers. Run it on the detached
      // canvas after a Classic frame, then draw the live camera on handover.
      deadline = 0;
      await checkpoint();
      park.draw(null, true);
      return park;
    } catch (error) {
      if (!signal.aborted) park.dispose();
      throw error;
    } finally {
      signal.removeEventListener('abort', cancelSetup);
    }
  }

  private resize() {
    const { width, height } = this.world.scale;
    const ratio = parkPixelRatio(width, height);
    const framingChanged = this.atWindow !== this.world.windowView;
    this.atWindow = this.world.windowView;
    if (width === this.width && height === this.height && ratio === this.ratio) {
      if (framingChanged) this.frameCamera();
      return;
    }
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    // Resize once. setPixelRatio followed by setSize allocates an intermediate
    // buffer at the previous dimensions during rotation or a monitor change.
    this.renderer.setDrawingBufferSize(width, height, ratio);
    this.overlay.resize(this.renderer.domElement);
    this.frameCamera();
  }

  private frameCamera() {
    const { width, height } = this;
    if (this.atWindow) {
      // Center the view in the opening, without the offset reserved for the HUD.
      // Keep a 40° horizontal field on phones so neither landmark falls behind a curtain.
      const halfAngle = THREE.MathUtils.degToRad(20);
      this.camera.fov = Math.max(24, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfAngle) * height / width)));
      this.camera.aspect = width / height;
      this.camera.clearViewOffset();
      return;
    }
    // Frame the Arch and both towers below the controls on narrow screens.
    // setViewOffset also refreshes the projection after the FOV change.
    const portrait = width < height;
    this.camera.fov = portrait ? 48 : 44.5;
    this.camera.setViewOffset(width, height, 0, -height * (portrait ? 0.235 : 0.272), width, height);
  }

  /** Move the shadow frustum only by whole shadow-map texels across the light's view.
   *  Otherwise every re-centre (each game minute, every 25 cm walked) resamples the
   *  shadow edges on a new grid and they crawl across the ground. */
  private snapToShadowTexels(target: THREE.Vector3, toSun: THREE.Vector3, shadow: THREE.DirectionalLightShadow) {
    const cam = shadow.camera;
    const texel = (cam.right - cam.left) / shadow.mapSize.x;
    const forward = this.snapForward.copy(toSun).normalize();
    const right = this.snapRight.crossVectors(THREE.Object3D.DEFAULT_UP, forward).normalize();
    const up = this.snapUp.crossVectors(forward, right);
    const r = target.dot(right), u = target.dot(up);
    target.addScaledVector(right, Math.round(r / texel) * texel - r).addScaledVector(up, Math.round(u / texel) * texel - u);
  }
  private snapForward = new THREE.Vector3();
  private snapRight = new THREE.Vector3();
  private snapUp = new THREE.Vector3();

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
      sun.y *= 0.82 + 0.28 * day;
      sun.setLength(92);
      // Bound the direct light falling on horizontal surfaces. At noon
      // the overhead sun otherwise washes out the paving joints and spray.
      sunLight.intensity = Math.min(sunLight.intensity * (1.65 + 0.47 * day), 1.7 * 92 / sun.y);
      sunLight.target.position.set(x, 0, z - 18);
      this.snapToShadowTexels(sunLight.target.position, sun, sunLight.shadow);
      sun.add(sunLight.target.position);
      sunLight.color.g *= 1 - 0.04 * day;
      sunLight.color.b *= 1 - 0.11 * day;
      hemiLight.color.lerp(this.coolSky, day * 0.68);
      hemiLight.intensity *= 3.25 - day * 1.44;
      this.bounce.color.setHex(0xffefd8).lerp(sunLight.color, this.night);
      this.bounce.intensity = 0.42 + 1.05 * day;
      this.archLight.intensity = 245 * this.night ** 2;
      this.poolLight.intensity = 75 * this.night;
      stars.position.set(x, 0, z);
      // Warm the distant haze a little, but leave the sky the time-of-day blue
      // that setTimeOfDay painted. Lerping the sky toward the sun turned it beige.
      this.fog.color.lerp(sunLight.color, 0.1 * day);
      this.sky(this.scene.background as THREE.Color, this.fog.color, sunLight.color, this.night);
      this.element.style.setProperty('--sunlight', String(day * 0.7));
      this.element.style.setProperty('--sun-x', (50 + (sun.x - x) * 0.35) + '%');
      this.lamps(this.night);
      this.entrance.illuminate(this.night);
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.buildings(x, z, this.night, this.exterior);
  }

  render(direction: Direction | null) {
    this.draw(direction, false);
  }

  private draw(direction: Direction | null, preparing: boolean) {
    const w = this.world, cam = w.cameras.main;
    const { x, y: z } = w.player;
    if (!w.scale.width || !w.scale.height) return;
    // Keep full-rate movement. When the student is still, 30 fps is enough
    // for the spray and ambient characters, even on a 120 Hz display.
    const now = w.time.now;
    if (!w.player.moving && now - this.lastDraw < 31 && !cam.fadeEffect.isRunning
      && this.width === w.scale.width && this.height === w.scale.height) return;
    if (!preparing) this.lastDraw = now;
    this.resize();
    // The classic camera is alpha-zero. Advance its existing follow smoothing
    // here so the camera can be switched back mid-walk without a jump.
    if (!preparing) cam.preRender();
    const distance = (this.width < this.height ? 58 : 44.5) * w.defaultZoom() / cam.zoom;
    const followX = THREE.MathUtils.clamp(cam.midPoint.x / S, x - 3, x + 3);
    const followZ = THREE.MathUtils.clamp((cam.midPoint.y + 20) / S, z - 3, z + 3);
    // Looking at a façade is opt-in. Movement always returns to the fixed
    // north-facing play camera before the next frame, with controls unchanged.
    const site = !w.player.moving && !session.busy && !direction?.urgent ? nearbyCampus(x, z) : undefined;
    const looking = !preparing && w.hud.campusView(site && campusName(site));
    if (looking !== this.exterior) {
      this.exterior = looking;
      this.entryZoom = cam.zoom;
      this.lightMinute = -1;
    }
    if (this.atWindow) {
      // The west wall faces the Square. Angle slightly north to include the Arch.
      const { minX, minY } = goddard.b;
      this.camera.position.set(minX - 1.5, goddard.h - 3, minY + 1.5);
      this.camera.lookAt(fountainBasin.x, 4, (fountainBasin.z + arch.b.maxY) / 2 + 2);
      this.fog.near = 145;
      this.fog.far = 296;
    } else if (looking && site) {
      const west = facesWest(site);
      const { minX, maxX, minY, maxY } = site.b;
      const cx = west ? minX : (minX + maxX) / 2;
      const cz = west ? (minY + maxY) / 2 : minY;
      const span = west ? maxY - minY : maxX - minX;
      const portrait = this.width < this.height;
      const framing = Math.max(site.h * 2.24, span * 1.5 * this.height / this.width);
      const range = framing * THREE.MathUtils.clamp(this.entryZoom / cam.zoom, 0.52, 1.3);
      // Show Goddard's West 4th return, keeping the longer portrait sightline
      // north of the buildings across Washington Square South.
      const angle = site.id === '248166266' ? Math.asin(Math.min(Math.sin(0.55), 26 / range)) : 0.24;
      const yaw = west ? -Math.PI / 2 + angle : Math.PI - 0.19;
      this.camera.rotation.set(portrait ? -0.31 : -0.21, yaw, 0, 'YXZ');
      this.camera.position.set(cx + range * Math.sin(yaw), range * 0.21, cz + range * Math.cos(yaw));
      this.fog.near = range + 60;
      this.fog.far = range + 170;
    } else {
      this.camera.rotation.set(-PITCH, 0, 0, 'YXZ');
      this.camera.position.set(followX, distance * Math.sin(PITCH), followZ + distance * Math.cos(PITCH));
      this.fog.near = distance + 50;
      this.fog.far = distance + 225;
    }
    this.lightPark(x, z);
    this.landmarks(w.time.now / 1000, x, z);
    if (this.atWindow) this.trees(fountainBasin.x, fountainBasin.z, 'window');
    else if (looking && site) this.trees(site.door[0], site.door[1], true);
    else this.trees(x, z, false, w.saveData.settings.reduceFlashing ? 0 : w.time.now / 1000);
    this.actors.update(this.lighting.sunLight, this.night);
    this.renderer.render(this.scene, this.camera);
    if (!preparing) this.overlay.draw(direction, looking || this.atWindow);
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
