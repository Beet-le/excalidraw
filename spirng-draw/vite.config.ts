import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Tauri expects a fixed dev server port and does not want Vite to clear logs.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: "localhost",
    watch: {
      // Rust build artifacts lock files (e.g. .pdb on Windows) and crash chokidar.
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    target: "es2020",
  },
  define: {
    "process.env.IS_PREACT": JSON.stringify("false"),
  },
});
