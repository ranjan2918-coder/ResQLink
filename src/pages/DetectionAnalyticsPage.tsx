import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Info, RotateCcw } from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import {
  buildUnifiedAnalyticsRecords,
  type EvalScenarioName,
} from '../features/analytics/analyticsEngine';
import { formatDateTime } from '../utils/formatters';

type DateRange = 'all' | '24h' | '7d' | '30d';
type CategoryFilter = 'all' | 'Crash Candidate' | 'Non-Crash / Normal' | 'Anomaly';

const ALL_SCENARIOS: EvalScenarioName[] = [
  'High-impact collision',
  'Moderate collision',
  'Motorcycle fall',
  'Vehicle rollover',
  'Hard braking',
  'Pothole impact',
  'Speed breaker impact',
  'Normal cornering',
  'Sudden vehicle movement',
  'Sensor anomaly',
  'Connectivity loss',
];

const FP_CATEGORIES = [
  'Pothole impact',
  'Speed breaker',
  'Hard braking',
  'Sudden vehicle movement',
  'Sensor noise',
  'Uncertain event classification',
];

export const DetectionAnalyticsPage: React.FC = () => {
  const { incidents } = useResQNet();

  const [scenarioFilter, setScenarioFilter] = useState<EvalScenarioName | 'all'>('all');
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedFpCategory, setSelectedFpCategory] = useState<string>('Pothole impact');

  const allRecords = useMemo(() => buildUnifiedAnalyticsRecords(incidents), [incidents]);

  const filteredRecords = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      dateRange === '24h'
        ? 86_400_000
        : dateRange === '7d'
          ? 7 * 86_400_000
          : dateRange === '30d'
            ? 30 * 86_400_000
            : null;

    return allRecords.filter((r) => {
      if (scenarioFilter !== 'all' && r.scenario !== scenarioFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (cutoffMs !== null && now - new Date(r.timestamp).getTime() > cutoffMs) return false;
      return true;
    });
  }, [allRecords, scenarioFilter, categoryFilter, dateRange]);

  // 1. Dynamic KPIs calculated strictly from filteredRecords
  const kpis = useMemo(() => {
    const total = filteredRecords.length;
    const tp = filteredRecords.filter((r) => r.outcome === 'TP').length;
    const fp = filteredRecords.filter((r) => r.outcome === 'FP').length;
    const tn = filteredRecords.filter((r) => r.outcome === 'TN').length;
    const fn = filteredRecords.filter((r) => r.outcome === 'FN').length;

    const precision = tp + fp > 0 ? Math.round((tp / (tp + fp)) * 100) : 0;
    const recall = tp + fn > 0 ? Math.round((tp / (tp + fn)) * 100) : 0;
    const avgLatency =
      total > 0
        ? Math.round(filteredRecords.reduce((s, r) => s + r.latencyMs, 0) / total)
        : 0;
    // Simulated 1,000 vehicle-hours baseline
    const simulatedVehicleHours = 250;
    const fpPer1000 = Math.round((fp / simulatedVehicleHours) * 1000);

    return { total, tp, fp, tn, fn, precision, recall, avgLatency, fpPer1000 };
  }, [filteredRecords]);

  // 2. Chart datasets
  const outcomeDistribution = [
    { name: 'True Positives', count: kpis.tp, color: '#16A34A' },
    { name: 'False Positives', count: kpis.fp, color: '#D97706' },
    { name: 'True Negatives', count: kpis.tn, color: '#2563EB' },
    { name: 'False Negatives', count: kpis.fn, color: '#DC2626' },
  ];

  const confidenceBands = useMemo(() => {
    const bands = [
      { band: 'Low (<50%)', tp: 0, fp: 0, tn: 0, fn: 0 },
      { band: 'Medium (50-79%)', tp: 0, fp: 0, tn: 0, fn: 0 },
      { band: 'High (80-100%)', tp: 0, fp: 0, tn: 0, fn: 0 },
    ];
    filteredRecords.forEach((r) => {
      const idx = r.confidence < 50 ? 0 : r.confidence < 80 ? 1 : 2;
      if (r.outcome === 'TP') bands[idx].tp += 1;
      if (r.outcome === 'FP') bands[idx].fp += 1;
      if (r.outcome === 'TN') bands[idx].tn += 1;
      if (r.outcome === 'FN') bands[idx].fn += 1;
    });
    return bands;
  }, [filteredRecords]);

  const latencyBuckets = useMemo(() => {
    const buckets = [
      { range: '<250ms', count: 0 },
      { range: '250-350ms', count: 0 },
      { range: '351-500ms', count: 0 },
      { range: '>500ms', count: 0 },
    ];
    filteredRecords.forEach((r) => {
      if (r.latencyMs < 250) buckets[0].count += 1;
      else if (r.latencyMs <= 350) buckets[1].count += 1;
      else if (r.latencyMs <= 500) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    return buckets;
  }, [filteredRecords]);

  const hourlyDistribution = useMemo(() => {
    const map: Record<string, { hour: string; events: number; falsePositives: number }> = {};
    for (let h = 0; h < 24; h += 4) {
      const label = `${String(h).padStart(2, '0')}:00`;
      map[label] = { hour: label, events: 0, falsePositives: 0 };
    }
    filteredRecords.forEach((r) => {
      const hr = new Date(r.timestamp).getHours();
      const bucket = `${String(Math.floor(hr / 4) * 4).padStart(2, '0')}:00`;
      if (map[bucket]) {
        map[bucket].events += 1;
        if (r.outcome === 'FP') map[bucket].falsePositives += 1;
      }
    });
    return Object.values(map);
  }, [filteredRecords]);

  // 3. Scenario-based evaluation table
  const scenarioRows = useMemo(() => {
    return ALL_SCENARIOS.map((sc) => {
      const rows = filteredRecords.filter((r) => r.scenario === sc);
      const correct = rows.filter((r) => r.outcome === 'TP' || r.outcome === 'TN').length;
      const falseDet = rows.filter((r) => r.outcome === 'FP').length;
      const missed = rows.filter((r) => r.outcome === 'FN').length;
      const avgLat =
        rows.length > 0
          ? Math.round(rows.reduce((s, r) => s + r.latencyMs, 0) / rows.length)
          : 0;
      const successRate = rows.length > 0 ? Math.round((correct / rows.length) * 100) : 0;
      return {
        scenario: sc,
        testCases: rows.length,
        correct,
        falseDet,
        missed,
        avgLat,
        successRate,
      };
    });
  }, [filteredRecords]);

  // 4. False positive analysis records
  const fpRecordsForCategory = useMemo(() => {
    return filteredRecords.filter(
      (r) => r.outcome === 'FP' && r.falsePositiveReason === selectedFpCategory
    );
  }, [filteredRecords, selectedFpCategory]);

  const handleResetFilters = () => {
    setScenarioFilter('all');
    setDateRange('all');
    setCategoryFilter('all');
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Source',
      'Scenario',
      'Category',
      'Timestamp',
      'Severity',
      'Confidence (%)',
      'Latency (ms)',
      'Outcome',
      'Vehicle',
    ];
    const rows = filteredRecords.map((r) => [
      r.id,
      r.source,
      r.scenario,
      r.category,
      formatDateTime(r.timestamp),
      r.severity,
      r.confidence,
      r.latencyMs,
      r.outcome,
      r.vehicleRegistration,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resqnet-detection-analytics-sim-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Disclaimer Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-blue-900">
        <Info className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
        <div>
          <strong>DEMO / SIMULATED ANALYTICS:</strong> Metrics combine{' '}
          <em>Simulated Operational Incidents</em> (synced with Live Incidents) and{' '}
          <em>Simulated Evaluation Test Cases</em>. No validated real-world ML model evaluation
          data is present in this frontend-only phase.
        </div>
      </div>

      {/* Evaluation Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={scenarioFilter}
            onChange={(e) => setScenarioFilter(e.target.value as EvalScenarioName | 'all')}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Scenarios</option>
            {ALL_SCENARIOS.map((sc) => (
              <option key={sc} value={sc}>
                {sc}
              </option>
            ))}
          </select>

          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRange)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">Date Range: All</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Categories</option>
            <option value="Crash Candidate">Crash Candidate</option>
            <option value="Non-Crash / Normal">Non-Crash / Normal</option>
            <option value="Anomaly">Anomaly</option>
          </select>

          <button
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
        >
          <Download className="w-3.5 h-3.5" />
          Export Filtered CSV
        </button>
      </div>

      {/* 8 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Detection Events', value: kpis.total },
          { label: 'Verified Accidents (TP)', value: kpis.tp },
          { label: 'False Positives (FP)', value: kpis.fp },
          { label: 'Missed-Event Cases (FN)', value: kpis.fn },
          { label: 'Detection Precision', value: `${kpis.precision}%` },
          { label: 'Detection Recall', value: `${kpis.recall}%` },
          { label: 'Avg Detection Latency', value: `${kpis.avgLatency} ms` },
          { label: 'False Alarms / 1k Veh-Hrs', value: kpis.fpPer1000 },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">{kpi.label}</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                DEMO / SIM
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Detection Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">Outcome Breakdown (TP/FP/TN/FN)</h2>
          <p className="text-xs text-slate-500 mb-4">Calculated from filtered simulated records</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Events" radius={[4, 4, 0, 0]}>
                  {outcomeDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            Confidence Bands vs. Actual Outcomes
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Confidence ≠ severity; high confidence is not proof of an accident
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confidenceBands}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="band" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="tp" name="TP" stackId="a" fill="#16A34A" />
                <Bar dataKey="fp" name="FP" stackId="a" fill="#D97706" />
                <Bar dataKey="tn" name="TN" stackId="a" fill="#2563EB" />
                <Bar dataKey="fn" name="FN" stackId="a" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">Detection Latency Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Simulated packet-to-dashboard latency</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latencyBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Events" fill="#0F2942" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Time-Based Analysis */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">
          Hourly Detection & False-Positive Trend (Simulated)
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Updates dynamically with Scenario, Category, and Date Range filters
        </p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hourlyDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="events"
                name="Total Events"
                stroke="#0F2942"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="falsePositives"
                name="False Positives"
                stroke="#D97706"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Scenario-Based Evaluation Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <h2 className="text-sm font-semibold text-slate-900">
            Scenario-Based Evaluation (Simulated)
          </h2>
          <p className="text-xs text-slate-500">
            Non-accident events do not automatically count as verified accidents
          </p>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase">
              <th className="py-2.5 px-4">Scenario</th>
              <th className="py-2.5 px-4">Test Cases</th>
              <th className="py-2.5 px-4">Correct (TP/TN)</th>
              <th className="py-2.5 px-4">False (FP)</th>
              <th className="py-2.5 px-4">Missed (FN)</th>
              <th className="py-2.5 px-4">Avg Latency</th>
              <th className="py-2.5 px-4">Success Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {scenarioRows.map((row) => (
              <tr key={row.scenario} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{row.scenario}</td>
                <td className="py-2.5 px-4">{row.testCases}</td>
                <td className="py-2.5 px-4 text-emerald-700 font-medium">{row.correct}</td>
                <td className="py-2.5 px-4 text-amber-700 font-medium">{row.falseDet}</td>
                <td className="py-2.5 px-4 text-red-700 font-medium">{row.missed}</td>
                <td className="py-2.5 px-4 text-slate-600">{row.avgLat} ms</td>
                <td className="py-2.5 px-4 font-semibold text-slate-900">{row.successRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Interactive False Positive Analysis */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            False Positive Root-Cause Analysis
          </h2>
          <p className="text-xs text-slate-500">
            Select a category to inspect associated simulated false-positive events
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {FP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedFpCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                selectedFpCategory === cat
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {fpRecordsForCategory.length === 0 ? (
          <div className="p-4 rounded bg-slate-50 border border-slate-200 text-xs text-slate-500">
            No simulated false-positive events recorded for <strong>{selectedFpCategory}</strong>{' '}
            under current filters.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
            {fpRecordsForCategory.map((rec) => (
              <div
                key={rec.id}
                className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{rec.id}</span> •{' '}
                  <span className="text-slate-700">{rec.vehicleRegistration}</span> •{' '}
                  <span className="text-slate-500">{rec.source}</span>
                </div>
                <div className="text-slate-600">
                  Confidence: {rec.confidence}% • Latency: {rec.latencyMs} ms •{' '}
                  {formatDateTime(rec.timestamp)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
