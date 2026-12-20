import React, { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import {
  ConnectivityBadge,
  LifecycleStatusBadge,
  SeverityBadge,
} from '../components/Badges';
import { IncidentDetailPanel } from '../features/incidents/IncidentDetailPanel';
import { formatRelativeTime } from '../utils/formatters';
import type {
  EventClassification,
  IncidentLifecycleStatus,
  IncidentSeverity,
} from '../types/resqnet';

type SortOption = 'latest' | 'priority';

export const LiveIncidentsPage: React.FC = () => {
  const { incidents, selectedIncidentId, setSelectedIncidentId, globalSearch } = useResQNet();

  const [localSearch, setLocalSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'all'>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<EventClassification | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IncidentLifecycleStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('latest');

  const query = (localSearch || globalSearch).trim().toLowerCase();

  // Summary bar counts
  const counts = useMemo(() => {
    return {
      detected: incidents.filter((i) => i.status === 'DETECTED').length,
      awaiting: incidents.filter(
        (i) => i.status === 'AWAITING_VERIFICATION' || i.status === 'UNDER_REVIEW'
      ).length,
      verified: incidents.filter((i) => i.status === 'VERIFIED').length,
      escalated: incidents.filter((i) => i.status === 'ESCALATED').length,
      falsePositives: incidents.filter((i) => i.status === 'FALSE_POSITIVE').length,
    };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const severityRank: Record<IncidentSeverity, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };

    const list = incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (eventTypeFilter !== 'all' && inc.eventType !== eventTypeFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (!query) return true;
      return (
        inc.id.toLowerCase().includes(query) ||
        inc.vehicleRegistration.toLowerCase().includes(query) ||
        inc.deviceId.toLowerCase().includes(query) ||
        inc.locationName.toLowerCase().includes(query) ||
        inc.city.toLowerCase().includes(query) ||
        inc.eventType.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        const diff = severityRank[b.severity] - severityRank[a.severity];
        if (diff !== 0) return diff;
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
  }, [incidents, severityFilter, eventTypeFilter, statusFilter, query, sortBy]);

  const selectedIncident =
    incidents.find((i) => i.id === selectedIncidentId) || filteredIncidents[0] || null;

  return (
    <div className="space-y-4">
      {/* A. Incident Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-slate-500">New Candidates</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{counts.detected}</div>
        </div>
        <div className="bg-white border border-amber-200 rounded-lg px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-amber-700">Awaiting / Under Review</div>
          <div className="text-xl font-bold text-amber-800 mt-0.5">{counts.awaiting}</div>
        </div>
        <div className="bg-white border border-red-200 rounded-lg px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-red-700">Verified Incidents</div>
          <div className="text-xl font-bold text-red-700 mt-0.5">{counts.verified}</div>
        </div>
        <div className="bg-white border border-red-300 rounded-lg px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-red-800">Escalated (Sim)</div>
          <div className="text-xl font-bold text-red-800 mt-0.5">{counts.escalated}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-slate-500">False Positives</div>
          <div className="text-xl font-bold text-slate-700 mt-0.5">{counts.falsePositives}</div>
        </div>
      </div>

      {/* B. Filter & Sort Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search ID, vehicle, device, location..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as IncidentSeverity | 'all')}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={eventTypeFilter}
          onChange={(e) => setEventTypeFilter(e.target.value as EventClassification | 'all')}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
        >
          <option value="all">All Event Types</option>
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as IncidentLifecycleStatus | 'all')}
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
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
        >
          <option value="latest">Sort: Latest</option>
          <option value="priority">Sort: Highest Priority</option>
        </select>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Incident Queue */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Incident Queue ({filteredIncidents.length})
            </span>
            <span className="text-[11px] text-slate-500">
              Simulated Demonstration Data
            </span>
          </div>

          {filteredIncidents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No incidents match your current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
              {filteredIncidents.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                const isCritical = inc.severity === 'critical';
                return (
                  <button
                    key={inc.id}
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className={`w-full text-left p-3.5 transition-colors hover:bg-slate-50 ${
                      isSelected
                        ? 'bg-blue-50/50 border-l-4 border-l-[#0F2942]'
                        : isCritical
                          ? 'border-l-4 border-l-red-500'
                          : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900">{inc.id}</span>
                          <SeverityBadge severity={inc.severity} />
                          <LifecycleStatusBadge status={inc.status} />
                          <ConnectivityBadge status={inc.deviceConnectivity} />
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1.5">
                          {inc.eventType} — {inc.vehicleRegistration} ({inc.vehicleCategory})
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {inc.locationName}, {inc.city}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-semibold text-slate-900">
                          {inc.confidence}% conf.
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {formatRelativeTime(inc.timestamp)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Incident Detail Workspace */}
        <div className="xl:col-span-6">
          <IncidentDetailPanel incident={selectedIncident} />
        </div>
      </div>
    </div>
  );
};
