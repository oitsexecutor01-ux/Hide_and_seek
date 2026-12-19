import React from 'react';

export function TacticalCard({
  children,
  title,
  subtitle,
  icon: Icon,
  accent = 'slate',
  className = '',
  headerAction,
}) {
  const accentMap = {
    slate: 'border-slate-800',
    police: 'border-blue-500/40 shadow-blue-950/20',
    thief: 'border-red-500/40 shadow-red-950/20',
    gold: 'border-amber-500/40 shadow-amber-950/20',
    emerald: 'border-emerald-500/40 shadow-emerald-950/20',
    sky: 'border-sky-500/40 shadow-sky-950/20',
  };

  return (
    <div
      className={`bg-[#111827]/95 backdrop-blur border ${
        accentMap[accent] || accentMap.slate
      } rounded-xl shadow-xl overflow-hidden ${className}`}
    >
      {(title || Icon || headerAction) && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80 bg-[#0d1422]">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && <Icon className="w-4 h-4 text-sky-400 shrink-0" />}
            <div className="min-w-0">
              {title && (
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-100 truncate">
                  {title}
                </h3>
              )}
              {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
            </div>
          </div>
          {headerAction && <div className="shrink-0 ml-2">{headerAction}</div>}
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}
