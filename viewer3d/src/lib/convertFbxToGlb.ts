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

import type { Group, Object3D, Texture } from "three";
import { FileLoader } from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { eachMaterial } from "./materials";

/**
 * Converted GLB blob URLs by source path (query stripped), newest last.
 * Re-opening the same file (session restore, reset + re-drop) skips the
 * FBX parse + GLTF export round-trip.
 */
const glbCache = new Map<string, string>();
const GLB_CACHE_SIZE = 4;

/** Store a blob URL under `key`, evicting (and revoking) the oldest entries. */
function cacheGlb(key: string, url: string): string {
  glbCache.delete(key);
  glbCache.set(key, url);
  while (glbCache.size > GLB_CACHE_SIZE) {
    const oldest = glbCache.keys().next().value;
    if (oldest === undefined) break;
    URL.revokeObjectURL(glbCache.get(oldest)!);
    glbCache.delete(oldest);
  }
  return url;
}

/**
 * Remove texture slots whose image never loaded.
 *
 * FBX files often reference textures by absolute paths from the author's
 * machine (e.g. /Users/.../_textures/foo.png). FBXLoader still creates a
 * Texture for each of them, but the image stays empty — and GLTFExporter
 * then fails with "No valid image data found. Unable to process texture."
 * Nulling those slots lets the export proceed with the material's base
 * color instead.
 */
function stripEmptyTextures(object: Object3D) {
  eachMaterial(object, (material) => {
    let touched = false;
    for (const [slot, value] of Object.entries(material)) {
      const texture = value as Texture | null;
      if (texture?.isTexture && !texture.image) {
        (material as unknown as Record<string, Texture | null>)[slot] = null;
        touched = true;
      }
    }
    if (touched) {
      material.needsUpdate = true;
    }
  });
}

/**
 * Load an .fbx file and convert it to a binary .glb blob in memory.
 *
 * The FBX is fetched as a buffer and parsed explicitly (instead of
 * FBXLoader.loadAsync) so that parse errors — which that helper cannot
 * report, they escape as uncaught exceptions — surface as a normal
 * rejected promise the UI can display.
 *
 * Animations are carried over: FBXLoader's AnimationClips are passed to
 * GLTFExporter, so the resulting GLB keeps every clip.
 *
 * Results are cached by source path (up to 4 entries): the cache owns the
 * returned blob: URL, so callers must not revokeObjectURL it.
 */
export async function convertFbxToGlb(
  url: string,
  onProgress?: (xhr: ProgressEvent) => void,
): Promise<string> {
  // The asset-protocol URLs carry a `?drop=` cache buster (see tauri.ts).
  // Dependent resources (FBX textures) are resolved by string concatenation,
  // so the path must be computed from the URL without the query; the clean
  // path is also the cache key.
  const cleanUrl = url.split("?")[0];

  const cached = glbCache.get(cleanUrl);
  if (cached) return cached;

  // Network errors reject properly through FileLoader.
  const buffer = await new FileLoader()
    .setResponseType("arraybuffer")
    .loadAsync(url, onProgress);

  // Parse errors must be caught here: FBXLoader.loadAsync cannot report them.
  let fbx: Group;
  try {
    const texturePath = cleanUrl.substring(0, cleanUrl.lastIndexOf("/") + 1);
    fbx = new FBXLoader().parse(buffer as ArrayBuffer, texturePath);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse FBX file: ${message}`);
  }

  stripEmptyTextures(fbx);

  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(fbx, {
    binary: true,
    animations: fbx.animations ?? [],
  });

  // The cache owns the blob URL: the viewer must not revoke it.
  return cacheGlb(
    cleanUrl,
    URL.createObjectURL(new Blob([glb as unknown as BlobPart], {
      type: "model/gltf-binary",
    })),
  );
}
