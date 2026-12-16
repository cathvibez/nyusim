import * as T from 'three';

// A compressed walk from the subway steps to the river. The park and station
// stay asleep. Only the camera moves here, in meters along the promenade.
export function overlook(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) throw new Error('No WebGL 2');
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(64, 1, .05, 400);
  scene.fog = new T.FogExp2(0xffc19b, .006);
  scene.add(new T.HemisphereLight(0xffefd9, 0x9774bb, 1.75));
  const sun = new T.DirectionalLight(0xffcf94, 2);
  sun.position.set(-20, 18, -4);
  scene.add(sun);

  // Batch the architecture, railings, window lights and cable segments.
  const cube = new T.BoxGeometry();
  const material = new T.MeshLambertMaterial();
  const parts: [T.Matrix4, T.Color][] = [];
  const pose = new T.Object3D();
  function box(x:number, y:number, z:number, w:number, h:number, d:number, color:number, angle=0) {
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.z = angle;
    pose.updateMatrix();
    parts.push([pose.matrix.clone(), new T.Color(color)]);
  }
  function beam(x:number,y:number,u:number,v:number,z:number,r:number,color:number) {
    box((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),r,r,color,Math.atan2(v-y,u-x));
  }
  const ink = 0x30314a, blue = 0x42638a, gold = 0xffdb87;
  // Terminal stairs, tiled walls, twin brass rails.
  for (let i=0;i<24;i++) {
    box(0,-.1-i*.2,9.2+i*.4,4,.2,.41,0x806d7b);
    box(0,-i*.2,9.38+i*.4,4,.02,.045,0xfdd292);
  }
  for (const side of [-1,1]) {
    box(side*2.2,-2.45,14,.45,6.5,10,0x48516b);
    box(side*2.2,.83,14,.55,.14,10,ink);
    for (let i=0;i<24;i++) {
      box(side*1.91,1-i*.2,9.2+i*.4,.085,.09,.47,gold);
      if (i%4===0) box(side*1.91,.5-i*.2,9.2+i*.4,.065,1,.07,ink);
      for (let j=0;j<10;j++) {
        box(side*1.97,.55-j*.55,9.2+i*.4,.035,.528,.387,j===2?blue:0xe2cdb6);
      }
    }
    for (const z of [6,-1.5]) {
      const x = side*3.6;
      box(x,1.8,z,.12,3.6,.12,ink);
      box(x,3.65,z,.42,.66,.42,gold);
      box(x,4,z,.56,.12,.56,ink);
      box(x,.4,z,.32,.8,.32,ink);
    }
    // Old warehouse facades frame the opening.
    for (let i=0;i<6;i++) {
      box(side*(7+i*4),5,6,3.99,10,6,i%2?0xa3564a:0x894449);
      box(side*(7+i*4),10,6,4,.42,6.4,ink);
      for(let j=0;j<3;j++) for(let k=0;k<3;k++)
        box(side*4.99,2+j*3,4+k*2,.08,1.65,.97,(j+k)%3?ink:gold);
    }
  }
  for (let i=0;i<62;i++) box(0,-.19,8.9-i*.2,60,.36,.193,i%3?0xb67861:0xca896d);
  for (let i=-30;i<=30;i+=2) box(i,.52,-3.1,.09,1.1,.09,ink);
  for (const y of [.22,.56,1.07]) box(0,y,-3.1,60,.065,.075,ink);
  box(0,-1.6,-118,460,.1,230,0x42789b);
  let seed=732;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<620;i++) {
    const x=rand()*160-80, z=-4-rand()*82;
    box(x,-1.53,z,.3+rand()*4,.02,.07+rand()*.24,Math.abs(x+12)<5?gold:rand()>.5?0x82b4c6:0x625fa2);
  }
  for(let i=-38;i<=38;i++) {
    const x=i*5, h=6+rand()*25, z=-101-rand()*28;
    box(x,h/2-2,z,5,h,6,rand()>.5?0x404164:0x66658a);
    box(x,h-1,z,3,2,3,ink);
    if(i%5===0) box(x,h+2,z,.18,6,.18,ink);
    for(let j=0;j<h-4;j+=2) for(let k=-1;k<=1;k++) if(rand()<.32)
      box(x+k*1.25,j,z+3.1,.6,.85,.1,gold);
  }
  // Steel suspension bridge, double portal and lattice cross-bracing.
  for(const x of [2,76,-72]) {
    box(x,1,-46,10,6,8,0x766170);
    for(const side of [-1,1]) {
      const xx=x+side*3.3;
      box(xx,15,-46,1.45,27,3,blue);
      box(xx,28,-46,2,1.25,3.4,ink);
      box(xx,29,-46,.9,1,1.4,blue);
      beam(xx,14,x,17,-44,.64,blue);
      for(let h=18;h<27;h+=3) beam(xx,h,x-side*3.3,h+3,-44,.33,blue);
    }
    for(const y of [17.6,21,24,27]) box(x,y,-46,7,.55,3,blue);
    for(let i=-37;i<37;i++) {
      const y=(n:number)=>12+15*(1-Math.abs(n)/37)**2;
      beam(x+i,y(i),x+i+1,y(i+1),-45,.22,ink);
      box(x+i,(y(i)+9)/2,-45,.075,y(i)-9,.075,blue);
      beam(x+i,8+i%2,x+i+1,8+(i+1)%2,-43,.12,blue);
      if(i%3===0) box(x+i,9.4,-43,.18,.18,.18,gold);
    }
  }
  for(const y of [7,8,9]) box(0,y,-46,220,.38,6,ink);
  const blocks = new T.InstancedMesh(cube,material,parts.length);
  parts.forEach(([matrix,color],i)=>{blocks.setMatrixAt(i,matrix);blocks.setColorAt(i,color);});
  scene.add(blocks);
  const disc = new T.Mesh(new T.CircleGeometry(7,48),new T.MeshBasicMaterial({color:0xfff5cc,fog:false}));
  disc.position.set(-30,31,-96);
  scene.add(disc);
  let width=0,height=0;
  return {
    draw(z:number,x:number,yaw:number,tilt:number) {
      if (width!==canvas.clientWidth || height!==canvas.clientHeight) {
        width=canvas.clientWidth; height=canvas.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width,height,false);
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
      }
      const descent=T.MathUtils.smoothstep(z,12,18);
      camera.position.set(x,1.63-Math.max(0,z-9)*.5+descent*2.4,z);
      camera.rotation.set(tilt+.13-descent*.86,yaw,0,'YXZ');
      renderer.render(scene,camera);
    },
    dispose() {
      blocks.dispose(); cube.dispose(); material.dispose();
      disc.geometry.dispose(); disc.material.dispose(); renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
