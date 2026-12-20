import React from 'react';
import type {
  DeviceConnectivity,
  IncidentLifecycleStatus,
  IncidentSeverity,
} from '../types/resqnet';

export const SeverityBadge: React.FC<{ severity: IncidentSeverity }> = ({ severity }) => {
  const styles: Record<IncidentSeverity, string> = {
    critical: 'bg-red-50 text-red-700 border-red-200',
    high: 'bg-amber-50 text-amber-700 border-amber-200',
    medium: 'bg-blue-50 text-blue-700 border-blue-200',
    low: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide border ${styles[severity]}`}
    >
      {severity}
    </span>
  );
};

export const LifecycleStatusBadge: React.FC<{ status: IncidentLifecycleStatus }> = ({
  status,
}) => {
  const styles: Record<IncidentLifecycleStatus, { label: string; cls: string }> = {
    DETECTED: {
      label: 'Detected',
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    AWAITING_VERIFICATION: {
      label: 'Awaiting Verification',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      cls: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    VERIFIED: {
      label: 'Verified',
      cls: 'bg-red-50 text-red-700 border-red-200',
    },
    FALSE_POSITIVE: {
      label: 'False Positive',
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
    },
    ESCALATED: {
      label: 'Escalated (Sim)',
      cls: 'bg-red-600 text-white border-red-700',
    },
    RESOLVED: {
      label: 'Resolved',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  };

  const s = styles[status];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${s.cls}`}
    >
      {s.label}
    </span>
  );
};

export const ConnectivityBadge: React.FC<{ status: DeviceConnectivity }> = ({ status }) => {
  const styles: Record<DeviceConnectivity, { dot: string; text: string }> = {
    Online: { dot: 'bg-emerald-500', text: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    Intermittent: { dot: 'bg-amber-500', text: 'text-amber-700 bg-amber-50 border-amber-200' },
    Offline: { dot: 'bg-red-500', text: 'text-red-700 bg-red-50 border-red-200' },
  };
  const s = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${s.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
};
