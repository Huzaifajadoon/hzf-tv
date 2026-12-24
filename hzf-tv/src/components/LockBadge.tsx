import { Lock, Unlock } from 'lucide-react';

interface LockBadgeProps {
  label: string;
  locked: boolean;
  onClick: () => void;
  title?: string;
}

export function LockBadge({ label, locked, onClick, title }: LockBadgeProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? (locked ? `${label} is locked` : `Lock ${label}`)}
      className="inline-flex items-center gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2.5 py-1 text-xs font-medium transition cursor-pointer"
      style={{
        borderColor: locked ? 'var(--hzf-accent)' : 'var(--hzf-border)',
        backgroundColor: locked ? 'color-mix(in srgb, var(--hzf-accent) 18%, transparent)' : 'var(--hzf-surface-alt)',
        color: locked ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)',
      }}
    >
      {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      <span>{label}</span>
    </button>
  );
}
