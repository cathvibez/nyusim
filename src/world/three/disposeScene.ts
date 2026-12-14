import * as THREE from 'three';

/** Free the resources owned by one view, keeping the shared WebGL renderer alive. */
export function disposeScene(scene: THREE.Scene) {
  const materials = new Set<THREE.Material>();
  scene.traverse(object => {
    if (object instanceof THREE.DirectionalLight) object.shadow.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.Mesh || object instanceof THREE.Sprite || object instanceof THREE.Points) {
      if (!(object instanceof THREE.Sprite)) object.geometry.dispose();
      materials.add(object.material);
    }
  });
  for (const material of materials) {
    if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
    if ('emissiveMap' in material && material.emissiveMap instanceof THREE.Texture) material.emissiveMap.dispose();
    material.dispose();
  }
}
