import * as THREE from 'three';
import type Phaser from 'phaser';
import type { Character } from '../character';
import type { WorldScene } from '../../scenes/WorldScene';
import { S } from '../../config';

type Image = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

/** Scale2x corner rule for magnified pixel art. Pick an existing palette
 * color where two matching neighbors meet diagonally. Work on the current
 * frame in the shader so outfits and walk cycles need no duplicate sheets. */
const characterMap = /* glsl */ `
  #ifdef USE_MAP
    vec4 pixel = texture2D(map, vMapUv);
    vec2 size = vec2(textureSize(map, 0));
    vec2 p = vMapUv * size;
    vec2 footprint = fwidth(p);
    if (max(footprint.x, footprint.y) < 0.67) {
      vec2 stepUV = (step(vec2(0.5), fract(p)) * 2.0 - 1.0) / size;
      vec2 dx = vec2(stepUV.x, 0.0), dy = vec2(0.0, stepUV.y);
      vec4 a = textureLod(map, vMapUv + dx, 0.0);
      vec4 b = textureLod(map, vMapUv + dy, 0.0);
      if (a == b && a != textureLod(map, vMapUv - dx, 0.0) && b != textureLod(map, vMapUv - dy, 0.0)) {
        pixel = a;
      }
    }
    diffuseColor *= pixel;
  #endif
`;

/** Render the current Phaser animation frames as upright cutouts. Reuse the
 * loaded art (including procedurally recolored sheets) and the game's clock. */
export class Cutouts {
  private textures = new Map<string, THREE.Texture>();
  private sources = new Map<Phaser.Textures.TextureSource, THREE.Texture['source']>();
  protected sprites = new Map<Image, THREE.Sprite>();
  private shadow: THREE.InstancedMesh;
  private matrix = new THREE.Matrix4();
  private ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, depthWrite: false }),
  );

  constructor(protected scene: THREE.Scene, private student: Image, private scale = 1) {
    const geometry = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: 0x332238, transparent: true, opacity: 0.23, depthWrite: false });
    this.shadow = new THREE.InstancedMesh(geometry, material, 128);
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = -1;
    scene.add(this.shadow, this.ring);
  }

  private texture(image: Image) {
    const frame = image.frame;
    const key = `${image.texture.key}/${frame.name}/${image.flipX}`;
    let map = this.textures.get(key);
    if (!map) {
      // Different UV windows on a sheet can share the same GPU allocation.
      const source = this.sources.get(frame.source) ?? new THREE.TextureSource(frame.source.image);
      this.sources.set(frame.source, source);
      map = new THREE.Texture();
      map.source = source;
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.NearestFilter;
      // Pick a crisp texel within each mip while blending between levels
      // as a walking character recedes toward the Arch.
      map.minFilter = THREE.NearestMipmapLinearFilter;
      map.repeat.set((frame.u1 - frame.u0) * (image.flipX ? -1 : 1), frame.v1 - frame.v0);
      map.offset.set(image.flipX ? frame.u1 : frame.u0, 1 - frame.v1);
      map.needsUpdate = true;
      this.textures.set(key, map);
    }
    return map;
  }

  place = (image: Image, x: number, z: number, lift = 0) => {
    let sprite = this.sprites.get(image);
    if (!sprite) {
      const player = image === this.student;
      sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        depthWrite: false, depthTest: !player, alphaTest: 0.06, transparent: true,
      }));
      if (image.type === 'Sprite') {
        sprite.material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', characterMap);
        };
      }
      // Keep the player readable even when they pass under the Arch.
      sprite.renderOrder = player ? 3 : 1;
      sprite.center.set(image.originX, 1 - image.originY);
      this.scene.add(sprite);
      this.sprites.set(image, sprite);
    }
    sprite.visible = image.visible;
    sprite.material.map = this.texture(image);
    sprite.position.set(x, lift + 0.04, z);
    sprite.scale.set(image.displayWidth / S * this.scale, image.displayHeight / S * this.scale, 1);
    return sprite;
  };

  shade(x: number, z: number, radius: number) {
    if (this.shadow.count === this.shadow.instanceMatrix.count) return;
    this.shadow.setMatrixAt(this.shadow.count++, this.matrix.makeScale(radius, 1, radius * 0.55).setPosition(x, 0.05, z));
  }

  begin(player: Character, now: number, still: boolean) {
    this.shadow.count = 0;
    const phase = still ? 0.35 : (now % 1600) / 1600;
    this.ring.position.set(player.x, 0.06, player.y);
    this.ring.visible = !player.seated && player.sprite.visible;
    this.ring.scale.setScalar(1.1 + 0.9 * phase);
    this.ring.material.opacity = 0.75 * (1 - phase);
    this.place(player.sprite, player.x, player.y);
  }

  finish() {
    this.shadow.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const texture of this.textures.values()) texture.dispose();
    this.textures.clear();
    this.sources.clear();
  }
}

