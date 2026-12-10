# Copyright 2026 Alex Degner (alex@ergofox.me)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

# 3D Viewer — build commands. Everything runs in Docker (docker-compose.yaml):
# `frontend` provides node/pnpm, `viewer3d` provides cargo, the Tauri CLI and
# the GTK/WebKit libraries.

COMPOSE  := docker compose
FRONTEND := $(COMPOSE) run --rm --no-deps frontend sh -c
VIEWER   := $(COMPOSE) run --rm --no-deps --entrypoint "" viewer3d

# Mount the host GPU when a render node exists (see docker-compose.gpu.yaml).
GPU := $(shell [ -e /dev/dri/renderD128 ] && echo "-f docker-compose.gpu.yaml")

# App version from the Tauri config; override with VERSION=x.y.z.
VERSION ?= $(shell grep -m1 '"version"' viewer3d/src-tauri/tauri.conf.json | cut -d'"' -f4)

# Every bundle format supported on Linux.
BUNDLES := appimage,deb,rpm,pacman

# Existing bundle files, collected into a bash array because names may
# contain spaces (product name "Viewer 3D"). Linux bundles and the Android
# APK/AAB are both attached to the release.
BUNDLE_DIR  := viewer3d/src-tauri/target/release/bundle
ANDROID_DIR := viewer3d/src-tauri/gen/android/app/build/outputs
COLLECT    = files=(); for f in $(BUNDLE_DIR)/appimage/*.AppImage $(BUNDLE_DIR)/deb/*.deb \
             $(BUNDLE_DIR)/rpm/*.rpm $(BUNDLE_DIR)/pacman/*.tar.gz $(BUNDLE_DIR)/pacman/PKGBUILD \
             $(BUNDLE_DIR)/pacman/.SRCINFO \
             $(ANDROID_DIR)/apk/universal/release/*.apk \
             $(ANDROID_DIR)/bundle/universalRelease/*.aab; do \
             if [ -e "$$f" ]; then files+=("$$f"); fi; done; \
             [ -n "$${files[0]:-}" ] || { echo "No bundles in $(BUNDLE_DIR) or $(ANDROID_DIR)"; exit 1; };

.DEFAULT_GOAL := help
.PHONY: help dev frontend check clean distclean bundle appimage android android-release release upload

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

dev: ## Run the app in dev mode (watch frontend + Rust)
	$(COMPOSE) -f docker-compose.yaml $(GPU) up

frontend: ## Build the web bundle (viewer3d/dist)
	$(FRONTEND) "pnpm install --frozen-lockfile && pnpm exec tsc --noEmit && pnpm exec vite build"

check: ## Type-check the frontend and the Rust code
	$(FRONTEND) "pnpm install --frozen-lockfile && pnpm exec tsc --noEmit"
	$(VIEWER) sh -c "cd /srv/src-tauri && cargo check -j 2"

clean: ## Remove build artifacts and stop containers
	$(VIEWER) rm -rf /srv/dist /srv/src-tauri/target/debug /srv/src-tauri/target/release
	$(COMPOSE) run --rm --no-deps frontend rm -rf /srv/node_modules
	$(COMPOSE) down --remove-orphans

distclean: ## clean + remove the built images
	$(MAKE) clean
	$(COMPOSE) config --images | xargs -r docker rmi

bundle: ## Build every Linux bundle: AppImage, deb, rpm, pacman
	$(FRONTEND) "pnpm install --frozen-lockfile"
	$(VIEWER) cargo tauri build --bundles $(BUNDLES)

appimage: bundle

android: ## Build the Android debug APK (run `tauri android init` once first)
	$(FRONTEND) "pnpm install --frozen-lockfile"
	$(VIEWER) cargo tauri android build --debug --apk

android-release: ## Build the Android release for every ABI (universal APK + AAB)
	$(FRONTEND) "pnpm install --frozen-lockfile"
	$(VIEWER) cargo tauri android build --target aarch64 armv7 i686 x86_64 --apk --aab

release: bundle android-release ## Create a GitHub release: Linux bundles + APK + AAB
	bash -eu -o pipefail -c '$(COLLECT) gh release create v$(VERSION) "$${files[@]}" --title "Viewer 3D v$(VERSION)" --generate-notes'

upload: ## Upload all bundles (Linux + Android) to an existing GitHub release
	bash -eu -o pipefail -c '$(COLLECT) gh release upload v$(VERSION) "$${files[@]}" --clobber'
