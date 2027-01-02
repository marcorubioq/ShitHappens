import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from '../asset';

export type ModelParts = ReadonlyMap<string, THREE.Mesh>;
let loading: Promise<ModelParts> | undefined;
/** Parsed once and shared by every match; a failed download is tried again. */
export function loadVaivenModel(): Promise<ModelParts> {
  loading ??= new GLTFLoader()
    .loadAsync(asset('/models/vaiven.glb'))
    .then(({ scene }) => {
      const parts = new Map<string, THREE.Mesh>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) parts.set(o.name, o);
      });
      return parts;
    });
  loading.catch(() => {
    loading = undefined;
  });
  return loading;
}
