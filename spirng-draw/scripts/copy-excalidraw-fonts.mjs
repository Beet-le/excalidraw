import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "../packages/excalidraw/dist/prod/fonts");
const dest = resolve(root, "public/fonts");

if (!existsSync(src)) {
  console.error(
    `Excalidraw fonts not found at ${src}. Run "pnpm --dir packages/excalidraw build:esm" first.`,
  );
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dirname(dest), { recursive: true });
cpSync(src, dest, { recursive: true });
console.log(`Copied Excalidraw fonts to ${dest}`);
