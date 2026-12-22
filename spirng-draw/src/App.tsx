import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CaptureUpdateAction,
  Excalidraw,
  MainMenu,
  exportScene,
  getSceneVersion,
  loadFromBlob,
  serializeAsJSON,
  type ExportSceneData,
} from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
  ExcalidrawProps,
  NormalizedZoomValue,
} from "@excalidraw/excalidraw/types";

import { EmptyState } from "./components/EmptyState";
import { TopBar } from "./components/TopBar";
import {
  blobToBase64,
  exportBinaryFile,
  openDocument,
  saveDocument,
  setWindowTitle,
  utf8ToBase64,
} from "./lib/native";
import {
  CANVAS_BACKGROUND,
  LEGACY_THEME_KEY,
  THEME_KEY,
  UNTITLED_NAME,
  ensureSpringDrawExtension,
  getViewportForElements,
  pickPersistedAppState,
  readAutosave,
  stripExtension,
  writeAutosave,
} from "./lib/whiteboard";

type Theme = "light" | "dark";

const AUTOSAVE_DELAY_MS = 700;
const NOTICE_DURATION_MS = 2600;

const UI_OPTIONS: NonNullable<ExcalidrawProps["UIOptions"]> = {
  canvasActions: {
    changeViewBackgroundColor: true,
    clearCanvas: true,
    loadScene: false,
    saveToActiveFile: false,
    saveAsImage: false,
    export: false,
    toggleTheme: null,
  },
};

// Replace Excalidraw's default menu: its "Excalidraw links" section points to
// external sites that are not reachable in an intranet deployment.
const CANVAS_MENU = (
  <MainMenu>
    <MainMenu.DefaultItems.SearchMenu />
    <MainMenu.DefaultItems.Help />
    <MainMenu.DefaultItems.ClearCanvas />
    <MainMenu.Separator />
    <MainMenu.DefaultItems.ChangeCanvasBackground />
  </MainMenu>
);

