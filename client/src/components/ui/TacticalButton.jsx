import React from 'react';

export function TacticalButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) {
  const variants = {
    primary:
      'bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold shadow-lg shadow-sky-500/20',
    police:
      'bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-lg shadow-blue-600/25',
    thief:
      'bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg shadow-red-600/25',
    gold:
      'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-lg shadow-amber-500/20',
    emerald:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20',
    ghost:
      'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700',
    danger:
      'bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-700/60',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2.5 text-sm rounded-lg',
    lg: 'px-6 py-3 text-base rounded-xl',
  };

  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${
        variants[variant] || variants.primary
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
