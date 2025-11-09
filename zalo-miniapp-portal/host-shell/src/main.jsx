import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// when Vite root is ./src the public folder is under src/public — import relatively
import "./public/mock-zmp-sdk.js";
// Tailwind entry
import "./index.css";

createRoot(document.getElementById("root")).render(<App />);
