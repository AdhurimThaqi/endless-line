// Wheel nodes of a train model (wheel_00 …) and their radius, so they can roll with the distance.

/** @returns {{ node: THREE.Object3D, radius: number }[]} radius in model units */
export function findWheels(THREE, model) {
  const wheels = [];
  model.traverse((node) => {
    if (!/^wheel/i.test(node.name)) return;
    const box = new THREE.Box3();
    node.traverse((part) => {
      if (!part.geometry) return;
      part.geometry.computeBoundingBox();
      box.union(part.geometry.boundingBox);
    });
    const radius = (box.max.y - box.min.y) / 2;
    if (radius > 0) wheels.push({ node, radius });
  });
  return wheels;
}
