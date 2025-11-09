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
    federation({
      remotes: {
        remote_react: "http://localhost:3001/remoteEntry.js",
      },
      shared: ["react", "react-dom"],
    }),
  ],
  resolve: {
    alias: {
      "@": ".",
    },
  },
});
