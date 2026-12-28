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

import { useEffect, useRef } from "preact/hooks";
import { Button, Heading } from "react-bulma-components";
import {
  FiCamera,
  FiFolder,
  FiGrid,
  FiLayers,
  FiMoon,
  FiRotateCcw,
  FiSun,
} from "react-icons/fi";
import AnimationList from "./AnimationList";
import ExportBar from "./ExportBar";
import {
  SUPPORTED_PATTERN,
  type CustomModel,
} from "../lib/models";
import type { ExportFormat } from "../lib/exportModel";
import { isTauriRuntime } from "../lib/tauri";

interface ControlPanelProps {
  isDark: boolean;
  customModel: CustomModel | null;
  animations: string[];
  activeAnimation: number;
  selectedAnimations: boolean[];
  wireframe: boolean;
  grid: boolean;
  exportFormat: ExportFormat;
  exporting: boolean;
  onOpenDialog: () => void;
  onOpenFile: (file: File) => void;
  onScreenshot: () => void;
  onReset: () => void;
  onBackground: (background: "dark" | "light") => void;
  onWireframeToggle: () => void;
  onGridToggle: () => void;
  onAnimationSelect: (index: number) => void;
  onAnimationToggle: (index: number) => void;
  onToggleAllAnimations: () => void;
  onRename: (index: number, name: string) => void;
  onExportFormat: (format: ExportFormat) => void;
  onExport: () => void;
}

