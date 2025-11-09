import React from 'react';

export default function Sidebar({ current, onNavigate }) {
  const items = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'users', label: 'Users' },
    { id: 'charts', label: 'Charts' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="w-64 bg-white border-r min-h-screen p-4 hidden md:block">
      <div className="mb-6 text-sm font-semibold text-gray-500">Menu</div>
      <nav className="flex flex-col gap-2">
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => onNavigate(it.id)}
            className={`text-left px-3 py-2 rounded ${current === it.id ? 'bg-blue-50 text-blue-600' : 'text-gray-700 hover:bg-gray-100'}`}>
            {it.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
