/**
 * Thin bridge between the React UI and the Tauri (Rust) backend.
 * In a plain browser (e.g. `pnpm dev` opened in Chrome) it falls back to
 * standard web APIs so the UI can still be previewed.
 */

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
    };
  }
}

export type DocumentFile = {
  path: string;
  name: string;
  content: string;
};

export type SavedFile = {
  path: string;
  name: string;
};

export const isTauri = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.__TAURI_INTERNALS__?.invoke === "function";

const invoke = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
  const internals = window.__TAURI_INTERNALS__;
  if (typeof internals?.invoke !== "function") {
    return Promise.reject(new Error("当前不在桌面端运行环境中"));
  }
  return internals.invoke<T>(cmd, args);
};

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function openDocument(): Promise<DocumentFile | null> {
  if (isTauri()) {
    return invoke<DocumentFile | null>("open_document");
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".springdraw,.excalidraw,.json,application/json";
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) {
        resolve(null);
        return;
      }
      resolve({ path: file.name, name: file.name, content: await file.text() });
    });
    input.click();
  });
}

export async function saveDocument(options: {
  path?: string | null;
  content: string;
  suggestedName: string;
  forceDialog?: boolean;
}): Promise<SavedFile | null> {
  const { path, content, suggestedName, forceDialog } = options;
  if (isTauri()) {
    return invoke<SavedFile | null>("save_document", {
      path: forceDialog ? null : (path ?? null),
      content,
      suggestedName,
    });
  }
  downloadBlob(
    new Blob([content], { type: "application/json;charset=utf-8" }),
    suggestedName,
  );
  return { path: suggestedName, name: suggestedName };
}

export async function exportBinaryFile(options: {
  base64: string;
  suggestedName: string;
  filterName: string;
  extensions: string[];
}): Promise<string | null> {
  if (isTauri()) {
    return invoke<string | null>("export_binary_file", {
      dataBase64: options.base64,
      suggestedName: options.suggestedName,
      filterName: options.filterName,
      extensions: options.extensions,
    });
  }
  const mime =
    options.extensions[0] === "svg" ? "image/svg+xml" : "image/png";
  downloadBlob(base64ToBlob(options.base64, mime), options.suggestedName);
  return options.suggestedName;
}

export async function setWindowTitle(title: string): Promise<void> {
  if (!isTauri()) {
    document.title = title;
    return;
  }
  try {
    await invoke("set_window_title", { title });
  } catch {
    // title updates are best-effort only
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("读取数据失败"));
    reader.readAsDataURL(blob);
  });
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}
