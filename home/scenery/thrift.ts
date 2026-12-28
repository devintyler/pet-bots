// The shapes of the scenery never change, and they are large. Once the graphics has its own copy of one, the page's copy is
// only needed if the graphics loses its memory, and then the area is built anew. So on a phone it is let go.
import type * as THREE from 'three';
import { THRIFT } from '../../draw/ink/index.ts';

export function letGo<M extends THREE.Mesh>(mesh: M): M {
  if (!THRIFT.on) return mesh;
  const g = mesh.geometry;
  g.computeBoundingSphere(); // what is in the picture is told from it, and it cannot be worked out afterwards
  for (const attribute of [...Object.values(g.attributes), g.index] as (THREE.BufferAttribute | null)[])
    attribute?.onUpload(function (this: THREE.BufferAttribute) {
      (this as { array: unknown }).array = null;
    });
  return mesh;
}
