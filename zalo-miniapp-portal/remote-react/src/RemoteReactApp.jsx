import React, { useEffect, useState } from "react";

export default function RemoteReactApp({ selectedUser }) {
  const [counts, setCounts] = useState({ total: 1200, online: 300, activeToday: 450 });
  const [userFromHost, setUserFromHost] = useState(null);

  useEffect(() => {
    // update chart/KPIs when selectedUser changes (mock update)
    if (selectedUser) {
      const n = parseInt((selectedUser.id || 'u000').replace(/\D/g, '') || '0', 10);
      setCounts((c) => ({
        total: c.total,
        online: Math.max(10, (c.online + (n % 10) - 3)),
        activeToday: Math.max(5, (c.activeToday + (n % 7) - 2)),
      }));
    }
  }, [selectedUser]);

  useEffect(() => {
    // Also listen for postMessage from host if any
    const onMessage = (ev) => {
      const { type, payload } = ev.data || {};
      if (type === "HOST_USER" || type === 'HOST_SELECTED_USER') {
        setUserFromHost(payload || null);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const sendPing = () => {
    window.postMessage({ type: "REMOTE_PING", payload: { msg: "Hello from React remote" } }, "*");
    window.zmp?.toast?.("React remote sent ping to host");
  };

  return (
    <div className="p-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-white rounded-xl p-4 shadow">Total Users: <b>{counts.total}</b></div>
        <div className="bg-white rounded-xl p-4 shadow">Online Users: <b>{counts.online}</b></div>
        <div className="bg-white rounded-xl p-4 shadow">Active Today: <b>{counts.activeToday}</b></div>
      </div>

      <div className="mt-4 bg-white rounded p-4 shadow">
        <h4 className="font-medium">User Details / Mini Chart</h4>
        {selectedUser || userFromHost ? (
          <div className="mt-2">
            <p><b>{(selectedUser || userFromHost)?.name}</b></p>
            <p className="text-sm text-gray-600">{(selectedUser || userFromHost)?.email}</p>
            <div className="mt-2 h-28 bg-gradient-to-r from-blue-100 to-blue-200 rounded" />
          </div>
        ) : (
          <p className="text-sm text-gray-500">Select a user to see details</p>
        )}
      </div>

      <div className="mt-3">
        <button onClick={sendPing} className="px-3 py-1 bg-blue-600 text-white rounded">Send Ping</button>
      </div>
    </div>
  );
}
