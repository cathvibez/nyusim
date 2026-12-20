import { seatedFigure } from './seatedFigure';
import * as T from 'three';
import type { Layout, Point } from '../../game/studyRoom';
import { GameStage, stageRenderer } from './GameStage';
import { buildInterior } from './studyInterior';

export function threeStudy(host: HTMLElement, layout: Layout, lost: () => void) {
  const renderer = stageRenderer();
  if (!renderer) throw new Error('WebGL unavailable');
  const canvas = renderer.domElement;
  canvas.className = 'study-canvas';
  const width = Math.min(1200, Math.max(660, Math.round(host.clientWidth * Math.min(devicePixelRatio, 2))));
  renderer.setSize(width,Math.round(width/1.2),false);
  const stage = new GameStage(host, () => {});
  const camera = new T.PerspectiveCamera(29,1.2,.1,70);
  stage.camera = camera;
  camera.position.set(0,14.4,19.8);
  camera.lookAt(0,.83,4.3);
  camera.updateMatrixWorld();
  buildInterior(stage,layout);
  // Repeated books, legs, chair rails and window trim are static. Batch
  // identical materials to keep walking light on phone GPUs.
  const batches = new Map<string,T.Mesh[]>();
  for (const mesh of stage.scene.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    const key = [mesh.geometry.id,mesh.material.id,mesh.castShadow].join('/');
    const list = batches.get(key) ?? [];
    list.push(mesh);
    batches.set(key,list);
  }
  for (const list of batches.values()) {
    if (list.length < 3) continue;
    const first = list[0];
    const instances = new T.InstancedMesh(first.geometry,first.material,list.length);
    instances.castShadow = first.castShadow;
    instances.receiveShadow = first.receiveShadow;
    list.forEach((mesh,i) => {
      mesh.updateMatrix();
      instances.setMatrixAt(i,mesh.matrix);
      mesh.removeFromParent();
    });
    stage.scene.add(instances);
  }
  renderer.shadowMap.needsUpdate=true;
  const floor = new T.Plane(new T.Vector3(0,1,0),0);
  const ray = new T.Raycaster();
  // The occupied quilt follows the shoulders and knees and drops flush
  // with the flat quilt at the foot of the bed.
  const covers=new T.Group();
  if (!layout.library) {
    const drape=(z:number,depth:number,y:number,color:number) => {
      const surface=new T.PlaneGeometry(1.69,depth,16,Math.ceil(depth*9)).rotateX(-Math.PI/2);
      const points=surface.attributes.position;
      for(let j=0;j<points.count;j++) {
        const x=points.getX(j), t=(z+points.getZ(j)-1.31)/2.36;
        const rise=Math.exp(-7*x*x)*(.24-.16*t)*Math.min(1,(1-t)*3);
        points.setY(j,rise);
      }
      surface.computeVertexNormals();
      const mesh=new T.Mesh(surface,stage.material(color));
      mesh.position.set(-3.52,y,z);
      mesh.receiveShadow=true;
      covers.add(mesh);
    };
    drape(2.49,2.36,.965,0x8c76ab);
    for(let i=1;i<5;i++) drape(1.58+i*.44,.055,.976,0xd3aed9);
    drape(1.48,.33,1.07,0xd2a7d6);
    stage.scene.add(covers);
  }
  const cube=new T.BoxGeometry();
  const actors = Array.from({length:layout.library?3:4}, (_,i) => {
    const image=document.createElement('canvas');
    image.width=image.height=128;
    const actor=stage.cutout(image,0,0,0,2.16);
    // Lean the face toward the elevated camera without moving the waist
    // through the chair back. The bend begins at the shoulder line.
    const seatedPlane=new T.PlaneGeometry(1,1,1,8).translate(0,.5,0);
    const coords=seatedPlane.attributes.position;
    for (let j=0;j<coords.count;j++) {
      const lift=Math.max(0,coords.getY(j)-.22);
      coords.setZ(j,-.365*lift);
    }
    const standingPlane=actor.geometry;
    const shade=stage.drum(0,.065,0,.36,.012,0x473748);
    shade.castShadow=false;
    shade.scale.z=.19;
    const ring=i?undefined:new T.Mesh(new T.RingGeometry(.36,.414,36),new T.MeshBasicMaterial({color:0xffde74}));
    if(ring){ ring.rotation.x=-Math.PI/2; stage.scene.add(ring); }
    const body=seatedFigure(cube);
    stage.scene.add(body.root);
    return {actor,shade,ring,body,standingPlane,seatedPlane};
  });
  host.prepend(canvas);
  canvas.addEventListener('webglcontextlost',lost,{once:true});
  return {
    project(p:Point) {
      const v = new T.Vector3(p.x,.96,p.z).project(camera);
      return [(v.x+1)/2,(1-v.y)/2];
    },
    ground(x:number,y:number) {
      ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);
      const hit=ray.ray.intersectPlane(floor,new T.Vector3());
      return hit && {x:hit.x,z:hit.z};
    },
    draw(people: (Point & {frame:HTMLCanvasElement; seated:boolean; bed?:string; shirt:string; skin:string})[]) {
      covers.visible=people[0]?.bed==='sleep';
      actors.forEach(({actor,shade,ring,body,standingPlane,seatedPlane},i)=>{
        const p=people[i];
        const sitting=!!p && (p.seated || p.bed==='sit');
        if (sitting!==body.root.visible) renderer.shadowMap.needsUpdate=true;
        body.root.visible=sitting;
        actor.geometry=sitting ? seatedPlane : standingPlane;
        actor.castShadow=sitting;
        actor.visible=!!p;
        shade.visible=!!p && !p.seated && !p.bed;
        if (ring) ring.visible=shade.visible;
        if (!p) return;
        if (sitting) {
          const lap=p.bed==='sit';
          const height=lap?.96:.57;
          body.root.position.set(p.x,height,p.z);
          body.dress(p.shirt,p.skin,lap);
          actor.rotation.x=0;
          actor.position.set(p.x,height+.09,p.z+.132);
        } else {
          actor.rotation.x=-.17;
          actor.position.set(p.x,p.bed==='sleep'?.72:-.04,p.z);
        }
        actor.material.map!.image=p.frame;
        actor.material.map!.needsUpdate=true;
        shade.position.set(p.x,.067,p.z);
        ring?.position.set(p.x,.08,p.z);
      });
      renderer.render(stage.scene,camera);
    },
    dispose(){
      canvas.removeEventListener('webglcontextlost',lost);
      for (const {actor,standingPlane,seatedPlane} of actors) {
        (actor.geometry===standingPlane ? seatedPlane : standingPlane).dispose();
      }
      stage.dispose();
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
