# 3D Viewer

A lightweight 3D model viewer for desktop (Linux) and Android, built with
Tauri, Preact and three.js. Open `.glb`, `.gltf` or `.fbx` models by
drag & drop, from the file dialog, straight from the command line or
through Android "Open with", inspect their animations and export them.

<img width="800" height="600" alt="image" src="https://github.com/user-attachments/assets/0bf34669-9f13-448a-8850-c9288d36ab6d" />



## Features

### Opening models

- **Supported formats:** `.glb`, `.gltf` and `.fbx`.
- **Drag & drop** — drop a file anywhere in the window. Inside Tauri the
  native drag & drop API is used (reliable on WebKitGTK/Linux and provides
  absolute file paths); in the browser a regular HTML5 drop is handled.
- **Open button** — native file dialog with a format filter.
- **Android "Open with"** — the app registers as a handler for `.glb`,
  `.gltf` and `.fbx`; picked files are imported and opened automatically
  (see Android file associations below).
- **Command line** (desktop) — `viewer3d /path/to/model.fbx`. If the app is
  already running, the file is forwarded to the running window instead of
  starting a second instance (single-instance mode). A positional argument
  is the model path; the optional `--screenshot` flag saves a JPG next to
  the model (see Screenshots).
- **FBX normalization** — FBX files are converted to binary GLB in memory
  (via `FBXLoader` + `GLTFExporter`) before rendering, so animations and
  materials travel through one pipeline. Textures referenced by broken
  absolute paths (a common FBX artifact) are dropped automatically;
  the material keeps its base color.
- **Empty scene by default** — no bundled demo models; the app starts clean.
  A hint in the panel explains how to load a model.

### Animations

- All animation clips of the model are listed in the control panel; click
  to play one, the first clip autoplays after loading.
- **Inline renaming** — click the pencil icon next to a clip, edit the name
  live (`Enter` applies, `Esc` reverts). Renamed clips keep their new names
  in GLB/glTF exports.
- **Export selection** — a checkbox next to every clip (and a select-all
  checkbox in the section header) controls which clips are written to the
  exported file. Geometry-only formats (OBJ/STL/PLY/USDZ) cannot store
  animations at all.

### Scene

- **Light / dark background** — switches the scene background, the floor
  grid colors and the UI panel (Breeze light/dark palettes).
- **Mesh (wireframe)** — renders the model as a wireframe instead of shaded
  surfaces.
- **Plane** — shows/hides the floor grid.
- **Auto-fit** — every model is scaled to a predictable size, centered on
  the grid and framed by the camera on load; orbiting/zooming via mouse.
- **Session restore** — the last model (opened from disk), its camera pose
  (position + orbit target, i.e. the exact viewing angle) and all scene
  settings are restored on the next launch (desktop; Android does not
  restore models, because the imported copies live in the app cache).
  Files that were deleted since are skipped gracefully.

### Export & screenshots

- **Export formats:** GLB, glTF (JSON), OBJ, STL, PLY, USDZ — via the format
  dropdown next to the Save button.
- GLB/glTF exports keep **animations** (only the selected clips) and
  **renamed clip titles**; the model is exported in its original size and
  orientation, not the preview framing.
- Saving uses the native dialog in Tauri; a regular download in the browser.
  The UI is blocked with a progress overlay while the export runs.
- **Screenshot button** — saves the current view as a PNG in the original
  window resolution (up to 2x with device pixel ratio).
- **CLI screenshot** — `viewer3d /path/to/model.glb --screenshot` saves a
  JPG named after the model (`<model>.jpg`) right next to it, without any
  interaction.

### UI

- Styled after **Breeze**, the KDE Plasma theme (buttons, dropdowns,
  checkboxes, notifications, scrollbars), with light/dark variants.
- **Desktop** — the controls float as a compact card in the top-left corner.
- **Mobile (Android)** — the control panel docks to the bottom edge as a
  draggable sheet: by default at most a third of the screen is visible,
  swiping up expands it to the full height (with scrolling for longer
  content), swiping down returns it to the peeked state; the sheet follows
  the finger 1:1 and snaps by gesture speed.
- Splash screen with the app logo and a spinner while the UI loads.
- Error notifications (e.g. a broken FBX file) are shown in the window;
  the app keeps running.

### Similar projects

