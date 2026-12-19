import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export function AlertBanner({ type = 'info', message, onDismiss }) {
  if (!message) return null;

  const styles = {
    info: {
      box: 'bg-sky-950/70 border-sky-500/40 text-sky-200',
      Icon: Info,
    },
    warning: {
      box: 'bg-amber-950/70 border-amber-500/40 text-amber-200',
      Icon: AlertTriangle,
    },
    alert: {
      box: 'bg-red-950/80 border-red-500/50 text-red-100',
      Icon: ShieldAlert,
    },
    success: {
      box: 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200',
      Icon: CheckCircle2,
    },
  };

  const { box, Icon } = styles[type] || styles.info;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium ${box}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate sm:whitespace-normal">{message}</span>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-xs opacity-70 hover:opacity-100 px-1.5 py-0.5 rounded"
        >
          ✕
        </button>
      )}
    </div>
  );
}
