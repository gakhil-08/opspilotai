import React from 'react';
import type { JiraIssue } from '../types/campuspilot';

interface TicketStatusBadgeProps {
  status: JiraIssue['status'];
  compact?: boolean;
  prefix?: string;
}

const STATUS_STYLES: Record<
  JiraIssue['status'],
  {
    badge: string;
    dot: string;
    pulseRgb: string;
  }
> = {
  Open: {
    badge:
      'bg-amber-100/90 text-amber-900 border-amber-300/80 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/40',
    dot: 'text-amber-600 bg-amber-600 dark:text-amber-400 dark:bg-amber-400',
    pulseRgb: '245, 158, 11',
  },
  Investigating: {
    badge:
      'bg-orange-100/90 text-orange-900 border-orange-300/80 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400/40',
    dot: 'text-orange-600 bg-orange-600 dark:text-orange-400 dark:bg-orange-400',
    pulseRgb: '234, 88, 12',
  },
  'In Review': {
    badge:
      'bg-sky-100/90 text-sky-900 border-sky-300/80 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/40',
    dot: 'text-sky-600 bg-sky-600 dark:text-sky-400 dark:bg-sky-400',
    pulseRgb: '14, 165, 233',
  },
  Resolved: {
    badge:
      'bg-emerald-100/85 text-emerald-900 border-emerald-300/75 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/35',
    dot: 'text-emerald-600 bg-emerald-600 dark:text-emerald-400 dark:bg-emerald-400',
    pulseRgb: '16, 185, 129',
  },
};

export const TicketStatusBadge: React.FC<TicketStatusBadgeProps> = ({
  status,
  compact = false,
  prefix,
}) => {
  const isPending = status !== 'Resolved';
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.Open;

  return (
    <span
      data-pending-status={isPending ? 'true' : 'false'}
      style={
        isPending
          ? ({ '--ticket-pulse-rgb': style.pulseRgb } as React.CSSProperties)
          : undefined
      }
      className={`inline-flex items-center gap-1.5 rounded-full border font-sans font-semibold leading-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'
      } ${style.badge} ${isPending ? 'ticket-status-badge-pending' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot} ${
          isPending ? 'ticket-status-dot-pending' : ''
        }`}
      />
      <span>{prefix ? `${prefix} ${status}` : status}</span>
    </span>
  );
};
