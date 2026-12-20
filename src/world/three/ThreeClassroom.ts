import * as THREE from 'three';
import { disposeScene } from './disposeScene';
import { deskX, deskY, width, height, type Walker } from '../../ui/classroomArt';
import type { Activity } from '../../game/lecture';
import { classmates } from '../../content/classroom';
import { outfits } from '../../content/dorm';
import { studentLook } from '../../ui/studentHair';
import { seatedFigure } from './seatedFigure';
import { save, session } from '../../game/state';

interface Layers {
  teacher: string;
  facade(topic?: string): HTMLCanvasElement;
  neighbor(index: number): HTMLCanvasElement;
  seated(activity?: Activity): HTMLCanvasElement;
  sprites: Map<string, HTMLImageElement | HTMLCanvasElement>;
}

const X = (x: number) => (x - 180) * 0.024;
const Z = (y: number) => (y - 90) * 0.035;

// Same north-facing perspective and upright pixel cutouts as the station.
// This scene also opens from Classic and the standalone classroom preview.
export function threeClassroom(layers: Layers, lost: () => void) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) throw new Error('WebGL unavailable');
  canvas.className = 'room-perspective';
  canvas.setAttribute('aria-label', 'Classroom facing the chalkboard');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setSize(width * 4, height * 4, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x543849);
  const camera = new THREE.PerspectiveCamera(29, width / height, 0.1, 60);
  const pitch = THREE.MathUtils.degToRad(40);
  camera.rotation.x = -pitch;
  camera.position.set(0, 0.65 + 18 * Math.sin(pitch), 4.18 + 18 * Math.cos(pitch));
  camera.updateMatrixWorld();
  const sun = new THREE.DirectionalLight(0xffebcd, 2.1);
  sun.position.set(-5, 11, -4);
  sun.castShadow = true;
  sun.target.position.set(0,0,4);
  Object.assign(sun.shadow.camera, { left:-8, right:8, top:8, bottom:-8, near:0.1, far:30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(1024);
  sun.shadow.normalBias = 0.012;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xfff4e5, 0xb5a7d9, 1.95));

  const cube = new THREE.BoxGeometry();
  const materials = new Map<number, THREE.MeshLambertMaterial>();
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    if (!materials.has(color)) materials.set(color,new THREE.MeshLambertMaterial({ color }));
    const mesh = new THREE.Mesh(cube,materials.get(color)!);
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function texture(image: HTMLCanvasElement | HTMLImageElement) {
    const map = new THREE.Texture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    map.needsUpdate = true;
    return map;
  }
  function actor(image: HTMLCanvasElement | HTMLImageElement, x:number,y:number,z:number,w:number,h:number) {
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(0,0.5,0),
      new THREE.MeshBasicMaterial({ map:texture(image), alphaTest:0.4 }));
    sprite.rotation.x = -0.16;
    sprite.position.set(x,y,z);
    sprite.scale.set(w,h,1);
    scene.add(sprite);
    return sprite;
  }
  const ink = 0x40313f;
  const wood = 0xb16c46;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8.64,3.15), new THREE.MeshBasicMaterial({map:texture(layers.facade())}));
  wall.position.set(0,1.575,0);
  scene.add(wall);
  box(0,-0.09,4.65,10,0.14,9.6,0x865342);
  for (let i=0;i<31;i++) {
    const z = i*0.31+0.155;
    const shade = [0xe1ad75,0xeebf86,0xe4ae79,0xdba673][i%4];
    box(0,-0.027,z,8.64,0.05,0.302,shade).castShadow = false;
    for (let j=-2;j<2;j++) box(j*2.3+(i%3)*0.68,0,z,0.012,0.005,0.3,0xb67b56).castShadow = false;
  }
  // Window casements, wainscoting, ledges, and two side bookcases.
  box(X(147),0.59,0.085,4.15,0.08,0.19,wood);
  box(X(308),0.62,0.09,2.22,0.09,0.2,0xb77855);
  for (const x of [268,295,322,349]) box(X(x),1.73,0.035,0.055,2.01,0.065,ink);
  for (const side of [-1,1]) {
    const x = side * 4.38;
    box(x,1.55,4.6,0.13,3.1,9.4,0xe0b583).castShadow = false;
    box(x,0.37,4.6,0.16,0.75,9.4,0x854f40);
    box(x,0.77,4.6,0.21,0.08,9.4,0x53323b);
    for (let i=0;i<4;i++) {
      box(x-side*0.17,0.82+i*0.38,1.64,0.34,0.06,2.6,0x623a36);
      if (i===3) break;
      for (let j=0;j<18;j++) {
        const h=0.21+(j*7+i)%5*0.025;
        box(x-side*0.16,0.85+i*0.38+h/2,0.47+j*0.135,0.22,h,0.114,
          [0x995145,0x4b717c,0xc48749,0x62456d,0x617d57][(i+j*3)%5]);
      }
    }
  }
  const prof = layers.sprites.get(layers.teacher);
  if (prof) actor(prof,1.28,0,0.64,2.15*prof.width/prof.height,2.15);
  box(1.28,0.47,1.04,0.9,0.94,0.42,0x894839);
  box(1.28,0.97,1.04,1.14,0.11,0.63,0xd18e54);
  box(1.28,0.57,1.26,0.38,0.41,0.04,0x753989);
  box(1.28,0.57,1.29,0.055,0.24,0.015,0xffedc2);
  box(1.04,1.055,1.04,0.4,0.055,0.32,0xffedcf);
  box(3.83,0.27,0.52,0.48,0.54,0.46,0xb96342);
  for (let i=-2;i<=2;i++) {
    box(3.83+i*0.12,0.78,0.52+i%2*0.08,0.14,0.8-Math.abs(i)*0.15,0.17,i%2 ? 0x478356 : 0x79a95d).rotation.z=-i*0.22;
  }
  function atDesk(shirt:string, skin:string) {
    const figure=seatedFigure(cube);
    figure.dress(shirt,skin);
    figure.root.rotation.y=Math.PI;
    figure.root.scale.set(.94,.97,.92);
    scene.add(figure.root);
    return figure;
  }
  const chairs: THREE.Mesh[] = [];
  for (let row=0;row<3;row++) for (let col=0;col<5;col++) {
    const x = X(deskX(col)), z = Z(deskY(row));
    for (const s of [-1,1]) {
      box(x+s*0.46,0.38,z-0.48,0.055,0.76,0.55,ink);
      box(x+s*0.26,0.48,z+0.28,0.05,0.96,0.055,ink);
      box(x+s*0.26,0.22,z-0.12,0.05,0.44,0.055,ink);
    }
    box(x,0.71,z-0.49,1.16,0.13,0.71,wood);
    box(x,0.8,z-0.49,1.19,0.075,0.74,0xf0ba78);
    box(x,0.45,z+0.08,0.68,0.09,0.57,0x396577);
    chairs.push(box(x,0.89,z+0.33,0.72,0.34,0.09,0x347789));
    box(x,1.05,z+0.33,0.72,0.045,0.1,0x75b7b4);
    if (col%2 === 0) {
      const index=row*3+col/2;
      const {shirt,skin}=studentLook(classmates[index].sprite);
      atDesk(shirt,skin).root.position.set(x,.495,z+.08);
      const back=actor(layers.neighbor(index),x,.53,z+.15,.91,1.36);
      back.rotation.x=-.14;
      back.castShadow=true;
      if ((col+row)%3===0) {
        box(x,0.86,z-0.55,0.63,0.045,0.37,0x645762);
        box(x,1.04,z-0.73,0.63,0.4,0.04,ink);
        box(x,1.04,z-0.705,0.55,0.32,0.018,0x92d8e9);
      } else {
        box(x-0.13,0.86,z-0.55,0.6,0.04,0.4,0xfff6d6);
        box(x+0.28,0.86,z-0.54,0.04,0.04,0.34,0x694291);
      }
    }
  }
  const sheet = layers.sprites.get('player_walk_2x')!;
  const player = actor(sheet,0,0,0,1.85,1.85);
  const frame = player.material.map!;
  frame.repeat.set(1/8,1/4);
  const sitting = actor(layers.seated(),0,0,0,1.31,1.52);
  sitting.castShadow=true;
  sitting.rotation.x=-.14;
  const figure=atDesk(outfits[save.outfit].top,'#edac81');
  const highlight = box(0,0.9,0,0.74,0.36,0.11,0xa764c3);
  let pose: Activity | undefined;
  let board: string | undefined;
  let time = session.clock;
  canvas.addEventListener('webglcontextlost', lost, { once:true });
  return {
    canvas,
    project(row:number,col:number) {
      const point = new THREE.Vector3(X(deskX(col)),0.98,Z(deskY(row))).project(camera);
      return [(point.x+1)/2,(1-point.y)/2];
    },
    paint(walker?:Walker, seat=-1, activity?:Activity, topic?:string) {
      if (time !== session.clock || board !== topic) {
        board = topic;
        time = session.clock;
        wall.material.map!.image = layers.facade(topic);
        wall.material.map!.needsUpdate = true;
      }
      player.visible = !!walker;
      if (walker) {
        player.position.set(X(walker.x),0.01,Math.max(0.32,Z(walker.y)));
        frame.offset.set(walker.frame/8,(3-walker.direction)/4);
      }
      if (sitting.visible !== (seat>=0) || pose!==activity) renderer.shadowMap.needsUpdate=true;
      figure.root.visible = sitting.visible = highlight.visible = seat >= 0;
      if (seat>=0) {
        const p=chairs[seat].position;
        figure.root.position.set(p.x,.495,p.z-.25);
        sitting.position.set(p.x,.53,p.z-.18);
        // The raised arm is painted into the answer pose.
        for(const {side,upper,lower,hand} of figure.sleeves) {
          upper.visible=lower.visible=hand.visible=!(side===-1 && activity==='answer');
        }
        highlight.position.copy(p);
        if (pose !== activity) {
          pose = activity;
          sitting.material.map!.image = layers.seated(pose);
          sitting.material.map!.needsUpdate = true;
        }
      }
      renderer.render(scene,camera);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost',lost);
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