export class Actors extends Cutouts {
  private silhouettes = new Map<THREE.Sprite, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private plane = new THREE.PlaneGeometry();

  constructor(scene: THREE.Scene, private world: WorldScene) {
    super(scene, world.player.sprite);
    for (const prop of [...world.map.props, world.cart]) this.place(prop, prop.x / S, prop.depth / S);
  }

  /** Project the same animated frame onto the ground along the sun's rays.
   * This keeps the moving cast shadows independent of the static shadow map. */
  private castShadows(sun: THREE.DirectionalLight, night: number) {
    const dx = (sun.target.position.x - sun.position.x) / Math.max(42, sun.position.y);
    const dz = (sun.target.position.z - sun.position.z) / Math.max(42, sun.position.y);
    const player = this.world.player;
    for (const sprite of this.sprites.values()) {
      const { x, z } = sprite.position;
      let shadow = this.silhouettes.get(sprite);
      if (!sprite.visible || night > 0.9 || Math.hypot(x - player.x, z - player.y) > 32) {
        if (shadow) shadow.visible = false;
        continue;
      }
      if (!shadow) {
        shadow = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({
          color: 0x171331, transparent: true, depthWrite: false, side: THREE.BackSide,
        }));
        shadow.matrixAutoUpdate = false;
        this.scene.add(shadow);
        this.silhouettes.set(sprite, shadow);
      }
      shadow.visible = true;
      shadow.material.map = sprite.material.map;
      shadow.material.opacity = (1 - night) * 0.32;
      const { x: width, y: height } = sprite.scale;
      const lift = sprite.position.y + (0.5 - sprite.center.y) * height;
      shadow.matrix.set(
        width, dx * height, 0, x + lift * dx,
        0, 0, -1, 0.04,
        0, dz * height, 0, z + lift * dz,
        0, 0, 0, 1,
      );
      shadow.matrixWorldNeedsUpdate = true;
    }
  }

  update(sun: THREE.DirectionalLight, night: number) {
    const w = this.world;
    for (const [image, sprite] of this.sprites) {
      if (image.scene) continue;
      this.sprites.delete(image);
      const shadow = this.silhouettes.get(sprite);
      if (shadow) {
        shadow.material.dispose();
        this.scene.remove(shadow);
        this.silhouettes.delete(sprite);
      }
      sprite.material.dispose();
      this.scene.remove(sprite);
    }
    this.begin(w.player, w.time.now, w.saveData.settings.reduceFlashing);
    if (w.player.seated) {
      const student = this.sprites.get(w.player.sprite)!;
      student.scale.y *= 0.84;
      student.position.y += 0.18;
    } else this.shade(w.player.x, w.player.y, 0.95);
    for (const { ch, prop, def } of w.npcs) {
      if (def.prop === 'subway') continue; // The modeled entrance uses this NPC's interaction point.
      if (def.prop === 'desk') { this.shade(ch.x, ch.y, 1.65); continue; }
      const image = prop ?? ch.sprite;
      this.place(image, ch.x, ch.y, prop ? 0 : ch.y - image.y / S);
      if (image.visible) this.shade(ch.x, ch.y, prop ? 1.6 : 0.85);
    }
    this.shade(w.cart.x / S, w.cart.y / S, 2);
    w.ambient.forEachSprite((image, x, z, lift) => {
      this.place(image, x, z, lift);
      if (image.visible) this.shade(x, z, image.displayWidth / S * 0.36);
    });
    w.heist.forEachSprite(this.place);
    this.castShadows(sun, night);
    this.finish();
  }
}
