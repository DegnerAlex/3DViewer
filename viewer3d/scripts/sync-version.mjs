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

/**
 * Propagate the version from src-tauri/tauri.conf.json (the single source
 * of truth, and what the tauri bundler names release artifacts after) into
 * package.json and the [package] section of src-tauri/Cargo.toml.
 *
 * Runs before `pnpm dev` / `pnpm build` (see package.json scripts); cargo
 * picks the change up by updating Cargo.lock itself.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const conf = JSON.parse(
  readFileSync(`${root}/src-tauri/tauri.conf.json`, "utf8"),
);
const version = conf.version;
if (!version) {
  throw new Error("src-tauri/tauri.conf.json has no version key");
}

const pkgPath = `${root}/package.json`;
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
if (pkg.version !== version) {
  pkg.version = version;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`package.json: version -> ${version}`);
}

const cargoPath = `${root}/src-tauri/Cargo.toml`;
const cargo = readFileSync(cargoPath, "utf8");
// The first `version = "…"` in the file is the [package] one; dependency
// versions appear further down and must not be touched.
const updated = cargo.replace(/^version = "[^"]*"/m, `version = "${version}"`);
if (updated !== cargo) {
  writeFileSync(cargoPath, updated);
  console.log(`Cargo.toml: version -> ${version}`);
}
