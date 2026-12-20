import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Clock,
  Radio,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useResQNet } from '../context/ResQNetContext';
import { ANALYTICS_TREND_DATA } from '../data/mockData';
import { LifecycleStatusBadge, SeverityBadge } from '../components/Badges';
import { formatRelativeTime } from '../utils/formatters';

export const OverviewPage: React.FC = () => {
  const { incidents, vehicles, setSelectedIncidentId } = useResQNet();
  const navigate = useNavigate();

  const activeIncidents = incidents.filter(
    (i) => i.status !== 'RESOLVED' && i.status !== 'FALSE_POSITIVE'
  );
  const verifiedAccidents = incidents.filter(
    (i) => i.status === 'VERIFIED' || i.status === 'ESCALATED'
  );
  const connectedDevices = vehicles.filter((v) => v.connectivity !== 'Offline').length;
  const offlineDevices = vehicles.filter((v) => v.connectivity === 'Offline').length;
  const avgLatency =
    incidents.length > 0
      ? Math.round(
          incidents.reduce((sum, i) => sum + i.telemetry.detectionLatencyMs, 0) / incidents.length
        )
      : 0;

  const severityDistribution = [
    {
      name: 'Critical',
      count: incidents.filter((i) => i.severity === 'critical').length,
      color: '#DC2626',
    },
    {
      name: 'High',
      count: incidents.filter((i) => i.severity === 'high').length,
      color: '#D97706',
    },
    {
      name: 'Medium',
      count: incidents.filter((i) => i.severity === 'medium').length,
      color: '#2563EB',
    },
    {
      name: 'Low',
      count: incidents.filter((i) => i.severity === 'low').length,
      color: '#64748B',
    },
  ];

  const kpis = [
    {
      label: 'Total Incidents Today',
      value: incidents.length,
      sub: 'Simulated demonstration data',
      icon: Activity,
      accent: 'text-[#0F2942] bg-slate-100',
    },
    {
      label: 'Active Incidents',
      value: activeIncidents.length,
      sub: 'Awaiting review or monitoring',
      icon: AlertOctagon,
      accent: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Verified Accidents',
      value: verifiedAccidents.length,
      sub: 'Human-verified events',
      icon: ShieldCheck,
      accent: 'text-red-700 bg-red-50',
    },
    {
      label: 'Connected Devices',
      value: connectedDevices,
      sub: `${vehicles.length} total registered`,
      icon: Wifi,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Offline Devices',
      value: offlineDevices,
      sub: 'Requires check / maintenance',
      icon: WifiOff,
      accent: 'text-red-700 bg-red-50',
    },
    {
      label: 'Avg Detection Latency',
      value: `${avgLatency} ms`,
      sub: 'Simulated telemetry pipeline',
      icon: Clock,
      accent: 'text-blue-700 bg-blue-50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Demonstration Banner */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#0F2942]" />
          <span>
            <strong className="text-slate-900">Simulated Demonstration Environment:</strong> All
            KPIs, telemetry packets, and coordinates represent simulated demonstration data.
          </span>
        </div>
        <button
          onClick={() => navigate('/incidents')}
          className="text-[#0F2942] font-semibold hover:underline inline-flex items-center gap-1"
        >
          Open Live Queue <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <div className={`p-1.5 rounded-md ${kpi.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold text-slate-900">{kpi.value}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Accident Trend Chart */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                7-Day Incident & Detection Trend
              </h2>
              <p className="text-xs text-slate-500">
                Simulated daily breakdown of collision candidates vs hard braking & false positives
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ANALYTICS_TREND_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="collisions"
                  name="Collision Candidates"
                  stroke="#DC2626"
                  fill="#FEE2E2"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="hardBraking"
                  name="Hard Braking"
                  stroke="#0F2942"
                  fill="#E2E8F0"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Severity Distribution */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">Severity Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Current simulated incident queue</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityDistribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748B' }} allowDecimals={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  tick={{ fontSize: 12, fill: '#334155' }}
                  width={65}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Incidents" radius={[0, 4, 4, 0]}>
                  {severityDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Latest Incoming Alerts & Device Connectivity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Latest Incoming Alerts */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Latest Incoming Alerts</h2>
              <p className="text-xs text-slate-500">Click an alert to inspect telemetry & verify</p>
            </div>
            <button
              onClick={() => navigate('/incidents')}
              className="text-xs font-medium text-[#0F2942] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {incidents.slice(0, 5).map((inc) => (
              <button
                key={inc.id}
                onClick={() => {
                  setSelectedIncidentId(inc.id);
                  navigate('/incidents');
                }}
                className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900">{inc.id}</span>
                    <SeverityBadge severity={inc.severity} />
                    <LifecycleStatusBadge status={inc.status} />
                  </div>
                  <div className="text-xs text-slate-600 mt-1 truncate">
                    {inc.eventType} • {inc.vehicleRegistration} • {inc.locationName}, {inc.city}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-semibold text-slate-800">
                    {inc.confidence}% conf.
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatRelativeTime(inc.timestamp)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Device Connectivity Overview */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Device Connectivity Overview</h2>
            <p className="text-xs text-slate-500 mb-4">Simulated fleet IoT unit status</p>
            <div className="space-y-3">
              {[
                {
                  label: 'Online',
                  count: vehicles.filter((v) => v.connectivity === 'Online').length,
                  color: 'bg-emerald-500',
                },
                {
                  label: 'Intermittent',
                  count: vehicles.filter((v) => v.connectivity === 'Intermittent').length,
                  color: 'bg-amber-500',
                },
                {
                  label: 'Offline',
                  count: vehicles.filter((v) => v.connectivity === 'Offline').length,
                  color: 'bg-red-500',
                },
              ].map((row) => {
                const pct =
                  vehicles.length > 0 ? Math.round((row.count / vehicles.length) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="text-slate-500">
                        {row.count} units ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => navigate('/vehicles')}
            className="mt-6 w-full py-2 px-3 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Manage Vehicles & Devices
          </button>
        </div>
      </div>
    </div>
  );
};
