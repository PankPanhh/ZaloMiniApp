import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import federation from "@originjs/vite-plugin-federation";

export default defineConfig({
  root: "./src",
  server: { port: 3001 },
  plugins: [
    react(),
    federation({
      name: "remote_react",
      filename: "remoteEntry.js",
      exposes: {
        "./RemoteReactApp": "./RemoteReactApp.jsx",
      },
      shared: ["react", "react-dom"],
    }),
  ],
});
