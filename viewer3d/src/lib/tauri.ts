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

import { convertFileSrc } from "@tauri-apps/api/core";

/** True when the frontend runs inside a Tauri webview. */
export function isTauriRuntime(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

/**
 * Android "Open with" bridge, injected by `MainActivity` (see
 * `src-tauri/gen/android`). The activity copies the picked model into the app
 * cache, because the asset protocol cannot read `content://` URIs.
 */
export interface ModelFileBridge {
  /** Absolute path of the last opened model, or null. Consumes the path. */
  takePendingPath(): string | null;
}

/** Window event dispatched by `MainActivity` when a new intent arrives. */
export const ANDROID_OPEN_MODEL_EVENT = "viewer3d://open-model";

/** Android-only file bridge; undefined on desktop and in the browser. */
export function androidFileBridge(): ModelFileBridge | undefined {
  return (window as unknown as { ModelFileBridge?: ModelFileBridge })
    .ModelFileBridge;
}

/** True when running inside the Android app (the bridge is injected there). */
export function isAndroidApp(): boolean {
  return typeof androidFileBridge()?.takePendingPath === "function";
}

/**
 * Asset-protocol URL for a disk path.
 *
 * The query param makes each call a unique URL, so re-opening the same file
 * triggers a reload instead of being served from cache.
 */
export function assetUrl(path: string): string {
  return `${convertFileSrc(path)}?drop=${Date.now()}`;
}
