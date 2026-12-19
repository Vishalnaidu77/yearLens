import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const CONFIG = {
  strong: { label: 'Strong Evidence', className: 'badge-strong', Icon: CheckCircle2 },
  moderate: { label: 'Moderate Evidence', className: 'badge-moderate', Icon: Info },
  thin: { label: 'Thin Evidence', className: 'badge-thin', Icon: AlertTriangle },
};

export function ConfidenceBadge({ level = 'thin' }) {
  const { label, className, Icon } = CONFIG[level] || CONFIG.thin;
  return (
    <span className={`badge ${className}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
