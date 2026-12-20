import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  MapPin,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ConnectivityBadge,
  LifecycleStatusBadge,
  SeverityBadge,
} from '../../components/Badges';
import { useResQNet } from '../../context/ResQNetContext';
import type { Incident, IncidentLifecycleStatus } from '../../types/resqnet';
import { formatDateTime } from '../../utils/formatters';
import { isValidTransition } from './simulationEngine';

interface IncidentDetailPanelProps {
  incident: Incident | null;
}

export const IncidentDetailPanel: React.FC<IncidentDetailPanelProps> = ({ incident }) => {
  const { transitionIncidentStatus } = useResQNet();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    targetStatus: IncidentLifecycleStatus;
    title: string;
    actionLabel: string;
    requireReason: boolean;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');

  useEffect(() => {
    setActionError(null);
    setConfirmModal(null);
    setReasonInput('');
  }, [incident?.id]);

  // Mini-map effect
  useEffect(() => {
    if (!incident || !mapContainerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    if (incident.locationMeta.isUnavailable) return;

    const map = L.map(mapContainerRef.current, {
      center: [incident.coordinates.lat, incident.coordinates.lng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    L.circleMarker([incident.coordinates.lat, incident.coordinates.lng], {
      radius: 8,
      color: '#0F2942',
      weight: 2,
      fillColor: incident.severity === 'critical' ? '#DC2626' : '#D97706',
      fillOpacity: 0.9,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [incident]);

  if (!incident) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
        Select an incident from the queue to inspect sensor evidence, detection reasoning, and
        verification controls.
      </div>
    );
  }

  const handleDirectTransition = async (
    targetStatus: IncidentLifecycleStatus,
    actionLabel: string
  ) => {
    const res = await transitionIncidentStatus(incident.id, targetStatus, actionLabel);
    if (!res.ok) {
      setActionError(res.error || 'Invalid status transition.');
    } else {
      setActionError(null);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmModal) return;
    const res = await transitionIncidentStatus(
      incident.id,
      confirmModal.targetStatus,
      confirmModal.actionLabel,
      reasonInput
    );
    if (!res.ok) {
      setActionError(res.error || 'Action failed.');
      return;
    }
    setActionError(null);
    setConfirmModal(null);
    setReasonInput('');
  };

  const canReview = isValidTransition(incident.status, 'UNDER_REVIEW');
  const canVerify = isValidTransition(incident.status, 'VERIFIED');
  const canReject = isValidTransition(incident.status, 'FALSE_POSITIVE');
  const canEscalate = isValidTransition(incident.status, 'ESCALATED');
  const canResolve = isValidTransition(incident.status, 'RESOLVED');

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden divide-y divide-slate-200">
      {/* 1. Incident Overview */}
      <div className="p-4 bg-slate-50 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900">{incident.id}</h2>
              <LifecycleStatusBadge status={incident.status} />
              <ConnectivityBadge status={incident.deviceConnectivity} />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {incident.eventType} • {incident.vehicleRegistration} ({incident.vehicleCategory}) •{' '}
              {formatDateTime(incident.timestamp)}
            </p>
          </div>
        </div>

        {/* Confidence vs Severity (kept distinct) */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="p-2.5 rounded bg-white border border-slate-200">
            <span className="text-[11px] text-slate-500 block">
              Detection Confidence (Sensor Support)
            </span>
            <span className="text-sm font-bold text-slate-900">{incident.confidence}%</span>
          </div>
          <div className="p-2.5 rounded bg-white border border-slate-200">
            <span className="text-[11px] text-slate-500 block">
              Severity Estimate (Illustrative)
            </span>
            <div className="mt-0.5">
              <SeverityBadge severity={incident.severity} />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Verification Workflow Actions */}
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Verification & Escalation Workflow
          </span>
          {incident.status === 'ESCALATED' && (
            <span className="text-[11px] font-medium text-red-700">
              Simulated Escalation Active
            </span>
          )}
        </div>

        {actionError && (
          <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">
            {actionError}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            disabled={!canReview}
            onClick={() => handleDirectTransition('UNDER_REVIEW', 'Started Review')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Eye className="w-3.5 h-3.5" />
            Start Review
          </button>

          <button
            disabled={!canVerify}
            onClick={() => handleDirectTransition('VERIFIED', 'Verified Incident')}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Verify Incident
          </button>

          <button
            disabled={!canReject}
            onClick={() =>
              setConfirmModal({
                targetStatus: 'FALSE_POSITIVE',
                title: 'Reject as False Positive',
                actionLabel: 'Rejected as False Positive',
                requireReason: true,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <XCircle className="w-3.5 h-3.5" />
            False Positive
          </button>

          <button
            disabled={!canEscalate}
            onClick={() =>
              handleDirectTransition('ESCALATED', 'Simulated Emergency Escalation')
            }
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-[#0F2942] text-white text-xs font-medium hover:bg-[#173b5e] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Escalate (Sim)
          </button>

          <button
            disabled={!canResolve}
            onClick={() =>
              setConfirmModal({
                targetStatus: 'RESOLVED',
                title: 'Resolve Incident',
                actionLabel: 'Resolved Incident',
                requireReason: false,
              })
            }
            className="col-span-2 sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Resolve Incident
          </button>
        </div>
      </div>

      {/* 3. Sensor Evidence + Waveform */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Sensor Evidence (Simulated)
          </span>
          <span className="text-[11px] text-slate-500">
            Latency: {incident.telemetry.detectionLatencyMs} ms
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Accel (X, Y, Z)</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.accelX}, {incident.telemetry.accelY}, {incident.telemetry.accelZ}{' '}
              G
            </span>
          </div>
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Peak Magnitude</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.peakAccelerationG} G
            </span>
          </div>
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Gyro (X, Y, Z)</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.gyroX}, {incident.telemetry.gyroY}, {incident.telemetry.gyroZ}°/s
            </span>
          </div>
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Jerk / Tilt</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.jerkGPerSec} G/s • {incident.telemetry.orientationChangeDeg}°
            </span>
          </div>
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Pre-Event Speed</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.preImpactSpeedKmh} km/h
            </span>
          </div>
          <div className="p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Post-Event Speed</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.postImpactSpeedKmh} km/h
            </span>
          </div>
          <div className="col-span-2 p-2 rounded bg-slate-50 border border-slate-200">
            <span className="text-[11px] text-slate-500 block">Post-Impact Movement</span>
            <span className="font-semibold text-slate-900">
              {incident.telemetry.postImpactMovement}
            </span>
          </div>
        </div>

        {/* Interactive Waveform */}
        <div className="h-44 pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={incident.telemetry.waveform}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="tMs"
                tick={{ fontSize: 10, fill: '#64748B' }}
                tickFormatter={(v) => `${v}ms`}
              />
              <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
              <Tooltip
                contentStyle={{ fontSize: '11px', borderRadius: '6px', borderColor: '#E2E8F0' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Line
                type="monotone"
                dataKey="accelMag"
                name="Accel Mag (G)"
                stroke="#DC2626"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="accelX"
                name="Accel X (G)"
                stroke="#0F2942"
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Detection Reasoning */}
      <div className="p-4 space-y-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-slate-700 uppercase tracking-wider">
          <Info className="w-3.5 h-3.5 text-[#0F2942]" />
          Detection Reasoning
        </div>
        <p className="text-slate-700">{incident.reasoning.summary}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
            <div className="font-semibold text-slate-800 mb-1">Supporting Evidence</div>
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              {incident.reasoning.supportingEvidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="p-2.5 rounded bg-amber-50/50 border border-amber-200">
            <div className="font-semibold text-amber-900 mb-1">Contradictory Evidence</div>
            {incident.reasoning.contradictoryEvidence.length === 0 ? (
              <div className="text-slate-500">None observed in simulated telemetry.</div>
            ) : (
              <ul className="list-disc list-inside space-y-1 text-amber-800">
                {incident.reasoning.contradictoryEvidence.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* 5. Location Information */}
      <div className="p-4 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0F2942]" />
            Location Information (Simulated)
          </span>
          {incident.locationMeta.isUnavailable ? (
            <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-medium">
              GNSS Unavailable
            </span>
          ) : incident.locationMeta.isStale ? (
            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium">
              Stale Fix ({incident.locationMeta.gpsAccuracyMeters}m)
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
              Accuracy: ±{incident.locationMeta.gpsAccuracyMeters}m
            </span>
          )}
        </div>

        <div className="text-slate-600">
          {incident.locationName}, {incident.city} •{' '}
          {incident.locationMeta.isUnavailable
            ? 'Coordinates unavailable'
            : `${incident.coordinates.lat.toFixed(4)}° N, ${incident.coordinates.lng.toFixed(4)}° E`}
        </div>

        {!incident.locationMeta.isUnavailable && (
          <div
            ref={mapContainerRef}
            className="w-full h-36 rounded-md border border-slate-200 overflow-hidden"
          />
        )}
      </div>

      {/* 6. Event Audit Timeline */}
      <div className="p-4 space-y-2.5">
        <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
          Audit Timeline
        </div>
        <div className="space-y-3">
          {incident.timeline.map((entry) => (
            <div key={entry.id} className="flex gap-2.5 text-xs">
              <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{entry.action}</div>
                <div className="text-slate-500">
                  {entry.actor} • {formatDateTime(entry.timestamp)}
                </div>
                {entry.previousStatus && entry.newStatus && (
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {entry.previousStatus} → {entry.newStatus}
                  </div>
                )}
                {entry.reason && (
                  <div className="text-slate-700 mt-0.5 italic">Reason: {entry.reason}</div>
                )}
                {entry.note && <div className="text-slate-600 mt-0.5">{entry.note}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Confirmation / Reason Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleConfirmSubmit}
            className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">{confirmModal.title}</h3>
            <p className="text-xs text-slate-600">
              Confirm transitioning <strong>{incident.id}</strong> to{' '}
              <strong>{confirmModal.targetStatus}</strong>.
            </p>
            {confirmModal.requireReason && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Rejection Reason (Required)
                </label>
                <textarea
                  required
                  rows={3}
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="e.g., Pothole impact with uninterrupted vehicle speed..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
              >
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
