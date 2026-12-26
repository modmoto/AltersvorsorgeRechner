import { defineConfig } from "vite";

export default defineConfig({ build: { rollupOptions: { input: ["index.html", "imprint.html", "privacy.html"] } } });
