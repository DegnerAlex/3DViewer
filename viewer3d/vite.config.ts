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

import { existsSync } from "node:fs";
import { defineConfig } from "vite";

// Inotify events are unreliable through the Docker bind mount (edits were
// sometimes missed, serving stale modules) — poll the filesystem instead,
// but only when vite itself runs inside the container.
const inContainer = existsSync("/.dockerenv");

// react* imports (including the ones inside react-bulma-components and
// react-icons) are resolved to the Preact compat layer.
const aliases = {
    "react-dom/client": "preact/compat/client",
    "react-dom": "preact/compat",
    "react/jsx-dev-runtime": "preact/compat/jsx-dev-runtime",
    "react/jsx-runtime": "preact/compat/jsx-runtime",
    react: "preact/compat",
};

// Vite options tailored for Tauri development and only applied in `tauri dev`
// or `tauri build`:
//
// 1. prevent Vite from obscuring rust errors
// 2. tauri expects a fixed port, fail if that port is not available
export default defineConfig({
    base: "./",
    resolve: {
        alias: aliases,
    },
    clearScreen: false,
    css: {
        preprocessorOptions: {
            scss: {
                // Bulma 1.0.4 still uses the legacy Sass if() syntax.
                silenceDeprecations: ['if-function'],
            },
        },
    },
    server: {
        port: 1420,
        strictPort: true,
        watch: {
            ignored: ["**/src-tauri/**"],
            usePolling: inContainer,
            interval: 300,
        },
    },
});
