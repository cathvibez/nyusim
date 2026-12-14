// Playable Three.js Washington Square Fountain -> Arch Scene with live switching
// between 2D Cozy Pixel, 2.5D HD-2D Diorama, and 3D Stylized Cozy Miniature + Day-to-Night cycle.
import * as THREE from 'three';
import { DayNightController } from './dayNight';
import { WING_BRICK, WING_HEIGHT } from '../world/northSide';
import { facadeTexture, Masonry } from '../world/three/masonry';
import { oneFifth, parkWing, townhouses, twoFifth, villageBlock } from '../world/three/fifthAvenue';
import { disposeScene } from '../world/three/disposeScene';
import {
  makeHexPaverTexture, makeGrassTexture, makeMarbleTexture, loadPixelTexture,
} from './textures';

export type VisualMode = '2d' | '2.5d' | '3d';

interface BenchData {
  x: number;
  z: number;
  rotY: number;
}

interface PigeonAgent {
  group2d: THREE.Object3D;
  group3d: THREE.Object3D;
  homeX: number;
  homeZ: number;
  phase: number;
}

interface FountainParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

// Tiny Web Audio Gershwin-flavored chime when playing the street piano
let audioCtx: AudioContext | null = null;
function playPianoChime() {
  try {
    audioCtx ??= new AudioContext();
    const notes = [311.13, 349.23, 392.0, 440.0, 466.16]; // Eb F G A Bb (Rhapsody run!)
    notes.forEach((f, i) => {
      const t = audioCtx!.currentTime + i * 0.085;
      const o = audioCtx!.createOscillator();
      const g = audioCtx!.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      o.connect(g).connect(audioCtx!.destination);
      o.start(t);
      o.stop(t + 0.45);
    });
  } catch { /* ignore */ }
}

export class FountainPlayground {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly dayNight: DayNightController;

  private perspCam: THREE.PerspectiveCamera;
  private orthoCam: THREE.OrthographicCamera;
  private mode: VisualMode = '2.5d';
  private orbitYaw = 0;
  private orbitZoom = 1;
  private dragging = false;
  private lastPtrX = 0;

  // Mode-switched scene layers
  private layerOnly2d = new THREE.Group();
  private layerOnly3dModels = new THREE.Group();
  private layer3dWorld = new THREE.Group(); // Arch, trees, benches, brownstones in 2.5D & 3D
  private layerPixelStandees = new THREE.Group(); // Pixel sprites used in 2D & 2.5D HD-2D

  // Player state
  private px = 0;
  private pz = 8.4;
  private facingAngle = 0; // radians (0 = south/+Z toward camera)
  private walkAnimT = 0;
  private moving = false;
  private walkTarget: THREE.Vector3 | null = null;
  private sittingBench: BenchData | null = null;
  private preSitPos = new THREE.Vector2();

  private playerRoot = new THREE.Group();
  private player2dMesh!: THREE.Mesh;
  private player2dTex!: THREE.Texture;
  private player3dGroup!: THREE.Group;
  private p3dLimbs!: { lLeg: THREE.Object3D; rLeg: THREE.Object3D; lArm: THREE.Object3D; rArm: THREE.Object3D; body: THREE.Object3D };

  // Dynamic world bits
  private benches: BenchData[] = [];
  private pigeons: PigeonAgent[] = [];
  private droplets: FountainParticle[] = [];
  private trees3d: THREE.Object3D[] = [];
  private waterMesh!: THREE.Mesh;

  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clock = new THREE.Timer();
  private raf = 0;
  private promptCb?: (text: string | null) => void;
  private toastCb?: (text: string) => void;
  private lastPrompt: string | null = null;

  constructor(private host: HTMLElement, opts: { onPrompt?: (t: string | null) => void; onToast?: (t: string) => void } = {}) {
    this.promptCb = opts.onPrompt;
    this.toastCb = opts.onToast;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd9d8cf, 0.0085);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(host.clientWidth, host.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    host.append(this.renderer.domElement);

    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    this.perspCam = new THREE.PerspectiveCamera(36, aspect, 0.5, 160);
    const frustum = 14.5;
    this.orthoCam = new THREE.OrthographicCamera(-frustum * aspect, frustum * aspect, frustum, -frustum, 0.5, 140);

    this.dayNight = new DayNightController(this.scene);
    this.scene.add(this.layerOnly2d, this.layer3dWorld, this.layerPixelStandees, this.layerOnly3dModels, this.playerRoot);

    this.buildGroundAndRoad();
    this.buildFountain();
    this.buildArch();
    this.buildWashingtonSquareNorth();
    this.buildBenches();
    this.buildLampposts();
    this.buildTrees();
    this.buildHalalCartAndSami();
    this.buildStreetPiano();
    this.buildPigeons();
    this.buildPlayer();

    this.setMode('2.5d');
    this.dayNight.setTimeOfDay(16.2); // warm afternoon golden light to start!

    this.setupInput();
    window.addEventListener('resize', this.onResize);
    this.loop();
  }