function readStoredTheme(): Theme | null {
  try {
    const stored =
      window.localStorage.getItem(THEME_KEY) ??
      window.localStorage.getItem(LEGACY_THEME_KEY);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

function getInitialTheme(): Theme {
  const stored = readStoredTheme();
  if (stored) {
    return stored;
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function countVisibleElements(elements: readonly ExcalidrawElement[]): number {
  let count = 0;
  for (const element of elements) {
    if (!element.isDeleted) {
      count += 1;
    }
  }
  return count;
}

function collectUsedFiles(
  elements: readonly ExcalidrawElement[],
  files: BinaryFiles,
): BinaryFiles {
  const used: BinaryFiles = {};
  for (const element of elements) {
    if (element.isDeleted || element.type !== "image") {
      continue;
    }
    const fileId = element.fileId;
    if (fileId && files[fileId]) {
      used[fileId] = files[fileId];
    }
  }
  return used;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function App() {
  const [boot] = useState(() => ({
    restored: readAutosave(),
    theme: getInitialTheme(),
  }));

  const [theme, setTheme] = useState<Theme>(boot.theme);
  const [fileName, setFileName] = useState(
    boot.restored?.fileName ?? UNTITLED_NAME,
  );
  const [filePath, setFilePath] = useState<string | null>(
    boot.restored?.filePath ?? null,
  );
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(
    boot.restored?.savedAt ? boot.restored.savedAt : null,
  );
  const [visibleElementCount, setVisibleElementCount] = useState(() =>
    countVisibleElements(boot.restored?.elements ?? []),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<{
    elements: readonly ExcalidrawElement[];
    appState: AppState | null;
    files: BinaryFiles;
  }>({
    elements: boot.restored?.elements ?? [],
    appState: null,
    files: boot.restored?.files ?? {},
  });
  const lastSceneVersionRef = useRef<number | null>(null);
  const lastPersistedStateRef = useRef<string | null>(null);
  const dirtyGuardUntilRef = useRef(0);
  const autosaveTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);
  const metaRef = useRef({ fileName, filePath, theme });

  isDirtyRef.current = isDirty;
  metaRef.current = { fileName, filePath, theme };

  const initialData = useMemo<ExcalidrawInitialDataState>(() => {
    const restored = boot.restored;
    const defaultBackground = CANVAS_BACKGROUND;
    if (!restored) {
      return {
        elements: [],
        appState: { viewBackgroundColor: defaultBackground },
        scrollToContent: false,
      };
    }
    return {
      elements: restored.elements,
      appState: {
        ...restored.appState,
        viewBackgroundColor:
          restored.appState.viewBackgroundColor ?? defaultBackground,
      },
      files: restored.files,
      scrollToContent: restored.elements.some((element) => !element.isDeleted),
    };
  }, [boot]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, NOTICE_DURATION_MS);
  }, []);

  const cancelScheduledAutosave = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const flushAutosave = useCallback(() => {
    const { elements, appState, files } = sceneRef.current;
    if (!appState) {
      return;
    }
    const savedAt = writeAutosave({
      fileName: metaRef.current.fileName,
      filePath: metaRef.current.filePath,
      elements,
      appState: pickPersistedAppState(appState),
      files: collectUsedFiles(elements, files),
    });
    if (savedAt) {
      setLastSavedAt(savedAt);
    }
  }, []);

  const scheduleAutosave = useCallback(() => {
    cancelScheduledAutosave();
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      flushAutosave();
    }, AUTOSAVE_DELAY_MS);
  }, [cancelScheduledAutosave, flushAutosave]);

  const handleChange = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles,
    ) => {
      sceneRef.current = { elements, appState, files };

      const persistedJson = JSON.stringify(pickPersistedAppState(appState));
      const appStateChanged =
        lastPersistedStateRef.current !== null &&
        lastPersistedStateRef.current !== persistedJson;
      lastPersistedStateRef.current = persistedJson;

      const sceneVersion = getSceneVersion(elements);
      const previousVersion = lastSceneVersionRef.current;
      const sceneChanged =
        previousVersion !== null && previousVersion !== sceneVersion;
      lastSceneVersionRef.current = sceneVersion;

      if (sceneChanged) {
        setVisibleElementCount(countVisibleElements(elements));
        if (Date.now() >= dirtyGuardUntilRef.current) {
          setIsDirty(true);
        }
        scheduleAutosave();
      } else if (appStateChanged) {
        scheduleAutosave();
      }
    },
    [scheduleAutosave],
  );

  const handleApiReady = useCallback(
    (api: ExcalidrawImperativeAPI | null) => {
      apiRef.current = api;
    },
    [],
  );

  const handleMount = useCallback(() => {
    setIsReady(true);
  }, []);

  const getCanvasSize = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      return { width: rect.width, height: rect.height };
    }
    return {
      width: window.innerWidth,
      height: Math.max(window.innerHeight - 48, 200),
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    const nextTheme: Theme =
      metaRef.current.theme === "dark" ? "light" : "dark";
    // Excalidraw inverts canvas colors through its own dark-mode filter, so the
    // stored background stays untouched and follows the theme automatically.
    metaRef.current = { ...metaRef.current, theme: nextTheme };
    setTheme(nextTheme);
  }, []);

  const handleNew = useCallback(() => {
    if (
      isDirtyRef.current &&
      !window.confirm("当前白板有未保存的修改，确定要新建空白白板吗？")
    ) {
      return;
    }
    const api = apiRef.current;
    metaRef.current = {
      ...metaRef.current,
      fileName: UNTITLED_NAME,
      filePath: null,
    };
    cancelScheduledAutosave();
    lastSceneVersionRef.current = 0;
    lastPersistedStateRef.current = null;
    dirtyGuardUntilRef.current = Date.now() + 500;

    setFileName(UNTITLED_NAME);
    setFilePath(null);
    setIsDirty(false);
    setLastSavedAt(null);
    setVisibleElementCount(0);

    if (api) {
      api.resetScene();
      api.updateScene({
        elements: [],
        appState: {
          viewBackgroundColor: CANVAS_BACKGROUND,
          scrollX: 0,
          scrollY: 0,
          zoom: { value: 1 as NormalizedZoomValue },
          selectedElementIds: {},
          selectedGroupIds: {},
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    }
    showNotice("已新建空白白板");
  }, [cancelScheduledAutosave, showNotice]);

  const handleOpen = useCallback(async () => {
    if (
      isDirtyRef.current &&
      !window.confirm("当前白板有未保存的修改，确定要打开其他白板文件吗？")
    ) {
      return;
    }
    let file;
    try {
      file = await openDocument();
    } catch (error) {
      showNotice(`打开失败：${describeError(error)}`);
      return;
    }
    if (!file) {
      return;
    }
    const api = apiRef.current;
    if (!api) {
      return;
    }
    try {
      const blob = new Blob([file.content], { type: "application/json" });
      const scene = await loadFromBlob(blob, null, null);
      const elements = scene.elements as readonly ExcalidrawElement[];
      const files = (scene.files ?? {}) as BinaryFiles;
      const savedAppState = pickPersistedAppState(scene.appState);
      const { width, height } = getCanvasSize();
      const viewport = getViewportForElements(elements, width, height, 120, 1);

      cancelScheduledAutosave();
      metaRef.current = {
        ...metaRef.current,
        fileName: file.name,
        filePath: file.path,
      };
      lastSceneVersionRef.current = getSceneVersion(elements);
      lastPersistedStateRef.current = null;
      dirtyGuardUntilRef.current = Date.now() + 600;

      const appStateUpdate: Partial<AppState> = {
        ...savedAppState,
        viewBackgroundColor:
          savedAppState.viewBackgroundColor ?? CANVAS_BACKGROUND,
        ...(viewport ?? {}),
        selectedElementIds: {},
        selectedGroupIds: {},
      };
      api.resetScene();
      api.updateScene({
        elements,
        appState: appStateUpdate as AppState,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      const fileList = Object.values(files);
      if (fileList.length > 0) {
        api.addFiles(fileList);
      }

      setFileName(file.name);
      setFilePath(file.path);
      setIsDirty(false);
      setLastSavedAt(null);
      setVisibleElementCount(countVisibleElements(elements));
      showNotice(`已打开 ${file.name}`);
      scheduleAutosave();
    } catch (error) {
      showNotice(`打开失败：${describeError(error)}`);
    }
  }, [
    cancelScheduledAutosave,
    getCanvasSize,
    scheduleAutosave,
    showNotice,
  ]);

  const handleSave = useCallback(
    async (saveAs = false) => {
      const api = apiRef.current;
      if (!api) {
        return;
      }
      const { fileName: currentName, filePath: currentPath } = metaRef.current;
      const content = serializeAsJSON(
        api.getSceneElements(),
        api.getAppState(),
        api.getFiles(),
        "local",
      );
      try {
        const saved = await saveDocument({
          path: currentPath,
          content,
          suggestedName: ensureSpringDrawExtension(currentName),
          forceDialog: saveAs,
        });
        if (!saved) {
          return;
        }
        cancelScheduledAutosave();
        metaRef.current = {
          ...metaRef.current,
          fileName: saved.name,
          filePath: saved.path,
        };
        setFileName(saved.name);
        setFilePath(saved.path);
        setIsDirty(false);

        const elements = api.getSceneElements();
        const savedAt = writeAutosave({
          fileName: saved.name,
          filePath: saved.path,
          elements,
          appState: pickPersistedAppState(api.getAppState()),
          files: collectUsedFiles(elements, api.getFiles()),
        });
        if (savedAt) {
          setLastSavedAt(savedAt);
        }
        showNotice(saveAs ? `已另存为 ${saved.name}` : `已保存 ${saved.name}`);
      } catch (error) {
        showNotice(`保存失败：${describeError(error)}`);
      }
    },
    [cancelScheduledAutosave, showNotice],
  );

  const handleExport = useCallback(
    async (type: "png" | "svg") => {
      const api = apiRef.current;
      if (!api) {
        return;
      }
      try {
        const elements = api.getSceneElements();
        if (elements.length === 0) {
          showNotice("画布为空，没有可导出的内容");
          return;
        }
        const apiState = api.getAppState();
        const files = api.getFiles();
        const baseName = stripExtension(metaRef.current.fileName) || UNTITLED_NAME;
        const data: ExportSceneData = {
          elements,
          appState: apiState as unknown as ExportSceneData["appState"],
          files,
        };
        const baseConfig = {
          theme: apiState.exportWithDarkMode
            ? ("dark" as const)
            : ("light" as const),
          canvasBackgroundColor: apiState.exportBackground
            ? apiState.viewBackgroundColor
            : (false as const),
          scale: apiState.exportScale || 1,
          padding: 24,
          frames: apiState.frameRendering.enabled
            ? apiState.frameRendering
            : { name: false, outline: false, clip: false },
          embedScene: true,
        };

        if (type === "png") {
          const blob = await exportScene({
            type: "png",
            data,
            config: baseConfig,
          });
          const base64 = await blobToBase64(blob);
          const savedPath = await exportBinaryFile({
            base64,
            suggestedName: `${baseName}.png`,
            filterName: "PNG 图片",
            extensions: ["png"],
          });
          if (savedPath) {
            showNotice(`已导出 PNG：${savedPath}`);
          }
        } else {
          const svg = await exportScene({
            type: "svg",
            data,
            config: baseConfig,
          });
          const markup = svg.outerHTML.replace(/&nbsp;/g, "&#160;");
          const base64 = utf8ToBase64(markup);
          const savedPath = await exportBinaryFile({
            base64,
            suggestedName: `${baseName}.svg`,
            filterName: "SVG 矢量图",
            extensions: ["svg"],
          });
          if (savedPath) {
            showNotice(`已导出 SVG：${savedPath}`);
          }
        }
      } catch (error) {
        showNotice(`导出失败：${describeError(error)}`);
      }
    },
    [showNotice],
  );

  const handleOpenClick = useCallback(() => {
    void handleOpen();
  }, [handleOpen]);
  const handleSaveClick = useCallback(() => {
    void handleSave(false);
  }, [handleSave]);
  const handleSaveAsClick = useCallback(() => {
    void handleSave(true);
  }, [handleSave]);
  const handleExportPng = useCallback(() => {
    void handleExport("png");
  }, [handleExport]);
  const handleExportSvg = useCallback(() => {
    void handleExport("svg");
  }, [handleExport]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
      window.localStorage.removeItem(LEGACY_THEME_KEY);
    } catch {
      // ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    void setWindowTitle(`${isDirty ? "● " : ""}${fileName} - SpringDraw`);
  }, [fileName, isDirty]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod || event.altKey || event.repeat) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        event.stopPropagation();
        void handleSave(event.shiftKey);
      } else if (key === "o") {
        event.preventDefault();
        event.stopPropagation();
        void handleOpen();
      } else if (key === "n") {
        event.preventDefault();
        event.stopPropagation();
        handleNew();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [handleNew, handleOpen, handleSave]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="app">
      <TopBar
        fileName={fileName}
        filePath={filePath}
        isDirty={isDirty}
        lastSavedAt={lastSavedAt}
        theme={theme}
        onNew={handleNew}
        onOpen={handleOpenClick}
        onSave={handleSaveClick}
        onSaveAs={handleSaveAsClick}
        onExportPng={handleExportPng}
        onExportSvg={handleExportSvg}
        onToggleTheme={handleToggleTheme}
      />
      <div className="app-canvas" ref={canvasRef}>
        <div className={`excalidraw-host${isReady ? " is-ready" : ""}`}>
          <Excalidraw
            onExcalidrawAPI={handleApiReady}
            onMount={handleMount}
            initialData={initialData}
            onChange={handleChange}
            theme={theme}
            langCode="zh-CN"
            name={fileName}
            UIOptions={UI_OPTIONS}
          >
            {CANVAS_MENU}
          </Excalidraw>
        </div>
        {isReady && visibleElementCount === 0 ? (
          <EmptyState onOpen={handleOpenClick} />
        ) : null}
        {notice ? (
          <div className="toast" role="status">
            {notice}
          </div>
        ) : null}
      </div>
    </div>
  );
}
