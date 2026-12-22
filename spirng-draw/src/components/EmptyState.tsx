type EmptyStateProps = {
  onOpen: () => void;
};

const shortcuts: Array<[string, string]> = [
  ["R", "矩形"],
  ["D", "菱形"],
  ["O", "椭圆"],
  ["A", "箭头"],
  ["T", "文字"],
  ["P", "自由绘制"],
  ["E", "橡皮擦"],
  ["空格 + 拖动", "平移画布"],
];

export function EmptyState({ onOpen }: EmptyStateProps) {
  return (
    <div className="empty-state" aria-hidden={false}>
      <svg className="empty-state__mark" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="empty-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e9fbf0" />
            <stop offset="0.4" stopColor="#4ade80" />
            <stop offset="1" stopColor="#16a34a" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#empty-gradient)" />
        <path
          d="M17 41c6-14 12-21 21-21 6 0 10 4 7 9-4 6-13 7-17 10-3 2-4 5-2 8 4 5 15 3 21-3"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <h1 className="empty-state__title">SpringDraw</h1>
      <p className="empty-state__subtitle">
        跨平台手绘风白板 · 自动保存到本地 · 支持导出 PNG / SVG
      </p>

      <div className="empty-state__actions">
        <button type="button" className="empty-state__btn" onClick={onOpen}>
          打开白板文件
          <kbd>Ctrl+O</kbd>
        </button>
      </div>

      <div className="empty-state__hints">
        {shortcuts.map(([key, label]) => (
          <span className="empty-state__hint" key={key}>
            <kbd>{key}</kbd>
            {label}
          </span>
        ))}
      </div>
      <p className="empty-state__tip">
        点击左侧工具栏选择图形，或直接按快捷键开始绘制；按 <kbd>?</kbd>{" "}
        查看全部帮助
      </p>
    </div>
  );
}