  // ---------------------------------------------------------------- Public API
  setMode(mode: VisualMode) {
    this.mode = mode;
    this.layerOnly2d.visible = mode === '2d';
    this.layer3dWorld.visible = mode !== '2d';
    this.layerPixelStandees.visible = mode !== '3d';
    this.layerOnly3dModels.visible = mode === '3d';

    this.player2dMesh.visible = mode !== '3d';
    this.player3dGroup.visible = mode === '3d';

    // 2D uses strict flat front-on camera (reset orbit), 2.5D uses telephoto HD-2D FOV, 3D allows orbit!
    if (mode === '2d') {
      this.orbitYaw = 0;
      this.orbitZoom = 1;
    } else if (mode === '2.5d') {
      this.orbitYaw = 0;
      this.perspCam.fov = 37;
      this.perspCam.updateProjectionMatrix();
    } else {
      this.perspCam.fov = 42;
      this.perspCam.updateProjectionMatrix();
    }

    this.dayNight.setMode(mode);
    this.host.classList.toggle('hd2d-tilt', mode === '2.5d');
    this.host.classList.toggle('pixel-crisp', mode === '2d');
  }

  setTimeOfDay(hour: number) {
    this.dayNight.setTimeOfDay(hour);
  }

  interact() {
    if (this.sittingBench) {
      this.standUp();
      return;
    }
    // 1. Check nearby bench
    for (const b of this.benches) {
      if (Math.hypot(b.x - this.px, b.z - this.pz) < 2.4) {
        this.sitOnBench(b);
        return;
      }
    }
    // 2. Check street piano
    if (Math.hypot(-9.6 - this.px, 2.8 - this.pz) < 3.0) {
      playPianoChime();
      this.toastCb?.('🎹 Playing Rhapsody in Blue by the fountain!');
      return;
    }
    // 3. Check Sami's Halal Cart
    if (Math.hypot(9.8 - this.px, 3.2 - this.pz) < 3.4) {
      this.toastCb?.('🥙 Sami: “Chicken over rice, extra white sauce — on the house, my friend!”');
      return;
    }
  }