/** Floating panel with all viewer controls. */
export default function ControlPanel({
  isDark,
  customModel,
  animations,
  activeAnimation,
  selectedAnimations,
  wireframe,
  grid,
  exportFormat,
  exporting,
  onOpenDialog,
  onOpenFile,
  onScreenshot,
  onReset,
  onBackground,
  onWireframeToggle,
  onGridToggle,
  onAnimationSelect,
  onAnimationToggle,
  onToggleAllAnimations,
  onRename,
  onExportFormat,
  onExport,
}: ControlPanelProps) {
  /** Hidden file input for the browser fallback of the open button. */
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** The panel element itself (bottom sheet on mobile). */
  const sheetRef = useRef<HTMLDivElement>(null);
  /** Mobile drag handle above the sheet content. */
  const handleRef = useRef<HTMLDivElement>(null);
  /** Re-snap hook for effects outside the drag setup (content changes). */
  const snapRef = useRef<(() => void) | null>(null);

  /**
   * Mobile bottom-sheet behavior (see `.control-panel` in App.scss).
   *
   * Default: at most a third of the screen is visible. Dragging the handle
   * moves the sheet 1:1 with the finger; releasing snaps by gesture
   * velocity — swipe up expands up to the full screen (longer content
   * scrolls), swipe down returns to the initial state.
   */
  useEffect(() => {
    const sheet = sheetRef.current;
    const handle = handleRef.current;
    if (!sheet || !handle) return;

    const media = window.matchMedia("(max-width: 768px)");
    let ty = 0; // current translateY (px); 0 = fully expanded
    let expanded = false;
    let dragging = false;
    let startClientY = 0;
    let startTy = 0;
    let lastClientY = 0;
    let lastTime = 0;
    let velocity = 0; // px/ms, positive = finger moving down

    const viewport = () => window.visualViewport?.height ?? window.innerHeight;

    const metrics = () => {
      const height = Math.min(sheet.offsetHeight, viewport());
      const peek = Math.min(height, viewport() / 3);
      return { height, peek, maxTy: height - peek };
    };

    const setTy = (value: number) => {
      ty = value;
      sheet.style.transform = `translateY(${ty}px)`;
    };

    const snap = () => {
      const { maxTy } = metrics();
      if (maxTy <= 0) expanded = true; // everything fits already
      // Scrolling is only possible while fully expanded (see App.scss).
      sheet.classList.toggle("control-panel--expanded", expanded);
      setTy(expanded ? 0 : maxTy);
    };
    snapRef.current = snap;

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      velocity = 0;
      startClientY = lastClientY = event.clientY;
      lastTime = event.timeStamp;
      startTy = ty;
      sheet.classList.add("control-panel--dragging");
      handle.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const elapsed = event.timeStamp - lastTime;
      if (elapsed > 0) {
        velocity = (event.clientY - lastClientY) / elapsed;
      }
      lastClientY = event.clientY;
      lastTime = event.timeStamp;
      const { maxTy } = metrics();
      // 1:1 tracking: the sheet moves exactly with the finger.
      setTy(
        Math.min(Math.max(startTy + (event.clientY - startClientY), 0), maxTy),
      );
    };

    const endDrag = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      sheet.classList.remove("control-panel--dragging");
      if (handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId);
      }

      const { maxTy } = metrics();
      const travel = lastClientY - startClientY;
      // Velocity wins; distance breaks the tie, and a tap toggles.
      if (velocity < -0.4) expanded = true;
      else if (velocity > 0.4) expanded = false;
      else if (travel < 0) expanded = Math.abs(travel) > maxTy / 2;
      else if (travel > 0) expanded = travel <= maxTy / 2;
      else expanded = ty < maxTy / 2;
      if (maxTy <= 0) expanded = true;
      snap();
    };

    const onResize = () => {
      if (!dragging) snap();
    };

    const onMedia = () => {
      if (media.matches) {
        snap();
      } else {
        // Back to the static desktop card.
        sheet.style.transform = "";
        sheet.classList.remove("control-panel--dragging");
        sheet.classList.remove("control-panel--expanded");
      }
    };

    handle.addEventListener("pointerdown", onPointerDown);
    handle.addEventListener("pointermove", onPointerMove);
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
    window.addEventListener("resize", onResize);
    media.addEventListener("change", onMedia);

    snap();

    return () => {
      snapRef.current = null;
      handle.removeEventListener("pointerdown", onPointerDown);
      handle.removeEventListener("pointermove", onPointerMove);
      handle.removeEventListener("pointerup", endDrag);
      handle.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("resize", onResize);
      media.removeEventListener("change", onMedia);
    };
  }, []);

  // Content changes (model loaded, animations listed) must not leave the
  // sheet stuck at a stale height.
  useEffect(() => {
    snapRef.current?.();
  });

  const handleOpenClick = () => {
    if (isTauriRuntime()) {
      onOpenDialog();
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFilePicked = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = Array.from(input.files ?? []).find((f) =>
      SUPPORTED_PATTERN.test(f.name),
    );
    input.value = ""; // allow re-picking the same file
    if (file) onOpenFile(file);
  };

  return (
    <div ref={sheetRef} className="control-panel p-4">
      {/* Drag handle of the mobile bottom sheet (hidden on desktop) */}
      <div ref={handleRef} className="sheet-handle" aria-hidden="true">
        <div className="sheet-grip" />
      </div>

      {/* Model name, then the action buttons on a row of their own */}
      <Heading
        size={5}
        renderAs="h2"
        subtitle
        title={customModel ? customModel.name : undefined}
        className={`panel-title mb-2 ${
          isDark ? "has-text-grey-light" : "has-text-grey"
        }`}
      >
        {customModel ? customModel.name : "Choose model"}
      </Heading>
      <div className="is-flex mb-4">
        {customModel && (
          <Button
            size="small"
            color="dark"
            className="is-flex-grow-1 mr-2"
            title="Reset scene (unload model, restore defaults)"
            onClick={onReset}
          >
            <FiRotateCcw />
          </Button>
        )}
        <Button
          size="small"
          color="dark"
          className={`is-flex-grow-1${customModel ? " mr-2" : ""}`}
          title="Save screenshot (PNG)"
          onClick={onScreenshot}
        >
          <FiCamera />
        </Button>
        <Button
          size="small"
          color={grid ? "info" : "dark"}
          className="is-flex-grow-1 mr-2"
          title="Show/hide the floor grid"
          onClick={onGridToggle}
        >
          <FiLayers />
        </Button>
        <Button
          size="small"
          color="dark"
          className="is-flex-grow-1"
          title="Open model (.glb, .gltf, .fbx)"
          onClick={handleOpenClick}
        >
          <FiFolder />
        </Button>
      </div>

      {/* Scene settings: background theme + wireframe */}
      <div className="is-flex mb-4">
        <Button
          size="small"
          color={isDark ? "primary" : "dark"}
          className="mr-2 is-flex-grow-1"
          onClick={() => onBackground("dark")}
        >
          <FiMoon className="btn-icon" /> Dark
        </Button>
        <Button
          size="small"
          color={!isDark ? "primary" : "dark"}
          className="is-flex-grow-1"
          onClick={() => onBackground("light")}
        >
          <FiSun className="btn-icon" /> Light
        </Button>
        <Button
          size="small"
          color={wireframe ? "info" : "dark"}
          className="ml-2 is-flex-grow-1"
          onClick={onWireframeToggle}
        >
          <FiGrid className="btn-icon" /> Mesh
        </Button>
      </div>

      {!customModel && (
        <p
          className={`mb-2 is-size-7 ${
            isDark ? "has-text-grey-light" : "has-text-grey"
          }`}
        >
          Open or drop a .glb / .gltf / .fbx file to load it
        </p>
      )}

      {/* Hidden file picker for the browser fallback of the open button */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf,.fbx"
        style="display: none"
        onChange={handleFilePicked}
      />

      <AnimationList
        key={customModel?.url ?? "empty"}
        animations={animations}
        selectedAnimations={selectedAnimations}
        activeAnimation={activeAnimation}
        isDark={isDark}
        onSelect={onAnimationSelect}
        onToggle={onAnimationToggle}
        onToggleAll={onToggleAllAnimations}
        onRename={onRename}
      />

      {customModel && (
        <ExportBar
          exportFormat={exportFormat}
          exporting={exporting}
          onFormatChange={onExportFormat}
          onExport={onExport}
        />
      )}
    </div>
  );
}
