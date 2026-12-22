import { getCommonBounds } from "@excalidraw/excalidraw";
import type {
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/excalidraw/element/types";
import type {
  AppState,
  BinaryFiles,
  NormalizedZoomValue,
} from "@excalidraw/excalidraw/types";

export const AUTOSAVE_KEY = "springdraw.autosave.v1";
export const THEME_KEY = "springdraw.theme";
const LEGACY_AUTOSAVE_KEY = "spirngdraw.autosave.v1";
export const LEGACY_THEME_KEY = "spirngdraw.theme";
const AUTOSAVE_TYPE = "springdraw-autosave";
const LEGACY_AUTOSAVE_TYPE = "spirngdraw-autosave";
export const UNTITLED_NAME = "未命名白板";
export const SPRINGDRAW_FILE_EXTENSION = ".springdraw";
const LEGACY_FILE_EXTENSION = ".excalidraw";

/**
 * Logical canvas background. Excalidraw applies its own dark-mode color
 * filter when rendering and exporting, so the stored value stays white in
 * both light and dark themes.
 */
export const CANVAS_BACKGROUND = "#ffffff";

/**
 * AppState fields that describe the scene itself (colors, grid, drawing
 * defaults) and are worth persisting between sessions. Viewport, selection,
 * dialogs and transient editor state stay out.
 */
const PERSISTED_APP_STATE_KEYS = [
  "viewBackgroundColor",
  "gridSize",
  "gridStep",
  "gridModeEnabled",
  "objectsSnapModeEnabled",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemFillStyle",
  "currentItemStrokeWidthKey",
  "currentItemStrokeStyle",
  "currentItemRoughness",
  "currentItemOpacity",
  "currentItemRoundness",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemTextAlign",
  "currentItemArrowType",
] as const satisfies readonly (keyof AppState)[];

export type PersistedAppState = Pick<
  AppState,
  (typeof PERSISTED_APP_STATE_KEYS)[number]
>;

export function pickPersistedAppState(
  appState: Partial<AppState>,
): Partial<PersistedAppState> {
  const picked: Record<string, unknown> = {};
  for (const key of PERSISTED_APP_STATE_KEYS) {
    const value = appState[key];
    if (value !== undefined) {
      picked[key] = value;
    }
  }
  return picked as Partial<PersistedAppState>;
}

export type AutosaveSnapshot = {
  type: typeof AUTOSAVE_TYPE;
  version: 1;
  savedAt: number;
  fileName: string;
  filePath: string | null;
  elements: readonly ExcalidrawElement[];
  appState: Partial<PersistedAppState>;
  files: BinaryFiles;
};

export type RestoredAutosave = {
  elements: readonly ExcalidrawElement[];
  appState: Partial<PersistedAppState>;
  files: BinaryFiles;
  fileName: string;
  filePath: string | null;
  savedAt: number;
};

export function readAutosave(): RestoredAutosave | null {
  if (typeof localStorage === "undefined") {
    return null;
  }
  try {
    const raw =
      localStorage.getItem(AUTOSAVE_KEY) ??
      localStorage.getItem(LEGACY_AUTOSAVE_KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw) as Partial<Omit<AutosaveSnapshot, "type">> & {
      type?: string;
    };
    if (
      !data ||
      (data.type !== AUTOSAVE_TYPE && data.type !== LEGACY_AUTOSAVE_TYPE) ||
      !Array.isArray(data.elements)
    ) {
      return null;
    }
    if (data.type === LEGACY_AUTOSAVE_TYPE) {
      try {
        localStorage.setItem(
          AUTOSAVE_KEY,
          JSON.stringify({ ...data, type: AUTOSAVE_TYPE }),
        );
        localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
      } catch {
        // Migration is best-effort; the legacy snapshot is still restored.
      }
    }
    return {
      elements: data.elements as ExcalidrawElement[],
      appState: data.appState ?? {},
      files: data.files ?? {},
      fileName: data.fileName || UNTITLED_NAME,
      filePath: data.filePath ?? null,
      savedAt: typeof data.savedAt === "number" ? data.savedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writeAutosave(
  snapshot: Omit<AutosaveSnapshot, "type" | "version" | "savedAt">,
): number | null {
  try {
    const savedAt = Date.now();
    localStorage.setItem(
      AUTOSAVE_KEY,
      JSON.stringify({
        type: AUTOSAVE_TYPE,
        version: 1,
        savedAt,
        ...snapshot,
      } satisfies AutosaveSnapshot),
    );
    return savedAt;
  } catch {
    // Storage quota exceeded (e.g. many embedded images) — manual save still works.
    return null;
  }
}

export function clearAutosave(): void {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
    localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
  } catch {
    // ignore
  }
}

export function ensureSpringDrawExtension(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(SPRINGDRAW_FILE_EXTENSION)) {
    return name;
  }
  if (lower.endsWith(LEGACY_FILE_EXTENSION)) {
    return `${name.slice(0, -LEGACY_FILE_EXTENSION.length)}${SPRINGDRAW_FILE_EXTENSION}`;
  }
  return `${name}${SPRINGDRAW_FILE_EXTENSION}`;
}

export function stripExtension(name: string): string {
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(0, index) : name;
}

export function formatClockTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Compute viewport (scrollX / scrollY / zoom) that centers and fits the given
 * elements inside a canvas of `width` x `height` CSS pixels.
 */
export function getViewportForElements(
  elements: readonly ExcalidrawElement[],
  width: number,
  height: number,
  padding = 120,
  maxZoom = 1,
): { scrollX: number; scrollY: number; zoom: { value: NormalizedZoomValue } } | null {
  const visible = elements.filter(
    (element): element is NonDeletedExcalidrawElement => !element.isDeleted,
  );
  if (!visible.length || width <= 0 || height <= 0) {
    return null;
  }
  const [minX, minY, maxX, maxY] = getCommonBounds(visible);
  const contentWidth = Math.max(maxX - minX, 1);
  const contentHeight = Math.max(maxY - minY, 1);
  const availableWidth = Math.max(width - padding * 2, 1);
  const availableHeight = Math.max(height - padding * 2, 1);
  const fitted = Math.min(
    availableWidth / contentWidth,
    availableHeight / contentHeight,
  );
  const zoomValue = Math.min(Math.max(fitted, 0.1), maxZoom);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return {
    scrollX: width / 2 / zoomValue - centerX,
    scrollY: height / 2 / zoomValue - centerY,
    zoom: { value: zoomValue as NormalizedZoomValue },
  };
}
