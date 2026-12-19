import React from 'react';
import { Bell } from 'lucide-react';

export function NotificationFeed({ notifications = [] }) {
  const colorMap = {
    info: 'border-l-sky-400 text-slate-200',
    warning: 'border-l-amber-400 text-amber-100',
    alert: 'border-l-red-500 text-red-100 bg-red-950/30',
    success: 'border-l-emerald-400 text-emerald-100',
  };

  return (
    <div className="bg-[#0d1422] border border-slate-800 rounded-xl p-3">
      <div className="flex items-center gap-2 mb-2">
        <Bell className="w-3.5 h-3.5 text-sky-400" />
        <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          Tactical Comms Feed
        </span>
      </div>

      {notifications.length === 0 ? (
        <p className="text-xs text-slate-500 py-2">No tactical alerts yet.</p>
      ) : (
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {notifications.slice(0, 12).map((n) => (
            <div
              key={n.id}
              className={`border-l-2 pl-2.5 py-1 text-xs rounded-r bg-slate-900/60 ${
                colorMap[n.severity] || colorMap.info
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium leading-snug">{n.message}</span>
                <span className="text-[10px] font-mono text-slate-500 shrink-0">
                  {new Date(n.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
