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
  // Keep the sunset in the rendered image so the Polaroid includes the sky.
  const sky = document.createElement('canvas');
  sky.width = 1;
  sky.height = 512;
  const ctx = sky.getContext('2d')!;
  const sunset = ctx.createLinearGradient(0, 0, 0, sky.height);
  sunset.addColorStop(0, '#7063aa');
  sunset.addColorStop(.33, '#fdb494');
  sunset.addColorStop(.62, '#ffdb99');
  sunset.addColorStop(1, '#ed9960');
  ctx.fillStyle = sunset;
  ctx.fillRect(0, 0, 1, sky.height);
  const background = new T.CanvasTexture(sky);
  background.colorSpace = T.SRGBColorSpace;
  scene.background = background;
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
  function box(x:number, y:number, z:number, w:number, h:number, d:number, color:number, angle=0, pitch=0) {
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.set(pitch,0,angle);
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
      box(side*1.91,1-i*.2,9.2+i*.4,.085,.09,.46,gold,0,Math.atan(.5));
      if (i%4===0) box(side*1.91,.5-i*.2,9.2+i*.4,.065,1,.07,ink);
      for (let j=0;j<10;j++) {
        box(side*1.97,.55-j*.55,9.2+i*.4,.035,.528,.387,j===2?blue:0xe2cdb6);
      }
    }
    for (const z of [6,2]) {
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
  box(-130,-1.6,21,200,.1,48,0x42789b);
  box(0,1,-114,370,6,12,0x454563);
  box(-122,1,-45,14,6,140,0x454563);
  let seed=732;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<620;i++) {
    const x=rand()*200-110, z=-4-rand()*82;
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
  const firstSteel = parts.length;
  for(const x of [2,-72]) {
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
  for(const y of [7,8,9]) box(-36,y,-46,194,.38,6,ink);
  const steel = new T.Matrix4().makeTranslation(2,0,-46)
    .multiply(new T.Matrix4().makeRotationY(-1.08))
    .multiply(new T.Matrix4().makeTranslation(-2,0,46));
  for (let i=firstSteel;i<parts.length;i++) parts[i][0].premultiply(steel);
  // Across the cove, the Brooklyn span recedes northwest. Build in local
  // coordinates along its deck, then rotate the whole span into the batch.
  const bridge = new T.Matrix4().makeRotationY(2.16).setPosition(-46,0,-11);
  const firstStone = parts.length;
  const stone = 0xb18a77, trim = 0xe1b48b;
  for (const x of [0,94]) {
    box(x,.1,0,5,3.4,10,0x695166);
    box(x,4,0,3.6,5,8.8,stone);
    for (const z of [-3.6,0,3.6]) {
      box(x,11.6,z,1.8,11.6,1.05,stone);
      for (const y of [7,12.6,16.8]) box(x,y,z,2.1,.32,1.3,trim);
    }
    // Paired pointed openings below a continuous masonry crown.
    for (const z of [-1.8,1.8]) for (let i=0;i<10;i++) {
      const inset = 1.2 * (1-Math.sqrt(1-(i/10)**2));
      for (const side of [-1,1])
        box(x,12.8+i*.32,z+side*(1.2-inset/2),1.84,.33,.14+inset,stone);
    }
    box(x,16.65,0,2,1.7,8.5,stone);
    box(x,17.55,0,2.3,.42,8.9,trim);
    box(x,18.6,0,.08,2,.08,ink);
    box(x+.6,19.2,0,1.2,.66,.06,0xc7574c);
  }
  box(47,7.9,0,188,1,7,ink);
  for (const z of [-3.4,3.4]) {
    box(47,8.5,z,188,.16,.18,trim);
    const cable = (t:number) => 9.1+8*(1-Math.abs(t)/47)**2;
    for (const x of [0,94]) for (let i=-47;i<47;i++) {
      const y = cable(i);
      beam(x+i,y,x+i+1,cable(i+1),z,.135,ink);
      box(x+i,(y+8.5)/2,z,.06,y-8.5,.06,ink);
      if (i%4===0) box(x+i,8.7,z,.16,.2,.16,gold);
      if (i%3===0 && Math.abs(i)<=24) beam(x,16,x+i,8.5,z,.065,ink);
    }
  }
  for (let i=firstStone;i<parts.length;i++) parts[i][0].premultiply(bridge);

  // Lower Manhattan wraps around the left side of the river.
  for (let i=0;i<27;i++) {
    const x=-116-rand()*17, z=14-i*5, h=9+rand()*20;
    box(x,h/2-2,z,7,h,5,rand()>.5?0x404164:0x66658a);
    box(x,h-1,z,4,2,3,ink);
    for (let y=1;y<h-4;y+=2) for (let k=-1;k<=1;k++) if(rand()<.4)
      box(x+3.55,y,z+k*1.3,.1,.8,.65,gold);
  }
  // Tapered glass silhouette and spire above the far shore.
  for (let i=0;i<12;i++) {
    const w = 9-i*.38;
    box(-87,1+i*3,-104,w,3.05,w,0x6688a6);
  }
  box(-87,40,-104,.36,12,.36,ink);
  const blocks = new T.InstancedMesh(cube,material,parts.length);
  parts.forEach(([matrix,color],i)=>{blocks.setMatrixAt(i,matrix);blocks.setColorAt(i,color);});
  scene.add(blocks);
  const disc = new T.Mesh(new T.CircleGeometry(7,48),new T.MeshBasicMaterial({color:0xfff5cc,fog:false}));
  disc.position.set(-94,31,-78);
  scene.add(disc);
  let width = 0, height = 0;
  function draw(z: number, x: number, yaw: number, tilt: number, photo = false) {
    if (photo) {
      // Overscan the 5:4 viewfinder so the player can pan before cropping.
      renderer.setDrawingBufferSize(1600, 900, 1);
      camera.aspect = 16 / 9;
    } else if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    }
    // Stay at eye level on the stairs and turn only past the warehouses.
    // Compose for the print's aspect ratio regardless of the phone orientation.
    const stairs = T.MathUtils.smoothstep(z, 9, 17);
    const turn = 1 - T.MathUtils.smoothstep(z, -.2, 4.8);
    const landscape = T.MathUtils.smoothstep(photo ? 5 / 4 : camera.aspect, .55, 1.75);
    camera.fov = 64 - 18 * turn * landscape;
    camera.updateProjectionMatrix();
    camera.position.set(x, 1.7 - Math.max(0, z - 9.2) * .5, z);
    camera.rotation.set(tilt + .12 + .29 * stairs, yaw + turn * (1.17 - .34 * landscape), 0, 'YXZ');
    disc.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera);
  }
  return {
    draw,
    // Read the final exposure immediately, before releasing the WebGL context.
    photograph(z: number, x: number, yaw: number, tilt: number) {
      if (context.isContextLost()) return;
      draw(z, x, yaw, tilt, true);
      if (!context.isContextLost()) return canvas.toDataURL('image/jpeg', .95);
    },
    dispose() {
      background.dispose();
      blocks.dispose(); cube.dispose(); material.dispose();
      disc.geometry.dispose(); disc.material.dispose(); renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
