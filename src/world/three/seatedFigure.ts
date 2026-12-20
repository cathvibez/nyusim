import * as T from 'three';

// The origin is the surface of the cushion, under the hips. Local +Z is
// forward. Turn the whole lower body for desks facing the chalkboard.
export function seatedFigure(cube: T.BoxGeometry) {
  const root = new T.Group();
  const cloth = new T.MeshLambertMaterial();
  const skin = new T.MeshLambertMaterial();
  const jeans = new T.MeshLambertMaterial({ color:0x40394f });
  const shoes = new T.MeshLambertMaterial({ color:0xf5e6ce });
  const sole = new T.MeshLambertMaterial({ color:0x382f43 });
  const arms = new T.Group();
  root.add(arms);
  function part(parent:T.Group, material:T.Material, x:number,y:number,z:number,w:number,h:number,d:number) {
    const piece = new T.Mesh(cube,material);
    piece.position.set(x,y,z);
    piece.scale.set(w,h,d);
    piece.castShadow=piece.receiveShadow=true;
    parent.add(piece);
    return piece;
  }
  part(root,jeans,0,.075,0,.46,.15,.29);
  part(root,cloth,0,.32,0,.45,.43,.22);
  const sleeves = [-1,1].map(side => {
    const x=side*.135;
    part(root,jeans,x,.09,.22,.19,.16,.48);
    part(root,jeans,x,-.125,.416,.165,.46,.17);
    part(root,shoes,x,-.383,.47,.18,.13,.275);
    part(root,sole,x,-.455,.47,.19,.04,.29);
    const upper = part(arms,cloth,side*.269,.44,.084,.136,.14,.32);
    const lower = part(arms,cloth,side*.26,.4,.33,.128,.117,.32);
    const hand = part(arms,skin,side*.205,.4,.54,.118,.092,.145);
    return {side,upper,lower,hand};
  });
  function dress(shirt:string, complexion:string, lap=false) {
    cloth.color.set(shirt);
    skin.color.set(complexion);
    const y=lap ? .235 : .419;
    for (const {side,upper,lower,hand} of sleeves) {
      upper.position.y=(.58+y)/2;
      upper.rotation.x=Math.atan2(.58-y,.21);
      upper.scale.z=Math.hypot(.58-y,.21)+.045;
      lower.position.set(side*(lap?.196:.252),y,lap?.285:.346);
      lower.rotation.y=-side*(lap?.63:.22);
      hand.position.set(side*(lap?.097:.199),y-.012,lap?.403:.548);
    }
  }
  return {root, dress, sleeves};
}
