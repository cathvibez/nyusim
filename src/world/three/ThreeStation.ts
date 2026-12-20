import { localize } from '../../ui/language';
import * as THREE from 'three';
import { S } from '../../config';
import { save } from '../../game/state';
import type { SubwayScene } from '../../scenes/SubwayScene';
import type { Character } from '../character';
import type { Pt } from '../geometry';
import type { StationRenderer } from '../worldView';
import { Cutouts } from './actors';
import { disposeScene } from './disposeScene';
import { chevron, drawFade, projectPoint } from './overlay';
import { uiZoom } from '../../ui/uiScale';
import { addStation } from './stationArt';
import { addSubwayFixtures } from './subwayFixtures';
import { addSubwayTrain } from './subwayTrain';

const pitch = THREE.MathUtils.degToRad(40);
const actorScale = 0.82;
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
type TrainModel = ReturnType<typeof addSubwayTrain>;

/** Same meters, actors and north-facing axes as the park. A steeper angle
 * keeps the two boarding edges visible on either side of the island. */
export class ThreeStation implements StationRenderer {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(31, 1, 0.25, 160);
  private actors: Cutouts;
  private signs: () => void;
  private fixtures = addSubwayFixtures(this.scene);
  private trains: TrainModel[];
  private people: Character[];
  private g: CanvasRenderingContext2D;
  private point = new THREE.Vector3();
  private markers: { x: number; y: number; radius: number; at: Pt }[] = [];

  constructor(
    private station: SubwayScene, private renderer: THREE.WebGLRenderer,
    canvas: HTMLCanvasElement, private resize: () => void,
  ) {
    const { player, up, down, swipeGuy, local, commuters } = station.stationState;
    this.people = [swipeGuy, local, ...commuters.map(a => a.ch)];
    this.g = canvas.getContext('2d')!;
    this.actors = new Cutouts(this.scene, player.sprite, actorScale);
    this.signs = addStation(this.scene, up, down);
    this.trains = [up, down].map(train => addSubwayTrain(this.scene, train));

    this.camera.rotation.x = -pitch;
    this.scene.background = new THREE.Color(0x1c1b2a);
    const warm = new THREE.DirectionalLight(0xffe3bc, 2.16);
    warm.target.position.set(23, 0, 13);
    warm.position.set(12, 23, 20);
    warm.castShadow = true;
    Object.assign(warm.shadow.camera, { left: -26, right: 26, bottom: -23, top: 23, near: 0.2, far: 65 });
    warm.shadow.camera.updateProjectionMatrix();
    warm.shadow.mapSize.setScalar(station.scale.width < 800 ? 1024 : 2048);
    warm.shadow.normalBias = 0.025;
    warm.shadow.radius = 3;
    this.scene.add(warm, warm.target, new THREE.HemisphereLight(0xfff6ed, 0xb3b7ef, 1.82));
    // Only the stationary architecture casts into this shadow map.
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.localClippingEnabled = true;
  }

