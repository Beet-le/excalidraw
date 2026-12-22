import type { ReactNode } from "react";
import { formatClockTime } from "../lib/whiteboard";

type TopBarProps = {
  fileName: string;
  filePath: string | null;
  isDirty: boolean;
  lastSavedAt: number | null;
  theme: "light" | "dark";
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onToggleTheme: () => void;
};

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    className="tb-icon"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const NewIcon = () => (
  <Icon>
    <path d="M9 1.8H3.6A1.6 1.6 0 0 0 2 3.4v9.2A1.6 1.6 0 0 0 3.6 14.2h8.8a1.6 1.6 0 0 0 1.6-1.6V5.8L9 1.8Z" />
    <path d="M9 1.8v4h5" />
    <path d="M8 7.6v4.6M5.7 9.9h4.6" />
  </Icon>
);

const OpenIcon = () => (
  <Icon>
    <path d="M1.8 4.6A1.4 1.4 0 0 1 3.2 3.2h2.9l1.5 1.6h5.2a1.4 1.4 0 0 1 1.4 1.4v5.6a1.4 1.4 0 0 1-1.4 1.4H3.2a1.4 1.4 0 0 1-1.4-1.4V4.6Z" />
  </Icon>
);

const SaveIcon = () => (
  <Icon>
    <path d="M2.4 2.6h8.2l3 3v7.8H2.4V2.6Z" />
    <path d="M5 2.6v3.2h4.6V2.6" />
    <path d="M4.8 13.4V9.2h6.4v4.2" />
  </Icon>
);

const ExportIcon = () => (
  <Icon>
    <path d="M8 2.2v7.6" />
    <path d="M4.9 6.8 8 9.9l3.1-3.1" />
    <path d="M2.6 13.2h10.8" />
  </Icon>
);

const SunIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1.4v1.4M8 13.2v1.4M1.4 8h1.4M13.2 8h1.4M3.3 3.3l1 1M11.7 11.7l1 1M12.7 3.3l-1 1M4.3 11.7l-1 1" />
  </Icon>
);

const MoonIcon = () => (
  <Icon>
    <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
  </Icon>
);

const BrandMark = () => (
  <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="brand-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e9fbf0" />
        <stop offset="0.4" stopColor="#4ade80" />
        <stop offset="1" stopColor="#16a34a" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#brand-gradient)" />
    <path
      d="M17 41c6-14 12-21 21-21 6 0 10 4 7 9-4 6-13 7-17 10-3 2-4 5-2 8 4 5 15 3 21-3"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export function TopBar({
  fileName,
  filePath,
  isDirty,
  lastSavedAt,
  theme,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onExportPng,
  onExportSvg,
  onToggleTheme,
}: TopBarProps) {
  const statusText = isDirty
    ? "未保存"
    : lastSavedAt
      ? `已保存 ${formatClockTime(lastSavedAt)}`
      : "自动保存";

  return (
    <header className="app-header">
      <div className="brand" title="SpringDraw — 跨平台白板">
        <BrandMark />
        <span className="brand-name">SpringDraw</span>
      </div>

      <div
        className="doc-chip"
        title={filePath ? `${fileName}\n${filePath}` : `${fileName}（尚未保存到文件）`}
      >
        <span
          className={`doc-dot ${isDirty ? "is-dirty" : "is-saved"}`}
          aria-hidden="true"
        />
        <span className="doc-name">{fileName}</span>
        <span className="doc-status">{statusText}</span>
      </div>

      <div className="header-spacer" />

      <nav className="toolbar-group" aria-label="文件操作">
        <button
          type="button"
          className="tb-btn"
          onClick={onNew}
          title="新建白板 (Ctrl+N)"
        >
          <NewIcon />
          <span>新建</span>
        </button>
        <button
          type="button"
          className="tb-btn"
          onClick={onOpen}
          title="打开 .springdraw 白板文件 (Ctrl+O)"
        >
          <OpenIcon />
          <span>打开</span>
        </button>
        <button
          type="button"
          className="tb-btn tb-btn--primary"
          onClick={onSave}
          title="保存到文件 (Ctrl+S)"
        >
          <SaveIcon />
          <span>保存</span>
        </button>
        <button
          type="button"
          className="tb-btn"
          onClick={onSaveAs}
          title="另存为新文件 (Ctrl+Shift+S)"
        >
          <span>另存为</span>
        </button>
      </nav>

      <span className="header-divider" aria-hidden="true" />

      <nav className="toolbar-group" aria-label="导出">
        <button
          type="button"
          className="tb-btn"
          onClick={onExportPng}
          title="导出为 PNG 图片（内嵌可再次打开的白板数据）"
        >
          <ExportIcon />
          <span>PNG</span>
        </button>
        <button
          type="button"
          className="tb-btn"
          onClick={onExportSvg}
          title="导出为 SVG 矢量图（内嵌可再次打开的白板数据）"
        >
          <ExportIcon />
          <span>SVG</span>
        </button>
      </nav>

      <button
        type="button"
        className="tb-btn tb-btn--icon"
        onClick={onToggleTheme}
        title={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
        aria-label={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </button>
    </header>
  );
}
