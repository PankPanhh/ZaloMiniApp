import React from "react";

export default function Layout({ children }) {
  return (
    <div style={{ margin: "auto", width: "80%" }}>
      <header style={{ background: "#ddd", padding: 10 }}>
        <h3>Portal Layout Header</h3>
      </header>
      <main style={{ padding: 10 }}>{children}</main>
    </div>
  );
}
