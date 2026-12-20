import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Download,
  FileText,
  MessageSquarePlus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import { LifecycleStatusBadge, SeverityBadge } from '../components/Badges';
import { formatDateTime } from '../utils/formatters';
import type {
  EventClassification,
  Incident,
  IncidentLifecycleStatus,
  IncidentSeverity,
  VehicleCategory,
} from '../types/resqnet';

type SortKey = 'timestamp' | 'severity' | 'id' | 'confidence';
type DateRange = 'all' | '24h' | '7d' | '30d';

function getResolutionTimestamp(inc: Incident): string | null {
  if (inc.status !== 'RESOLVED') return null;
  const resolvedEntry = [...inc.timeline]
    .reverse()
    .find((t) => t.newStatus === 'RESOLVED' || t.action.toLowerCase().includes('resolved'));
  return resolvedEntry ? resolvedEntry.timestamp : inc.timestamp;
}

export const IncidentHistoryPage: React.FC = () => {
  const { incidents, addInvestigationNote, globalSearch } = useResQNet();

  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [categoryFilter, setCategoryFilter] = useState<EventClassification | 'all'>('all');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IncidentLifecycleStatus | 'all'>('all');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<VehicleCategory | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [selectedId, setSelectedId] = useState<string>(incidents[0]?.id || '');
  const [noteInput, setNoteInput] = useState('');

  const query = (search || globalSearch).trim().toLowerCase();

  // 1. History Overview KPIs
  const kpis = useMemo(() => {
    return {
      total: incidents.length,
      verified: incidents.filter((i) => i.status === 'VERIFIED').length,
      falsePositives: incidents.filter((i) => i.status === 'FALSE_POSITIVE').length,
      resolved: incidents.filter((i) => i.status === 'RESOLVED').length,
      escalated: incidents.filter((i) => i.status === 'ESCALATED').length,
      awaiting: incidents.filter(
        (i) =>
          i.status === 'DETECTED' ||
          i.status === 'AWAITING_VERIFICATION' ||
          i.status === 'UNDER_REVIEW'
      ).length,
    };
  }, [incidents]);

  // 2. Filtered & Sorted Records
  const filteredAndSorted = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      dateRange === '24h'
        ? 86_400_000
        : dateRange === '7d'
          ? 7 * 86_400_000
          : dateRange === '30d'
            ? 30 * 86_400_000
            : null;

    const list = incidents.filter((inc) => {
      if (categoryFilter !== 'all' && inc.eventType !== categoryFilter) return false;
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (vehicleTypeFilter !== 'all' && inc.vehicleCategory !== vehicleTypeFilter) return false;
      if (cutoffMs !== null && now - new Date(inc.timestamp).getTime() > cutoffMs) return false;
      if (!query) return true;
      return (
        inc.id.toLowerCase().includes(query) ||
        inc.vehicleRegistration.toLowerCase().includes(query) ||
        inc.deviceId.toLowerCase().includes(query) ||
        inc.eventType.toLowerCase().includes(query) ||
        inc.city.toLowerCase().includes(query)
      );
    });

    const severityRank: Record<IncidentSeverity, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'timestamp') {
        cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      } else if (sortKey === 'severity') {
        cmp = severityRank[a.severity] - severityRank[b.severity];
      } else if (sortKey === 'confidence') {
        cmp = a.confidence - b.confidence;
      } else {
        cmp = a.id.localeCompare(b.id);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [
    incidents,
    dateRange,
    categoryFilter,
    severityFilter,
    statusFilter,
    vehicleTypeFilter,
    query,
    sortKey,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const paginated = filteredAndSorted.slice((page - 1) * pageSize, page * pageSize);

  const selectedIncident =
    incidents.find((i) => i.id === selectedId) || filteredAndSorted[0] || null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setDateRange('all');
    setCategoryFilter('all');
    setSeverityFilter('all');
    setStatusFilter('all');
    setVehicleTypeFilter('all');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      'Incident ID',
      'Detection Timestamp',
      'Vehicle ID',
      'Vehicle Registration',
      'Device ID',
      'Incident Category',
      'Severity',
      'Confidence (%)',
      'Lifecycle Status',
      'Resolution Timestamp',
      'City (Simulated)',
    ];
    const rows = filteredAndSorted.map((inc) => {
      const resTs = getResolutionTimestamp(inc);
      return [
        inc.id,
        formatDateTime(inc.timestamp),
        inc.vehicleId,
        inc.vehicleRegistration,
        inc.deviceId,
        inc.eventType,
        inc.severity,
        inc.confidence,
        inc.status,
        resTs ? formatDateTime(resTs) : 'N/A',
        inc.city,
      ];
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resqnet-incident-history-sim-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPrintableReport = (inc: Incident) => {
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>ResQNet Investigation Report – ${inc.id}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1e293b; margin: 32px; line-height: 1.5; }
    h1 { font-size: 20px; color: #0f2942; margin-bottom: 4px; }
    h2 { font-size: 14px; color: #0f2942; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 20px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; background: #f1f5f9; font-size: 11px; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    td, th { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f8fafc; }
  </style>
</head>
<body>
  <h1>ResQNet Incident Investigation Report (DEMO / SIMULATED)</h1>
  <div><span class="badge">SIMULATED DATA – NOT A REAL EMERGENCY RECORD</span></div>
  <h2>Incident Summary</h2>
  <table>
    <tr><th>Incident ID</th><td>${inc.id}</td><th>Lifecycle Status</th><td>${inc.status}</td></tr>
    <tr><th>Category</th><td>${inc.eventType}</td><th>Severity / Confidence</th><td>${inc.severity.toUpperCase()} / ${inc.confidence}%</td></tr>
    <tr><th>Vehicle</th><td>${inc.vehicleRegistration} (${inc.vehicleCategory})</td><th>Device ID</th><td>${inc.deviceId}</td></tr>
    <tr><th>Location (Sim)</th><td colspan="3">${inc.locationName}, ${inc.city} (${inc.coordinates.lat.toFixed(4)}° N, ${inc.coordinates.lng.toFixed(4)}° E)</td></tr>
  </table>
  <h2>Sensor Evidence (Simulated)</h2>
  <table>
    <tr><th>Accel (X, Y, Z)</th><td>${inc.telemetry.accelX}, ${inc.telemetry.accelY}, ${inc.telemetry.accelZ} G</td><th>Peak Magnitude</th><td>${inc.telemetry.peakAccelerationG} G</td></tr>
    <tr><th>Gyro (X, Y, Z)</th><td>${inc.telemetry.gyroX}, ${inc.telemetry.gyroY}, ${inc.telemetry.gyroZ} °/s</td><th>Jerk / Tilt</th><td>${inc.telemetry.jerkGPerSec} G/s / ${inc.telemetry.orientationChangeDeg}°</td></tr>
    <tr><th>Pre/Post Speed</th><td>${inc.telemetry.preImpactSpeedKmh} → ${inc.telemetry.postImpactSpeedKmh} km/h</td><th>Post-Impact</th><td>${inc.telemetry.postImpactMovement}</td></tr>
  </table>
  <h2>Audit Trail</h2>
  <table>
    <tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Details</th></tr>
    ${inc.timeline
      .map(
        (t) =>
          `<tr><td>${formatDateTime(t.timestamp)}</td><td>${t.actor}</td><td>${t.action}</td><td>${t.reason || t.note || (t.previousStatus && t.newStatus ? `${t.previousStatus} → ${t.newStatus}` : '')}</td></tr>`
      )
      .join('')}
  </table>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resqnet-report-${inc.id}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident || !noteInput.trim()) return;
    addInvestigationNote(selectedIncident.id, noteInput);
    setNoteInput('');
  };

  return (
    <div className="space-y-5">
      {/* 1. History Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Recorded', value: kpis.total },
          { label: 'Verified Incidents', value: kpis.verified },
          { label: 'False Positives', value: kpis.falsePositives },
          { label: 'Resolved Incidents', value: kpis.resolved },
          { label: 'Escalated (Sim)', value: kpis.escalated },
          { label: 'Awaiting Review', value: kpis.awaiting },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-slate-500">{k.label}</span>
              <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-slate-100 text-slate-600">
                DEMO
              </span>
            </div>
            <div className="text-xl font-bold text-slate-900 mt-1">{k.value}</div>
          </div>
        ))}
      </div>

      {/* 2. Filters & Export */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, vehicle, device, city..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as DateRange);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">Date: All</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as EventClassification | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Categories</option>
            <option value="High-Impact Collision">High-Impact Collision</option>
            <option value="Moderate-Impact Collision">Moderate-Impact Collision</option>
            <option value="Motorcycle Rollover">Motorcycle Rollover</option>
            <option value="Hard Braking">Hard Braking</option>
            <option value="Pothole Impact">Pothole Impact</option>
            <option value="Speed Breaker">Speed Breaker</option>
            <option value="Normal Cornering">Normal Cornering</option>
            <option value="Sensor Anomaly">Sensor Anomaly</option>
            <option value="Connectivity Loss">Connectivity Loss</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value as IncidentSeverity | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as IncidentLifecycleStatus | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="DETECTED">Detected</option>
            <option value="AWAITING_VERIFICATION">Awaiting Verification</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="VERIFIED">Verified</option>
            <option value="ESCALATED">Escalated</option>
            <option value="FALSE_POSITIVE">False Positive</option>
            <option value="RESOLVED">Resolved</option>
          </select>

          <select
            value={vehicleTypeFilter}
            onChange={(e) => {
              setVehicleTypeFilter(e.target.value as VehicleCategory | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Vehicle Types</option>
            <option value="Passenger Car">Passenger Car</option>
            <option value="Two-Wheeler">Two-Wheeler</option>
            <option value="Fleet Taxi">Fleet Taxi</option>
            <option value="Commercial Van">Commercial Van</option>
            <option value="Heavy Truck">Heavy Truck</option>
          </select>
        </div>
      </div>

      {/* 3. Table + Investigation Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Records Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-3">
                  <button
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    ID <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    onClick={() => toggleSort('timestamp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Detected <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">Vehicle / Device</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">
                  <button
                    onClick={() => toggleSort('severity')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Severity <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No historical records match your filters.
                  </td>
                </tr>
              ) : (
                paginated.map((inc) => {
                  const isSelected = selectedIncident?.id === inc.id;
                  return (
                    <tr
                      key={inc.id}
                      onClick={() => setSelectedId(inc.id)}
                      className={`cursor-pointer hover:bg-slate-50 ${
                        isSelected ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-semibold text-slate-900">{inc.id}</td>
                      <td className="py-3 px-3 text-slate-600">{formatDateTime(inc.timestamp)}</td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{inc.vehicleRegistration}</div>
                        <div className="text-[11px] text-slate-500">{inc.deviceId}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{inc.eventType}</td>
                      <td className="py-3 px-3">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-3 px-3">
                        <LifecycleStatusBadge status={inc.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {paginated.length} of {filteredAndSorted.length} simulated records
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-50"
              >
                Prev
              </button>
              <span>
                {page}/{totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Investigation Workspace */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden divide-y divide-slate-200">
          {!selectedIncident ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Select an incident record to open the investigation workspace.
            </div>
          ) : (
            <>
              {/* Summary */}
              <div className="p-4 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{selectedIncident.id}</span>
                  <button
                    onClick={() => handleExportPrintableReport(selectedIncident)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Export Report (HTML)
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <SeverityBadge severity={selectedIncident.severity} />
                  <LifecycleStatusBadge status={selectedIncident.status} />
                  <span className="text-[11px] text-slate-600 font-medium">
                    Confidence: {selectedIncident.confidence}%
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {selectedIncident.vehicleRegistration} ({selectedIncident.vehicleCategory}) •{' '}
                  {selectedIncident.deviceId}
                </div>
                <div className="text-xs text-slate-500">
                  {selectedIncident.locationName}, {selectedIncident.city}
                </div>
              </div>

              {/* Sensor Evidence */}
              <div className="p-4 space-y-2 text-xs">
                <div className="font-semibold text-slate-700 uppercase tracking-wider">
                  Sensor Evidence (Simulated)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Resultant Accel</span>
                    <span className="font-semibold text-slate-900">
                      {selectedIncident.telemetry.peakAccelerationG} G
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Jerk / Tilt</span>
                    <span className="font-semibold text-slate-900">
                      {selectedIncident.telemetry.jerkGPerSec} G/s •{' '}
                      {selectedIncident.telemetry.orientationChangeDeg}°
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Speed (Pre → Post)</span>
                    <span className="font-semibold text-slate-900">
                      {selectedIncident.telemetry.preImpactSpeedKmh} →{' '}
                      {selectedIncident.telemetry.postImpactSpeedKmh} km/h
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Post-Impact</span>
                    <span className="font-semibold text-slate-900">
                      {selectedIncident.telemetry.postImpactMovement}
                    </span>
                  </div>
                </div>
              </div>

              {/* Investigation Notes */}
              <div className="p-4 space-y-3 text-xs">
                <div className="font-semibold text-slate-700 uppercase tracking-wider">
                  Investigation Notes
                </div>
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add investigation note..."
                    className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-md text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-medium hover:bg-[#173b5e]"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>

                {selectedIncident.investigationNotes &&
                selectedIncident.investigationNotes.length > 0 ? (
                  <div className="space-y-2 max-h-36 overflow-y-auto">
                    {selectedIncident.investigationNotes.map((n) => (
                      <div key={n.id} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                        <div className="text-slate-800">{n.content}</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {n.operatorName} ({n.operatorId}) • {formatDateTime(n.timestamp)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-500">No investigation notes recorded yet.</div>
                )}
              </div>

              {/* Immutable Audit Trail */}
              <div className="p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Immutable Audit Trail
                </div>
                <div className="space-y-2.5 max-h-48 overflow-y-auto">
                  {selectedIncident.timeline.map((entry) => (
                    <div key={entry.id} className="flex gap-2 text-xs">
                      <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-semibold text-slate-900">{entry.action}</div>
                        <div className="text-[11px] text-slate-500">
                          {entry.actor} • {formatDateTime(entry.timestamp)}
                        </div>
                        {entry.previousStatus && entry.newStatus && (
                          <div className="text-[11px] text-slate-600">
                            {entry.previousStatus} → {entry.newStatus}
                          </div>
                        )}
                        {entry.reason && (
                          <div className="text-slate-700 italic">Reason: {entry.reason}</div>
                        )}
                        {entry.note && <div className="text-slate-600">{entry.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