  // ---------------------------------------------------------------- World Construction
  private buildGroundAndRoad() {
    const paverTex = makeHexPaverTexture(12);
    const grassTex = makeGrassTexture(10);

    // Base lush park lawn
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 70),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }),
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, -0.04, -5);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Circular Fountain Plaza (hexagonal NYC stone pavers!)
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(13.2, 48),
      new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.9 }),
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.0, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Outer stone curb ring framing the fountain plaza
    const curb = new THREE.Mesh(
      new THREE.RingGeometry(13.0, 13.6, 48),
      new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.85 }),
    );
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 0.01;
    curb.receiveShadow = true;
    this.scene.add(curb);

    // Wide paved promenade leading north straight through the Washington Square Arch + East/West walkways
    const walkMat = new THREE.MeshStandardMaterial({ map: makeHexPaverTexture(6), roughness: 0.9 });
    const northProm = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 20), walkMat);
    northProm.rotation.x = -Math.PI / 2;
    northProm.position.set(0, 0.005, -13);
    northProm.receiveShadow = true;
    this.scene.add(northProm);

    const ewWalk = new THREE.Mesh(new THREE.PlaneGeometry(54, 4.8), walkMat);
    ewWalk.rotation.x = -Math.PI / 2;
    ewWalk.position.set(0, 0.004, 0);
    ewWalk.receiveShadow = true;
    this.scene.add(ewWalk);

    // Washington Square North street (asphalt + crosswalk) behind the Arch
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x4b4f5c, roughness: 0.95 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, -20.2);
    road.receiveShadow = true;
    this.scene.add(road);

    // Crosswalk white stripes aligned with the Arch opening
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.9 });
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 4.4), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(i * 1.45, 0.02, -20.2);
      this.scene.add(stripe);
    }

    // North sidewalk in front of the Greenwich Village townhouses
    const northSidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xd8d0c1, roughness: 0.9 }),
    );
    northSidewalk.rotation.x = -Math.PI / 2;
    northSidewalk.position.set(0, 0.015, -24.8);
    northSidewalk.receiveShadow = true;
    this.scene.add(northSidewalk);
  }

  private buildFountain() {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.78 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0xc5bba8, roughness: 0.85 });

    // Outer stepped stone rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.52, 12, 48), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.42;
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.scene.add(rim);

    // Lower stone step base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(5.75, 5.95, 0.36, 48), darkStone);
    base.position.y = 0.18;
    base.receiveShadow = true;
    this.scene.add(base);

    // Shimmering turquoise water surface
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x52c3e6,
      roughness: 0.16,
      metalness: 0.18,
      emissive: 0x0c3448,
      emissiveIntensity: 0.25,
    });
    this.waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.05, 5.05, 0.1, 48), waterMat);
    this.waterMesh.position.y = 0.38;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Central fountain nozzle pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.88, 0.75, 20), stoneMat);
    ped.position.y = 0.62;
    ped.castShadow = true;
    this.scene.add(ped);

    // Live animated water spray droplets!
    const dropGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const dropMat = new THREE.MeshStandardMaterial({ color: 0xe8f9ff, roughness: 0.2, emissive: 0x89d6f0, emissiveIntensity: 0.35 });
    for (let i = 0; i < 72; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      this.scene.add(m);
      const p: FountainParticle = { mesh: m, vx: 0, vy: 0, vz: 0, life: Math.random(), maxLife: 0.75 + Math.random() * 0.45 };
      this.resetDroplet(p);
      this.droplets.push(p);
    }
  }

  private resetDroplet(p: FountainParticle) {
    const a = Math.random() * Math.PI * 2;
    const spread = 0.35 + Math.random() * 1.1;
    p.vx = Math.cos(a) * spread;
    p.vz = Math.sin(a) * spread;
    p.vy = 4.6 + Math.random() * 2.4;
    p.life = 0;
    p.maxLife = 0.85 + Math.random() * 0.4;
    p.mesh.position.set(Math.cos(a) * 0.12, 1.0, Math.sin(a) * 0.12);
  }

  private buildArch() {
    const az = -14.8;
    const marbleMat = new THREE.MeshStandardMaterial({ map: makeMarbleTexture(), roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.68 });

    // ---- 3D Monumental Washington Square Arch (shown in 2.5D HD-2D & 3D!)
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0, az);

    // Two solid marble piers (wide 5.2m central archway so you can literally walk through it!)
    for (const side of [-1, 1]) {
      const px = side * 3.9;
      // Pier base plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.2, 3.6), trimMat);
      plinth.position.set(px, 0.6, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      archGroup.add(plinth);

      // Main pier column
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.9, 8.2, 3.1), marbleMat);
      pier.position.set(px, 4.9, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      archGroup.add(pier);

      // Front carved Washington statue pedestal on the south face of each pier
      const statBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.9), trimMat);
      statBase.position.set(px, 1.9, 1.75);
      statBase.castShadow = true;
      archGroup.add(statBase);

      const statue = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 2.2, 10), trimMat);
      statue.position.set(px, 3.7, 1.75);
      statue.castShadow = true;
      archGroup.add(statue);
    }

    // Curved arch voussoir blocks forming the iconic vault
    const archR = 2.55;
    const archCenterY = 6.2;
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI;
      const vx = Math.cos(a) * (archR + 0.45);
      const vy = archCenterY + Math.sin(a) * (archR + 0.45);
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 3.15), trimMat);
      block.position.set(vx, vy, 0);
      block.rotation.z = a - Math.PI / 2;
      block.castShadow = true;
      archGroup.add(block);
    }

    // Spandrel fill & upper frieze/attic entablature (makes the Arch authentically tall & grand!)
    const entab = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.6, 3.3), marbleMat);
    entab.position.set(0, 10.1, 0);
    entab.castShadow = true;
    entab.receiveShadow = true;
    archGroup.add(entab);

    // Projecting cornice molding
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.65, 3.85), trimMat);
    cornice.position.set(0, 11.5, 0);
    cornice.castShadow = true;
    archGroup.add(cornice);

    // Attic crest block
    const attic = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.5, 3.0), marbleMat);
    attic.position.set(0, 12.5, 0);
    attic.castShadow = true;
    archGroup.add(attic);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.35, 3.3), trimMat);
    topCap.position.set(0, 13.35, 0);
    archGroup.add(topCap);

    // Warm architectural golden uplights inside the Arch vault (glow automatically at night!)
    for (const side of [-1, 1]) {
      const al = new THREE.PointLight(0xffcb77, 0, 16, 1.6);
      al.position.set(side * 2.1, 2.5, az + 0.8);
      this.scene.add(al);
      this.dayNight.registerArchLight(al);
    }

    this.layer3dWorld.add(archGroup);

    // ---- 2D Hero-Scale Pixel Arch (shown in 2D Pixel mode, properly scaled ~12m tall!)
    const piersTex = loadPixelTexture('sprites/landmark_arch_lower_piers.png');
    const canopyTex = loadPixelTexture('sprites/landmark_arch_upper_canopy.png');
    const arch2d = new THREE.Group();
    arch2d.position.set(0, 0, az);
    const p2d = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 5.2),
      new THREE.MeshStandardMaterial({ map: piersTex, transparent: true, alphaTest: 0.4, roughness: 0.9 }),
    );
    p2d.position.set(0, 2.6, 0);
    const c2d = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 6.5),
      new THREE.MeshStandardMaterial({ map: canopyTex, transparent: true, alphaTest: 0.4, roughness: 0.9 }),
    );
    c2d.position.set(0, 5.2 + 3.25 - 0.08, 0.25);
    arch2d.add(p2d, c2d);
    this.layerOnly2d.add(arch2d);
  }

  private buildWashingtonSquareNorth() {
    // Same architecture as the park, at miniature scale. This scene owns
    // its own meshes, lighting and street layout and never imports the save.
    const block = new Masonry();
    block.volume([[13, -20], [79, -20], [79, 0], [13, 0]], 0, 14.7, 0xa14c38, 0x72625d,
      wall => { if (wall.dx < 0) townhouses(wall, 14.7, 7); });
    block.volume([[-78, -60], [-13, -60], [-13, 0], [-78, 0]], 0, WING_HEIGHT, WING_BRICK, 0x856e5c,
      wall => { if (wall.dx < 0) parkWing(wall, WING_HEIGHT); });
    twoFifth(block, [[-58, -57], [-19, -57], [-19, -19], [-58, -19]], WING_HEIGHT, 32);
    oneFifth(block, 28, -64);
    for (const [x, h] of [[-84, 20], [-62, 23], [-40, 26], [12, 21], [45, 19], [67, 23]]) {
      villageBlock(block, x, x > 40 ? -41 : -87, 22, h);
    }
    block.face(0xd8d0c1, [-78, 0, 0], [79, 0, 0], [79, 0, -115], [-78, 0, -115]);
    block.face(0x525562, [-6, 0.07, 7], [6, 0.07, 7], [6, 0.07, -136], [-6, 0.07, -136]);
    for (let z = 4; z > -135; z -= 6) {
      block.face(0xffce7a, [-0.16, 0.1, z], [0.16, 0.1, z], [0.16, 0.1, z - 3], [-0.16, 0.1, z - 3]);
    }
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true, map: facadeTexture(false), emissiveMap: facadeTexture(true),
      emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.88,
    });
    this.dayNight.registerWindowMaterial(material);
    const north = new THREE.Mesh(block.geometry(), material);
    north.scale.setScalar(0.48);
    north.position.z = -26.6;
    north.castShadow = north.receiveShadow = true;
    this.scene.add(north);
  }

  private buildBenches() {
    // 6 classic NYC green wooden benches arranged around the fountain plaza!
    const angles = [-2.55, -2.05, -1.05, -0.55, 0.72, 2.42];
    const r = 10.6;
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b7552, roughness: 0.8 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e2a3a, roughness: 0.5, metalness: 0.4 });

    for (const a of angles) {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const rotY = Math.atan2(-x, -z); // face cleanly inward toward the fountain!
      this.benches.push({ x, z, rotY });

      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;

      // Seat slats
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.72), woodMat);
      seat.position.set(0, 0.58, 0.05);
      seat.castShadow = true;
      seat.receiveShadow = true;
      g.add(seat);

      // Angled backrest slats
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.62, 0.1), woodMat);
      back.position.set(0, 0.96, -0.32);
      back.rotation.x = -0.18;
      back.castShadow = true;
      g.add(back);

      // Wrought-iron legs & armrests
      for (const sx of [-1.12, 1.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.72), ironMat);
        leg.position.set(sx, 0.3, 0);
        leg.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.76), ironMat);
        arm.position.set(sx, 0.82, -0.02);
        g.add(leg, arm);
      }
      this.scene.add(g);
    }
  }

  private buildLampposts() {
    const spots: [number, number][] = [
      [-6.8, -11.4], [6.8, -11.4],
      [-11.8, -5.2], [11.8, -5.2],
      [-11.2, 7.6], [11.2, 7.6],
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.45, metalness: 0.6 });

    for (const [lx, lz] of spots) {
      const g = new THREE.Group();
      g.position.set(lx, 0, lz);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.8, 8), poleMat);
      base.position.y = 0.4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8), poleMat);
      pole.position.y = 2.4;
      pole.castShadow = true;

      const globeMat = new THREE.MeshStandardMaterial({
        color: 0xfff5d6,
        emissive: new THREE.Color(0xffc966),
        emissiveIntensity: 0.2,
        roughness: 0.3,
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), globeMat);
      globe.position.y = 4.45;

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 8), poleMat);
      cap.position.y = 4.78;

      const light = new THREE.PointLight(0xffbe5c, 0, 14, 1.8);
      light.position.set(lx, 4.3, lz);
      this.scene.add(light);
      this.dayNight.registerLamp(light, globeMat);

      g.add(base, pole, globe, cap);
      this.scene.add(g);
    }
  }

  private buildTrees() {
    const spots: { x: number; z: number; autumn?: boolean; scale: number }[] = [
      { x: -16.5, z: -11.5, scale: 1.15 },
      { x: -13.2, z: -15.2, autumn: true, scale: 0.95 },
      { x: 16.5, z: -11.2, scale: 1.1 },
      { x: 13.5, z: -15.4, autumn: true, scale: 1.0 },
      { x: -17.0, z: -2.0, autumn: true, scale: 1.05 },
      { x: 17.4, z: -1.8, scale: 1.1 },
      { x: -16.8, z: 9.2, scale: 1.12 },
      { x: 16.8, z: 9.8, autumn: true, scale: 1.02 },
    ];

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.95 });
    const texGreen = loadPixelTexture('sprites/tree_london_plane.png');
    const texAutumn = loadPixelTexture('sprites/tree_autumn_maple.png');

    for (const s of spots) {
      // 3D stylized lush cluster tree (used in 2.5D HD-2D and 3D!)
      const t3 = new THREE.Group();
      t3.position.set(s.x, 0, s.z);
      t3.scale.setScalar(s.scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 3.0, 8), trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      t3.add(trunk);

      const leafColors = s.autumn ? [0xe08e36, 0xc86428, 0xedb047] : [0x589643, 0x6cb050, 0x498037];
      const blobs: [number, number, number, number][] = [
        [0, 4.1, 0, 1.95],
        [-1.1, 3.4, 0.5, 1.4],
        [1.1, 3.5, -0.4, 1.45],
        [0.2, 3.6, 1.1, 1.35],
        [-0.3, 4.9, -0.2, 1.3],
      ];
      blobs.forEach(([bx, by, bz, br], idx) => {
        const mat = new THREE.MeshStandardMaterial({ color: leafColors[idx % leafColors.length], roughness: 0.88 });
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), mat);
        m.position.set(bx, by, bz);
        m.castShadow = true;
        m.receiveShadow = true;
        t3.add(m);
      });
      this.layer3dWorld.add(t3);
      this.trees3d.push(t3);

      // 2D flat pixel tree sprite (used in 2D Cozy Pixel mode!)
      const pTree = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6 * s.scale, 6.8 * s.scale),
        new THREE.MeshStandardMaterial({ map: s.autumn ? texAutumn : texGreen, transparent: true, alphaTest: 0.4, roughness: 0.95 }),
      );
      pTree.position.set(s.x, 3.4 * s.scale, s.z);
      this.layerOnly2d.add(pTree);
    }
  }

  private buildHalalCartAndSami() {
    const cx = 9.8;
    const cz = 3.2;

    // Warm overhead halal cart light (glows at night across all modes!)
    const cartLight = new THREE.PointLight(0xffe099, 0, 10, 1.7);
    cartLight.position.set(cx, 2.7, cz);
    this.scene.add(cartLight);
    this.dayNight.registerCartLight(cartLight);

    // ---- 2D & 2.5D Pixel Standees (reuses existing prop_halal_cart & npc_sami!)
    const cartTex = loadPixelTexture('sprites/prop_halal_cart.png');
    const samiTex = loadPixelTexture('sprites/npc_sami.png');
    const cart2d = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.8),
      new THREE.MeshStandardMaterial({ map: cartTex, transparent: true, alphaTest: 0.4, roughness: 0.85 }),
    );
    cart2d.position.set(cx, 1.9, cz);
    cart2d.castShadow = true;
    const sami2d = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.1),
      new THREE.MeshStandardMaterial({ map: samiTex, transparent: true, alphaTest: 0.4, roughness: 0.85 }),
    );
    sami2d.position.set(cx + 1.5, 1.05, cz - 0.5);
    sami2d.castShadow = true;
    this.layerPixelStandees.add(cart2d, sami2d);

    // ---- 3D Stylized Cozy Halal Cart (shown in 3D mode!)
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const steel = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.35, metalness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2e2a3a, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.25, 1.5), steel);
    body.position.y = 0.88;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Red HALAL banner strip
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.06), new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.6 }));
    banner.position.set(0, 0.85, 0.76);
    g.add(banner);

    // Wheels
    for (const wx of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), dark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.32, 0.62);
      g.add(wheel);
    }

    // White & red squeeze bottles on counter!
    const wBot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.36, 8), new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.5 }));
    wBot.position.set(-0.7, 1.68, 0.25);
    const hBot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.36, 8), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }));
    hBot.position.set(-0.42, 1.68, 0.25);
    g.add(wBot, hBot);

    // Umbrella pole + alternating red & yellow striped canopy!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), dark);
    pole.position.set(0, 2.45, 0);
    g.add(pole);

    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd62828 : 0xfcbf49, roughness: 0.65, side: THREE.DoubleSide });
      const wedge = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.85, 8, 1, true, a0, (Math.PI * 2) / segs), mat);
      wedge.position.y = 3.45;
      wedge.castShadow = true;
      g.add(wedge);
    }

    this.layerOnly3dModels.add(g);
  }

  private buildStreetPiano() {
    const px = -9.6;
    const pz = 2.8;

    // 2D & 2.5D pixel sprite
    const pianoTex = loadPixelTexture('sprites/prop_piano.png');
    const p2d = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 2.4),
      new THREE.MeshStandardMaterial({ map: pianoTex, transparent: true, alphaTest: 0.4, roughness: 0.85 }),
    );
    p2d.position.set(px, 1.2, pz);
    p2d.castShadow = true;
    this.layerPixelStandees.add(p2d);

    // 3D miniature baby grand piano
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    g.rotation.y = 0.4;
    const ebony = new THREE.MeshStandardMaterial({ color: 0x22202b, roughness: 0.25, metalness: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 1.5), ebony);
    body.position.y = 1.05;
    body.castShadow = true;
    const keys = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.38), new THREE.MeshStandardMaterial({ color: 0xfbf7ef, roughness: 0.4 }));
    keys.position.set(0, 0.92, 0.78);
    // Open tilted piano lid!
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 1.35), ebony);
    lid.position.set(0, 1.65, -0.2);
    lid.rotation.x = 0.45;
    lid.castShadow = true;
    for (const [lx, lz] of [[-0.85, 0.55], [0.85, 0.55], [0, -0.58]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.8, 8), ebony);
      leg.position.set(lx, 0.4, lz);
      g.add(leg);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.48), ebony);
    bench.position.set(0, 0.28, 1.35);
    g.add(body, keys, lid, bench);
    this.layerOnly3dModels.add(g);
  }

  private buildPigeons() {
    const tex = loadPixelTexture('sprites/critter_pigeon.png');
    const spots: [number, number][] = [[-2.4, 7.6], [3.1, 6.8], [1.4, -7.2]];
    const gray = new THREE.MeshStandardMaterial({ color: 0x8d97a6, roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x454d5e, roughness: 0.8 });

    spots.forEach(([x, z], idx) => {
      const p2d = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.85),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.4 }),
      );
      p2d.position.set(x, 0.42, z);
      this.layerPixelStandees.add(p2d);

      const p3d = new THREE.Group();
      p3d.position.set(x, 0, z);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), gray);
      body.scale.set(1, 0.85, 1.35);
      body.position.y = 0.28;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), dark);
      head.position.set(0, 0.46, 0.22);
      p3d.add(body, head);
      this.layerOnly3dModels.add(p3d);

      this.pigeons.push({ group2d: p2d, group3d: p3d, homeX: x, homeZ: z, phase: idx * 2.1 });
    });
  }

  private buildPlayer() {
    // ---- 2D & 2.5D Pixel Student (actual student_walk.png 4x4 spritesheet!)
    this.player2dTex = loadPixelTexture('sprites/student_walk.png');
    this.player2dTex.repeat.set(0.25, 0.25);
    this.player2dTex.offset.set(0, 0.75); // row 0 = south facing!
    this.player2dMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshStandardMaterial({ map: this.player2dTex, transparent: true, alphaTest: 0.35, roughness: 0.85 }),
    );
    this.player2dMesh.position.y = 1.02;
    this.player2dMesh.castShadow = true;
    this.playerRoot.add(this.player2dMesh);

    // ---- 3D Stylized Chibi NYU Student (violet hoodie #57068C + cream tote bag!)
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xf4c892, roughness: 0.75 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x2c222e, roughness: 0.85 });
    const hoodie = new THREE.MeshStandardMaterial({ color: 0x57068c, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2b3142, roughness: 0.85 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.7 });
    const tote = new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.9 });

    const body = new THREE.Group();
    // Rounded chibi torso (violet hoodie)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.42, 6, 12), hoodie);
    torso.position.y = 0.88;
    torso.castShadow = true;
    body.add(torso);

    // Cute cream tote bag slung on left hip
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.34), tote);
    bag.position.set(0.42, 0.72, 0);
    bag.castShadow = true;
    body.add(bag);

    // Big adorable chibi head + hair cap + eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), skin);
    head.position.y = 1.58;
    head.castShadow = true;
    body.add(head);

    const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hair);
    hairMesh.position.set(0, 1.64, -0.04);
    body.add(hairMesh);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1824 });
    for (const ex of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
      eye.position.set(ex, 1.56, 0.4);
      body.add(eye);
    }

    // Articulated legs & arms for walk + sit animation!
    const makeLimb = (w: number, h: number, mat: THREE.Material, x: number, y: number, foot?: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(w, h, 4, 8), mat);
      m.position.y = -h / 2 - w * 0.5;
      m.castShadow = true;
      pivot.add(m);
      if (foot) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.3), shoe);
        s.position.set(0, -h - w, 0.06);
        pivot.add(s);
      }
      return pivot;
    };

    const lLeg = makeLimb(0.13, 0.32, pants, -0.17, 0.52, true);
    const rLeg = makeLimb(0.13, 0.32, pants, 0.17, 0.52, true);
    const lArm = makeLimb(0.11, 0.34, hoodie, -0.46, 1.08);
    const rArm = makeLimb(0.11, 0.34, hoodie, 0.46, 1.08);

    g.add(body, lLeg, rLeg, lArm, rArm);
    this.player3dGroup = g;
    this.p3dLimbs = { lLeg, rLeg, lArm, rArm, body };
    this.playerRoot.add(g);
    this.playerRoot.position.set(this.px, 0, this.pz);
  }

  // ---------------------------------------------------------------- Sitting & Collisions
  private sitOnBench(b: BenchData) {
    this.walkTarget = null;
    this.preSitPos.set(this.px, this.pz);
    this.sittingBench = b;
    this.px = b.x;
    this.pz = b.z;
    this.facingAngle = b.rotY;
    this.moving = false;
    this.toastCb?.('🪑 Taking a breather by the fountain…');
  }

  private standUp() {
    if (!this.sittingBench) return;
    const b = this.sittingBench;
    this.sittingBench = null;
    // Step cleanly off the front of the bench
    this.px = b.x + Math.sin(b.rotY) * 1.15;
    this.pz = b.z + Math.cos(b.rotY) * 1.15;
  }

  private collides(x: number, z: number): boolean {
    if (Math.abs(x) > 22 || z > 15.5 || z < -23.5) return true;
    // Circular fountain basin
    if (Math.hypot(x, z) < 6.05) return true;
    // Washington Square Arch piers (central archway x in [-2.3, 2.3] is WALKABLE!)
    if (z > -16.8 && z < -12.8 && Math.abs(x) > 2.25 && Math.abs(x) < 5.75) return true;
    // Halal cart & street piano
    if (Math.hypot(x - 9.8, z - 3.2) < 1.85) return true;
    if (Math.hypot(x + 9.6, z - 2.8) < 1.65) return true;
    return false;
  }

  // ---------------------------------------------------------------- Input
  private setupInput() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (e.button === 2 || (this.mode === '3d' && e.shiftKey)) {
        this.dragging = true;
        this.lastPtrX = e.clientX;
        return;
      }
      this.dragging = false;
      this.lastPtrX = e.clientX;
      const startX = e.clientX;
      const startY = e.clientY;
      const onMove = (me: PointerEvent) => {
        if (this.mode === '3d' && Math.hypot(me.clientX - startX, me.clientY - startY) > 8) {
          this.dragging = true;
          this.orbitYaw -= (me.clientX - this.lastPtrX) * 0.008;
          this.lastPtrX = me.clientX;
        }
      };
      const onUp = (ue: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!this.dragging) this.clickWalk(ue);
        this.dragging = false;
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.orbitZoom = THREE.MathUtils.clamp(this.orbitZoom * Math.exp(e.deltaY * 0.001), 0.72, 1.45);
    }, { passive: false });
  }

  private clickWalk(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const cam = this.mode === '2d' ? this.orthoCam : this.perspCam;
    this.raycaster.setFromCamera(ndc, cam);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      if (this.sittingBench) this.standUp();
      this.walkTarget = hit;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if ((k === 'e' || k === ' ') && !e.repeat) {
      e.preventDefault();
      this.interact();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.key.toLowerCase()); };

  private onResize = () => {
    const w = this.host.clientWidth;
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h);
    const aspect = w / h;
    this.perspCam.aspect = aspect;
    this.perspCam.updateProjectionMatrix();
    const f = 13.5 * this.orbitZoom;
    this.orthoCam.left = -f * aspect;
    this.orthoCam.right = f * aspect;
    this.orthoCam.top = f;
    this.orthoCam.bottom = -f;
    this.orthoCam.updateProjectionMatrix();
  };

  // ---------------------------------------------------------------- Main Animation Loop
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsed();

    this.updatePlayer(dt);
    this.updateAmbient(dt, elapsed);
    this.updateCamera();
    this.updatePrompt();

    const cam = this.mode === '2d' ? this.orthoCam : this.perspCam;
    this.renderer.render(this.scene, cam);
  };

  private updatePlayer(dt: number) {
    let dx = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
    let dz = (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) - (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0);

    // Rotate WASD relative to 3D orbit angle so forward is always "into screen"
    if (this.mode === '3d' && (dx || dz)) {
      const c = Math.cos(this.orbitYaw);
      const s = Math.sin(this.orbitYaw);
      const rx = dx * c + dz * s;
      const rz = -dx * s + dz * c;
      dx = rx;
      dz = rz;
    }

    if (Math.hypot(dx, dz) > 0.05) {
      this.walkTarget = null;
      if (this.sittingBench) this.standUp();
    } else if (this.walkTarget) {
      const tx = this.walkTarget.x - this.px;
      const tz = this.walkTarget.z - this.pz;
      if (Math.hypot(tx, tz) < 0.35) this.walkTarget = null;
      else { dx = tx; dz = tz; }
    }

    const mag = Math.hypot(dx, dz);
    if (!this.sittingBench && mag > 0.05) {
      dx /= mag;
      dz /= mag;
      const speed = this.keys.has('shift') ? 8.8 : 5.4;
      const nx = this.px + dx * speed * dt;
      const nz = this.pz + dz * speed * dt;
      if (!this.collides(nx, nz)) { this.px = nx; this.pz = nz; }
      else if (!this.collides(nx, this.pz)) this.px = nx;
      else if (!this.collides(this.px, nz)) this.pz = nz;
      this.facingAngle = Math.atan2(dx, dz);
      this.moving = true;
      this.walkAnimT += dt;
    } else {
      this.moving = false;
      this.walkAnimT = 0;
    }

    const sitY = this.sittingBench ? 0.36 : 0;
    this.playerRoot.position.set(this.px, sitY, this.pz);

    // Update 2D / 2.5D pixel spritesheet row + frame
    const col = this.moving ? Math.floor(this.walkAnimT / 0.13) % 4 : 0;
    const deg = ((this.facingAngle * 180) / Math.PI + 360) % 360;
    // student_walk.png rows (top->bottom): 0=south, 1=west, 2=east, 3=north -> Three.js UV y is bottom-up!
    const row = deg > 45 && deg <= 135 ? 2 : deg > 135 && deg <= 225 ? 3 : deg > 225 && deg <= 315 ? 1 : 0;
    this.player2dTex.offset.set(col * 0.25, (3 - row) * 0.25);

    // Update 3D chibi student rotation & animated walk / sit pose!
    this.player3dGroup.rotation.y = this.facingAngle;
    const swing = this.moving ? Math.sin(this.walkAnimT * 11) * 0.65 : 0;
    if (this.sittingBench) {
      this.p3dLimbs.lLeg.rotation.x = -1.35;
      this.p3dLimbs.rLeg.rotation.x = -1.35;
      this.p3dLimbs.lArm.rotation.x = -0.35;
      this.p3dLimbs.rArm.rotation.x = -0.35;
      this.p3dLimbs.body.position.y = -0.18;
    } else {
      this.p3dLimbs.lLeg.rotation.x = swing;
      this.p3dLimbs.rLeg.rotation.x = -swing;
      this.p3dLimbs.lArm.rotation.x = -swing * 0.7;
      this.p3dLimbs.rArm.rotation.x = swing * 0.7;
      this.p3dLimbs.body.position.y = this.moving ? Math.abs(Math.sin(this.walkAnimT * 11)) * 0.08 : 0;
    }
  }

  private updateAmbient(dt: number, elapsed: number) {
    // Animate fountain spray droplets
    for (const p of this.droplets) {
      p.life += dt;
      p.vy -= 9.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.4 || p.life >= p.maxLife) this.resetDroplet(p);
    }

    // Gentle water shimmer
    this.waterMesh.position.y = 0.38 + Math.sin(elapsed * 2.4) * 0.015;

    // Gentle breeze sway on 3D trees
    this.trees3d.forEach((t, i) => {
      t.rotation.z = Math.sin(elapsed * 1.1 + i) * 0.025;
    });

    // Cute hopping pigeons
    for (const pg of this.pigeons) {
      const px = pg.homeX + Math.sin(elapsed * 0.8 + pg.phase) * 0.9;
      const pz = pg.homeZ + Math.cos(elapsed * 0.6 + pg.phase) * 0.5;
      const hop = Math.abs(Math.sin(elapsed * 5.2 + pg.phase)) * 0.14;
      pg.group2d.position.set(px, 0.42 + hop, pz);
      pg.group3d.position.set(px, hop, pz);
      pg.group3d.rotation.y = Math.atan2(Math.cos(elapsed * 0.8 + pg.phase), -Math.sin(elapsed * 0.6 + pg.phase));
    }
  }

  private updateCamera() {
    const focusX = this.px * 0.55;
    const focusZ = Math.min(2.5, this.pz * 0.55 - 3.0);

    if (this.mode === '2d') {
      const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight);
      const f = 13.5 * this.orbitZoom;
      this.orthoCam.left = -f * aspect;
      this.orthoCam.right = f * aspect;
      this.orthoCam.top = f;
      this.orthoCam.bottom = -f;
      this.orthoCam.updateProjectionMatrix();
      this.orthoCam.position.set(focusX, 26, focusZ + 22);
      this.orthoCam.lookAt(focusX, 1.5, focusZ - 2);
      return;
    }

    // Keep the crown of One Fifth in the composition above the Arch.
    const dist = (this.mode === '2.5d' ? 34.5 : 25) * this.orbitZoom;
    const height = (this.mode === '2.5d' ? 15.2 : 15.0) * this.orbitZoom;
    const cx = focusX + Math.sin(this.orbitYaw) * dist;
    const cz = focusZ + Math.cos(this.orbitYaw) * dist;
    this.perspCam.position.lerp(new THREE.Vector3(cx, height, cz), 0.12);
    this.perspCam.lookAt(focusX, this.mode === '2.5d' ? 4.85 : 2.2, focusZ - 3.2);
  }

  private updatePrompt() {
    let p: string | null = null;
    if (this.sittingBench) p = '[E] Stand up';
    else if (this.benches.some((b) => Math.hypot(b.x - this.px, b.z - this.pz) < 2.4)) p = '[E] Sit on bench';
    else if (Math.hypot(-9.6 - this.px, 2.8 - this.pz) < 3.0) p = '[E] Play street piano';
    else if (Math.hypot(9.8 - this.px, 3.2 - this.pz) < 3.4) p = '[E] Talk to Sami';
    if (p !== this.lastPrompt) {
      this.lastPrompt = p;
      this.promptCb?.(p);
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.clock.dispose();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    disposeScene(this.scene);
    this.renderer.dispose();
  }
}
