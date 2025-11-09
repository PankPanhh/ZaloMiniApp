import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";
import zaloMiniApp from "zmp-vite-plugin";

export default defineConfig({
  root: "./src",
  server: { port: 5173 },
  plugins: [
    // zaloMiniApp(), // bật nếu bạn có plugin
    react(),
    // Temporarily disable automatic Module Federation remotes in dev to avoid
    // eager fetching of /remoteEntry.js which can cause 404 when the remote
    // dev server isn't ready. We instead dynamically import the remote module
    // directly from the remote dev server URL from the Dashboard page.
    // federation({
    //   remotes: {
    //     remote_react: "http://localhost:3001/remoteEntry.js",
    //   },
    //   shared: ["react", "react-dom"],
    // }),
  ],
  resolve: {
    alias: {
      "@": ".",
    },
  },
});