  private follow(player: Character) {
    const { width, height } = this.station.scale;
    const aspect = width / height;
    if (aspect !== this.camera.aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    const span = Math.max(height < 540 ? 24.8 : 21.6, 16.8 / aspect);
    const distance = span * this.camera.projectionMatrix.elements[5] / 2;
    const inset = Math.min(22.25, span * aspect * 0.465);
    const x = THREE.MathUtils.clamp(player.x, 0.5 + inset, 45 - inset);
    const z = 12.6 + THREE.MathUtils.clamp(player.y - 13, -5, 5) * 0.06;
    this.camera.position.set(x, distance * Math.sin(pitch), z + distance * Math.cos(pitch));
  }

  private project(x: number, z: number, y = 0.04) {
    return projectPoint(this.point.set(x, y, z), this.camera, this.station.scale);
  }

  /** Project taps back to the platform. Return the foot anchor for raised
   * objects and passengers, so the existing walk-to-interact logic still runs. */
  pick(x: number, y: number): Pt {
    const { width, height } = this.station.scale;
    const { swipeGuy, local, paid } = this.station.stationState;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x * 2 / width - 1, 1 - y * 2 / height), this.camera);
    for (const marker of this.markers) {
      if (Math.abs(x - marker.x) < marker.radius && Math.abs(y - marker.y) < 18) return marker.at;
    }
    for (const ch of [swipeGuy, local]) {
      const p = this.project(ch.x, ch.y);
      if (Math.abs(x - p.x) < Math.max(18, p.scale * 0.9) && y >= p.y - p.scale * ch.height / S && y <= p.y + 6) {
        return [ch.x, ch.y];
      }
    }
    const hit = (x: number, z: number, w: number, h: number, d: number) => ray.ray.intersectBox(
      new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2)), this.point,
    );
    if (hit(2, 13, 4, 3.8, 5.2)) return [3.6, 13];
    if (hit(11.4, 8.1, 2.9, 3.8, 1.5)) return [11.4, 8.8];
    if (!paid && hit(14.5, 12, 2, 1.9, 7.2)) return [13.3, 11.8];
    if (paid && hit(22.4, 13.1, 2, 3.3, 1)) return [22.4, 13.6];
    for (const { service: train, z, depth } of this.trains) {
      if (!paid || !train.isBoarding()) continue;
      const car = hit(train.x, z, 27, 2.8, depth);
      if (car) return [car.x, train.trackY];
    }
    const p = ray.ray.intersectPlane(ground, this.point)!;
    return [p.x, p.z];
  }

  private caption(ch: Character, player: Character, bob: number, offsetBubble = false) {
    if (!ch.sprite.visible) return;
    const { width } = this.station.scale;
    const p = this.project(ch.x, ch.y);
    if (p.x < -10 || p.x > width + 10) return;
    const g = this.g, z = uiZoom();
    let y = p.y - p.scale * ch.height / S * actorScale - 6;
    const hero = ch === player ? p : this.project(player.x, player.y);
    if (ch === player) {
      chevron(g, p.x, y + bob, z);
      y -= 24 * z;
    } else {
      if (Math.abs(p.x - hero.x) < 75 && Math.abs(ch.y - player.y) < 5) {
        y = Math.min(y, hero.y - hero.scale * player.height / S * actorScale - 30 * z);
      }
    }
    for (const label of [ch.tag, ch.bubble]) {
      if (!label?.visible) continue;
      const k = (label === ch.tag ? 1.38 : 1.58) * z;
      const w = label.displayWidth * k, h = label.displayHeight * k;
      // Keep the swipe offer on the side away from the player, especially
      // in landscape where the player's entrance is just left of the seller.
      const anchor = offsetBubble && label === ch.bubble ? (hero.x < p.x ? 0.15 : 0.85) : 0.5;
      const x = THREE.MathUtils.clamp(p.x - w * anchor, 4, width - w - 4);
      g.save();
      g.beginPath();
      g.roundRect(x, y - h, w, h, 7 * z);
      g.clip();
      g.drawImage(label.canvas, x, y - h, w, h);
      g.restore();
      y -= h + 4 * z;
    }
  }

  private doors({ service: train, z }: TrainModel) {
    if (!train.isBoarding()) return;
    const up = train.dir === 'up', g = this.g, k = uiZoom();
    const { width } = this.station.scale;
    const middle = train.doorXs.reduce((a, b) =>
      Math.abs(b - this.camera.position.x) < Math.abs(a - this.camera.position.x) ? b : a);
    for (const dx of train.doorXs) {
      const { x, y } = this.project(dx, z, 2.78);
      if (x < 10 || x > width - 10) continue;
      // One direction label per train. At the other doors just point out the opening.
      const label = dx === middle && x > 60 * k && x < width - 60 * k;
      const radius = (label ? (up ? 44 : 55) : 12) * k;
      this.markers.push({ x, y, radius: radius + 6 * k, at: [dx, train.trackY] });
      g.fillStyle = '#135444';
      g.strokeStyle = '#dcffdf';
      g.lineWidth = 2 * k;
      g.beginPath();
      g.roundRect(x - radius, y - 12 * k, radius * 2, 24 * k, 12 * k);
      g.fill();
      g.stroke();
      g.fillStyle = '#fffef4';
      g.font = `600 ${14 * k}px "Fredoka Variable", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(localize(up ? (label ? '▲ Uptown' : '▲') : (label ? '▼ Downtown' : '▼')), x, y);
    }
  }

  render() {
    const { width, height } = this.station.scale;
    if (!width || !height) return;
    this.resize();
    const { player, swipeGuy, pigeon, pigeonZ, paid, floorTried, bins } = this.station.stationState;
    const now = this.station.time.now, still = save.settings.reduceFlashing;
    this.follow(player);
    this.fixtures(paid, floorTried, now / 1000, still);
    for (const train of this.trains) train.update();
    this.signs();
    this.actors.begin(player, now, still);
    if (player.sprite.visible) this.actors.shade(player.x, player.y, 0.95);
    for (const bin of bins) {
      this.actors.place(bin, bin.x / S, bin.y / S);
      this.actors.shade(bin.x / S, bin.y / S, 0.78);
    }
    for (const ch of this.people) {
      const sprite = this.actors.place(ch.sprite, ch.x, ch.y);
      // Upright cutouts tilt back toward the pillars. Keep faces on the near side visible.
      if (ch.y > 13.6) sprite.material.depthTest = false;
      this.actors.shade(ch.x, ch.y, 0.73);
    }
    this.actors.place(pigeon, pigeon.x / S, pigeonZ, pigeonZ - pigeon.y / S);
    this.actors.shade(pigeon.x / S, pigeonZ, 0.62);
    this.actors.finish();
    this.renderer.render(this.scene, this.camera);
    const g = this.g;
    g.clearRect(0, 0, width, height);
    this.markers.length = 0;
    if (paid && player.sprite.visible) for (const train of this.trains) this.doors(train);
    for (const ch of this.people) this.caption(ch, player, 0, ch === swipeGuy);
    this.caption(player, player, still ? 0 : Math.sin(now / 250) * 3);
    drawFade(g, this.station.cameras.main.fadeEffect, width, height);
  }

  dispose() {
    this.renderer.localClippingEnabled = false;
    this.actors.dispose();
    disposeScene(this.scene);
  }
}
