import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  root: mode === "play" ? path.resolve(__dirname, "play") : __dirname,
  envDir: __dirname,
  publicDir: path.resolve(__dirname, "public"),
  build: mode === "play"
    ? { outDir: path.resolve(__dirname, "dist-play"), emptyOutDir: true }
    : {
      rollupOptions: {
        input: {
          portfolio: path.resolve(__dirname, "index.html"),
          play: path.resolve(__dirname, "play/index.html"),
        },
      },
    },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
