// Copyright 2026 Alex Degner (alex@ergofox.me)
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { Material, Object3D } from "three";

/**
 * Invoke `fn` for every material attached anywhere in the object tree
 * (multi-material arrays are flattened; a null object is a no-op).
 */
export function eachMaterial(
  object: Object3D | null | undefined,
  fn: (material: Material) => void,
) {
  if (!object) return;
  object.traverse((child) => {
    const material = (child as { material?: Material | Material[] }).material;
    for (const m of material
      ? Array.isArray(material)
        ? material
        : [material]
      : []) {
      fn(m);
    }
  });
}