- [F3D](https://f3d.app/) — a fast, minimal open-source 3D viewer for the
  command line and desktop (Windows/macOS/Linux), supporting many formats
  via VTK.
- [MeshLab](https://www.meshlab.net/) — open-source system for processing
  and editing 3D meshes, also usable as a viewer.
- [Blender](https://www.blender.org/) — the full open-source 3D creation
  suite; heavier, but covers viewing, animation and exporting.
- [Online 3D Viewer](https://3dviewer.net/) — free browser-based viewer for
  glTF/GLB, OBJ, STL, PLY, 3DS and more ([source](https://github.com/kovacsv/Online3DViewer)).
- [glTF Viewer](https://gltf-viewer.donmccurdy.com/) — a simple web viewer
  for glTF/GLB built on three.js ([source](https://github.com/donmccurdy/three-gltf-viewer)).
- [<model-viewer>](https://modelviewer.dev/) — Google's web component for
  rendering 3D models on the web with AR support.
- [Microsoft 3D Viewer](https://apps.microsoft.com/detail/9nblggh42ths) —
  the classic Windows 3D viewer for GLB/glTF, FBX, OBJ and STL (no longer
  updated, but still a well-known reference).

## Development

Everything runs in Docker — no local Rust or Node installation is required.
Prerequisites: Docker + Docker Compose; the desktop window uses the host's
X11 or Wayland session (the `$XAUTHORITY` cookie is mounted automatically).

Start the dev environment — one container runs `cargo tauri dev`, which also
starts the Vite dev server on `http://localhost:1420` (hot reload):

```sh
docker compose up
```

The container renders with software WebGL unless the host GPU is passed
through. `make dev` adds the GPU override automatically when
`/dev/dri/renderD128` exists; otherwise enable it by hand:

```sh
docker compose -f docker-compose.yaml -f docker-compose.gpu.yaml up
```

All heavier steps go through the `Makefile` (also inside Docker):

| Target | What it does                                        |
| ------ | --------------------------------------------------- |
| `make dev`       | dev environment with GPU passthrough (when `/dev/dri` exists) |
| `make web`       | build the web bundle (`viewer3d/dist`)                        |
| `make check`     | type-check the frontend and the Rust code                     |
| `make bundle`    | every Linux bundle: AppImage, deb, rpm, pacman                |
| `make android` / `make android-release` | debug APK / signed release APK + AAB   |
| `make release` / `make upload` | build everything / attach artifacts to a GitHub release |
| `make clean` / `make distclean` | remove build artifacts / also the images       |

### Android

The image ships the whole Android toolchain — JDK 21, Android SDK (platform
`android-37.2`, build-tools `37.0.0`), NDK `29.0.13846066` and the four Rust
targets (`aarch64`, `armv7`, `i686`, `x86_64-linux-android`); `ANDROID_HOME`,
`NDK_HOME`, `JAVA_HOME` are already set. The Gradle project is committed under
`src-tauri/gen/android` (customized — see below), so build a debug APK with:

```sh
docker compose run --rm viewer3d cargo tauri android init
make android
```

For `cargo tauri android dev` the container shares the host network and
reuses the host's adb server — start it (`adb start-server`) and authorize
the device there.

### Android file associations

The committed `gen/android` project registers the app as an "Open with"
target for `.glb`, `.gltf` and `.fbx`. When such a file is opened,
`MainActivity` copies it into the app cache and hands the path to the
frontend through the `ModelFileBridge` JS interface. `tauri android init`
keeps existing files — commit changes to `gen/android` afterwards.

### Android release

`make android-release` builds for every ABI (`aarch64`, `armv7`, `i686`,
`x86_64`) into one universal APK plus an AAB. Signing is configured in
`gen/android/app/build.gradle.kts` but reads values from the git-ignored
`gen/android/keystore.properties` or from environment variables
(`ANDROID_KEYSTORE_FILE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`). Generate a keystore with `keytool -genkeypair` into
`gen/android/release.keystore` (git-ignored); without passwords the packages
are built unsigned and cannot be installed directly.

Launcher icons are regenerated with
`docker compose run --rm viewer3d cargo tauri icon src-tauri/icons/icon.svg`
— this refreshes the desktop icons, the Android mipmaps (including the
adaptive icon in `mipmap-anydpi-v26`) and the iOS assets.



## Download

Prebuilt bundles are available on the
[releases page](https://github.com/DegnerAlex/3DViewer/releases): Linux
packages (AppImage, deb, rpm, pacman) plus the signed universal Android
APK and AAB.

## Libraries

### Frontend (TypeScript)

- [three.js](https://threejs.org/) — WebGL rendering, loaders (GLTF/FBX) and
  exporters (GLTF/OBJ/STL/PLY/USDZ)
- [Preact](https://preactjs.com/) — UI framework
- [Bulma](https://bulma.io/) +
  [react-bulma-components](https://react-bulma-components.js.org/) — UI styling
  and widgets, re-themed to Breeze (KDE Plasma) in `src/App.scss`
- [react-icons](https://react-icons.github.io/react-icons/) — icon set
- [Vite](https://vite.dev/) — bundler/dev server; [TypeScript](https://www.typescriptlang.org/)
- [Sass](https://sass-lang.com/) — styles preprocessor

### Backend (Rust)

- [Tauri](https://tauri.app/) — desktop shell (Rust + system webview);
  plugins: `dialog`, `fs`, `cli`, `single-instance`
- [serde](https://serde.rs/) +
  [serde_json](https://github.com/serde-rs/json) — serialization for the
  Tauri commands and config state
