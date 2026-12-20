import * as T from 'three';
import { disposeScene } from './disposeScene';

// Twelve world units across a board. The pitched orthographic camera lets us
// place a real top surface directly beneath an existing accessible DOM control.
export class GameStage {
  readonly scene = new T.Scene();
  readonly height: number;
  readonly pitch = Math.PI * .29;
  readonly sin = Math.sin(this.pitch);
  readonly cos = Math.cos(this.pitch);
  camera: T.Camera;
  private cube = new T.BoxGeometry();
  private round = new T.SphereGeometry(1, 12, 8);
  private paints = new Map<number, T.MeshStandardMaterial>();
  private cylinders = new Map<number, T.CylinderGeometry>();
  private alive = true;
  readonly lifetime = new AbortController();
  update?: (time: number) => void;
  animate = false;
  constructor(readonly host: HTMLElement, readonly invalidate: () => void) {
    this.height = 12 * host.clientHeight / host.clientWidth;
    this.camera = new T.OrthographicCamera(-6,6,this.height/2,-this.height/2,.1,150);
    this.camera.position.set(0,40*this.sin,40*this.cos);
    this.camera.lookAt(0,0,0);
    this.scene.background = new T.Color(0xffdfa1);
    const sun = new T.DirectionalLight(0xffedce, 2.35);
    sun.position.set(-8,16,-5);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(1024);
    Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:48});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .012;
    sun.shadow.bias = -.00025;
    this.scene.add(sun,new T.HemisphereLight(0xfff4eb,0xc1b1d7,1.95));
  }
  // Use layout coordinates, including in the rotated portrait piano view.
  rect(node: Element) {
    const origin = (el: HTMLElement) => {
      let x=0,y=0;
      for(let a: HTMLElement|null=el;a;a=a.offsetParent as HTMLElement|null){
        x+=a.offsetLeft+a.clientLeft;
        y+=a.offsetTop+a.clientTop;
      }
      return {x,y};
    };
    const element = node as HTMLElement;
    const a=origin(element), b=origin(this.host), unit=12/this.host.clientWidth;
    const w=element.clientWidth*unit, h=element.clientHeight*unit;
    const x=(a.x-b.x)*unit+w/2-6, y=(a.y-b.y)*unit+h/2-this.height/2;
    return {x,y,w,h,z:y/this.sin,d:h/this.sin};
  }
  material(color:number) {
    if(!this.paints.has(color)) this.paints.set(color,new T.MeshStandardMaterial({color,roughness:.8}));
    return this.paints.get(color)!;
  }
  mesh(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number){
    const m=new T.Mesh(geometry,this.material(color));
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    this.scene.add(m);
    return m;
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const m=this.mesh(this.cube,color,x,y,z);
    m.scale.set(w,h,d);
    return m;
  }
  ball(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:number) {
    const m=this.mesh(this.round,color,x,y,z);
    m.scale.set(rx,ry,rz);
    return m;
  }
  drum(x:number,y:number,z:number,r:number,h:number,color:number,ratio=1) {
    if(!this.cylinders.has(ratio)) this.cylinders.set(ratio,new T.CylinderGeometry(ratio,1,1,24));
    const m=this.mesh(this.cylinders.get(ratio)!,color,x,y,z);
    m.scale.set(r,h,r);
    return m;
  }
  // Billboards use the same crisp source sheets as the park.
  cutout(source: HTMLCanvasElement|HTMLImageElement|string,x:number,y:number,z:number,h:number) {
    const map=new T.Texture();
    map.colorSpace=T.SRGBColorSpace;
    map.magFilter=T.NearestFilter;
    const m=new T.Mesh(new T.PlaneGeometry(1,1).translate(0,.5,0),
      new T.MeshBasicMaterial({map,alphaTest:.35,side:T.DoubleSide}));
    m.position.set(x,y,z);
    m.quaternion.copy(this.camera.quaternion);
    m.visible=false;
    const image=typeof source==='string'?new Image():source;
    const ready=()=>{
      if(!this.alive || !image.width)return;
      map.image=image;
      map.needsUpdate=true;
      m.scale.set(h*image.width/image.height,h,1);
      m.visible=true;
      this.invalidate();
    };
    if(typeof source==='string') (image as HTMLImageElement).src='sprites/'+source+'.png';
    if(image instanceof HTMLImageElement && !image.complete) image.addEventListener('load',ready,{once:true,signal:this.lifetime.signal});
    else ready();
    this.scene.add(m);
    return m;
  }
  dispose() {
    this.alive=false;
    this.lifetime.abort();
    disposeScene(this.scene);
    this.paints.forEach(m=>m.dispose());
    this.cube.dispose();
    this.round.dispose();
  }
}

export function stageRenderer() {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false});
  if(!context) return;
  const renderer=new T.WebGLRenderer({canvas,context});
  canvas.className='game-world';
  canvas.setAttribute('aria-hidden','true');
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  return renderer;
}
