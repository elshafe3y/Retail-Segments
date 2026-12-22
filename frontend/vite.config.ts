import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Flask app serves the build output from ../static, so the same
// `python app.py` start command serves the interface.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "../static",
    emptyOutDir: true,
    assetsDir: "assets",
  },
  server: {
    // `npm run dev` talks to the Flask backend on its default port.
    proxy: { "/api": "http://127.0.0.1:5000" },
  },
});
