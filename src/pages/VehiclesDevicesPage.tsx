import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Battery,
  CheckCircle2,
  Plus,
  RefreshCw,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useResQNet } from '../context/ResQNetContext';
import { ConnectivityBadge } from '../components/Badges';
import type {
  DeviceConnectivity,
  DeviceHealthStatus,
  InstallationStatus,
  VehicleCategory,
} from '../types/resqnet';
import { formatDateTime, formatRelativeTime } from '../utils/formatters';

function getDerivedHealth(
  connectivity: DeviceConnectivity,
  batteryPercent: number,
  explicitHealth?: DeviceHealthStatus
): DeviceHealthStatus {
  if (connectivity === 'Offline') return 'Offline';
  if (explicitHealth) return explicitHealth;
  if (batteryPercent <= 15) return 'Critical';
  if (batteryPercent <= 30 || connectivity === 'Intermittent') return 'Warning';
  return 'Healthy';
}

const HEALTH_BADGE: Record<DeviceHealthStatus, string> = {
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Warning: 'bg-amber-50 text-amber-800 border-amber-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
  Offline: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const VehiclesDevicesPage: React.FC = () => {
  const {
    vehicles,
    incidents,
    addVehicle,
    runDeviceHealthCheck,
    simulateDeviceConnectivityLoss,
    simulateDeviceReconnect,
    setSelectedIncidentId,
    globalSearch,
  } = useResQNet();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<InstallationStatus | 'all'>('all');
  const [connectivityFilter, setConnectivityFilter] = useState<DeviceConnectivity | 'all'>('all');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(vehicles[0]?.deviceId || '');
  const [page, setPage] = useState(1);
  const pageSize = 6;
  const [showAddModal, setShowAddModal] = useState(false);

  // Add vehicle form
  const [newDeviceId, setNewDeviceId] = useState('');
  const [registration, setRegistration] = useState('');
  const [category, setCategory] = useState<VehicleCategory>('Car');
  const [makeModel, setMakeModel] = useState('');
  const [city, setCity] = useState('Bengaluru');

  const query = (search || globalSearch).trim().toLowerCase();

  // 1. Fleet KPIs (calculated from shared simulated dataset)
  const kpis = useMemo(() => {
    const total = vehicles.length;
    const active = vehicles.filter((v) => v.installationStatus === 'Active').length;
    const offline = vehicles.filter((v) => v.connectivity === 'Offline').length;
    const lowBattery = vehicles.filter((v) => v.batteryPercent <= 25).length;
    const sensorFaults = vehicles.filter((v) => {
      const h = getDerivedHealth(v.connectivity, v.batteryPercent, v.health);
      return h === 'Warning' || h === 'Critical';
    }).length;
    const activeIncidentVehicles = new Set(
      incidents
        .filter((i) => i.status !== 'RESOLVED' && i.status !== 'FALSE_POSITIVE')
        .map((i) => i.deviceId)
    ).size;

    return { total, active, offline, lowBattery, sensorFaults, activeIncidentVehicles };
  }, [vehicles, incidents]);

  // 2. Filtered registry
  const filtered = useMemo(() => {
    return vehicles.filter((v) => {
      if (typeFilter !== 'all' && v.vehicleCategory !== typeFilter) return false;
      if (statusFilter !== 'all' && v.installationStatus !== statusFilter) return false;
      if (connectivityFilter !== 'all' && v.connectivity !== connectivityFilter) return false;
      if (!query) return true;
      return (
        v.id.toLowerCase().includes(query) ||
        v.deviceId.toLowerCase().includes(query) ||
        v.vehicleRegistration.toLowerCase().includes(query) ||
        v.makeModel.toLowerCase().includes(query) ||
        v.city.toLowerCase().includes(query)
      );
    });
  }, [vehicles, typeFilter, statusFilter, connectivityFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedVehicle =
    vehicles.find((v) => v.deviceId === selectedDeviceId) || filtered[0] || null;

  const selectedHealth = selectedVehicle
    ? getDerivedHealth(
        selectedVehicle.connectivity,
        selectedVehicle.batteryPercent,
        selectedVehicle.health
      )
    : 'Offline';

  const associatedIncident = selectedVehicle
    ? incidents.find(
        (i) =>
          i.deviceId === selectedVehicle.deviceId &&
          i.status !== 'RESOLVED' &&
          i.status !== 'FALSE_POSITIVE'
      )
    : null;

  // Consistent simulated telemetry trend for selected device
  const telemetryTrend = useMemo(() => {
    if (!selectedVehicle) return [];
    const baseBat = selectedVehicle.batteryPercent;
    return [
      { time: '-5h', battery: Math.min(100, baseBat + 5), accelPeak: 1.1 },
      { time: '-4h', battery: Math.min(100, baseBat + 4), accelPeak: 1.4 },
      { time: '-3h', battery: Math.min(100, baseBat + 3), accelPeak: 1.2 },
      { time: '-2h', battery: Math.min(100, baseBat + 2), accelPeak: 1.8 },
      { time: '-1h', battery: Math.min(100, baseBat + 1), accelPeak: 1.3 },
      { time: 'Now', battery: baseBat, accelPeak: 1.1 },
    ];
  }, [selectedVehicle]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeviceId.trim() || !registration.trim()) return;
    addVehicle({
      deviceId: newDeviceId.trim(),
      vehicleRegistration: registration.trim().toUpperCase(),
      vehicleCategory: category,
      makeModel: makeModel.trim() || 'Standard Fleet Unit',
      connectivity: 'Online',
      batteryPercent: 100,
      installationStatus: 'Active',
      firmwareVersion: 'v2.4.1-sim',
      city,
      coordinates: { lat: 12.9716, lng: 77.5946 },
    });
    setNewDeviceId('');
    setRegistration('');
    setMakeModel('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-5">
      {/* 1. Fleet Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Vehicles', value: kpis.total },
          { label: 'Active Devices', value: kpis.active },
          { label: 'Offline Devices', value: kpis.offline },
          { label: 'Low Battery (≤25%)', value: kpis.lowBattery },
          { label: 'Sensor Warnings', value: kpis.sensorFaults },
          { label: 'Reporting Incidents', value: kpis.activeIncidentVehicles },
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

      {/* 2. Controls & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, registration, city..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Vehicle Types</option>
            <option value="Motorcycle">Motorcycle</option>
            <option value="Scooter">Scooter</option>
            <option value="Car">Car</option>
            <option value="Passenger Car">Passenger Car</option>
            <option value="Two-Wheeler">Two-Wheeler</option>
            <option value="Commercial Vehicle">Commercial Vehicle</option>
            <option value="Commercial Van">Commercial Van</option>
            <option value="Heavy Truck">Heavy Truck</option>
            <option value="Bus">Bus</option>
            <option value="Fleet Taxi">Fleet Taxi</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as InstallationStatus | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Install Status</option>
            <option value="Active">Active</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Pending Calibration">Pending Calibration</option>
          </select>

          <select
            value={connectivityFilter}
            onChange={(e) => {
              setConnectivityFilter(e.target.value as DeviceConnectivity | 'all');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700"
          >
            <option value="all">All Connectivity</option>
            <option value="Online">Online</option>
            <option value="Intermittent">Intermittent</option>
            <option value="Offline">Offline</option>
          </select>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
        >
          <Plus className="w-4 h-4" />
          Add Vehicle (Demo)
        </button>
      </div>

      {/* 3. Registry Table + Device Detail Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-3.5">Vehicle / Device</th>
                <th className="py-3 px-3.5">Type</th>
                <th className="py-3 px-3.5">Health</th>
                <th className="py-3 px-3.5">Connectivity</th>
                <th className="py-3 px-3.5">Battery</th>
                <th className="py-3 px-3.5">Last Comm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No vehicles or devices match your filters.
                  </td>
                </tr>
              ) : (
                paginated.map((v) => {
                  const health = getDerivedHealth(v.connectivity, v.batteryPercent, v.health);
                  const isSelected = selectedVehicle?.deviceId === v.deviceId;
                  return (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedDeviceId(v.deviceId)}
                      className={`cursor-pointer hover:bg-slate-50 ${
                        isSelected ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <td className="py-3 px-3.5">
                        <div className="font-semibold text-slate-900">{v.vehicleRegistration}</div>
                        <div className="text-[11px] text-slate-500">
                          {v.deviceId} • {v.city}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">{v.vehicleCategory}</td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${HEALTH_BADGE[health]}`}
                        >
                          {health}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <ConnectivityBadge status={v.connectivity} />
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                          <Battery className="w-3.5 h-3.5 text-slate-400" />
                          {v.batteryPercent}%
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-500">
                        {formatRelativeTime(v.lastCommunication)}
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
              Showing {paginated.length} of {filtered.length} demo units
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

        {/* Device Detail Workspace */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden divide-y divide-slate-200">
          {!selectedVehicle ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Select a vehicle/device to inspect health, telemetry, and communication logs.
            </div>
          ) : (
            <>
              {/* Header & Simulated Actions */}
              <div className="p-4 bg-slate-50 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {selectedVehicle.deviceId} • {selectedVehicle.vehicleRegistration}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selectedVehicle.makeModel} ({selectedVehicle.vehicleCategory}) • Firmware{' '}
                      {selectedVehicle.firmwareVersion}
                    </div>
                  </div>
                  <span
                    className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${HEALTH_BADGE[selectedHealth]}`}
                  >
                    {selectedHealth}
                  </span>
                </div>

                {/* Simulated Device Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => runDeviceHealthCheck(selectedVehicle.deviceId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F2942] text-white text-[11px] font-medium hover:bg-[#173b5e]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Run Health Check (Sim)
                  </button>
                  {selectedVehicle.connectivity !== 'Offline' ? (
                    <button
                      onClick={() => simulateDeviceConnectivityLoss(selectedVehicle.deviceId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-200 bg-red-50 text-red-700 text-[11px] font-medium hover:bg-red-100"
                    >
                      <WifiOff className="w-3 h-3" />
                      Sim Connectivity Loss
                    </button>
                  ) : (
                    <button
                      onClick={() => simulateDeviceReconnect(selectedVehicle.deviceId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                    >
                      <Wifi className="w-3 h-3" />
                      Sim Reconnect
                    </button>
                  )}
                </div>

                {associatedIncident && (
                  <button
                    onClick={() => {
                      setSelectedIncidentId(associatedIncident.id);
                      navigate('/incidents');
                    }}
                    className="w-full py-1.5 px-3 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-between hover:bg-amber-100"
                  >
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                      Active Incident: {associatedIncident.id}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Sensor Health Grid */}
              <div className="p-4 space-y-2.5 text-xs">
                <div className="font-semibold text-slate-700 uppercase tracking-wider">
                  Sensor & Hardware Health (Simulated)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Accelerometer</span>
                    <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {selectedVehicle.accelerometerStatus || 'OK'}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Gyroscope</span>
                    <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {selectedVehicle.gyroscopeStatus || 'OK'}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">GPS Module</span>
                    <span className="font-semibold text-slate-900">
                      {selectedVehicle.connectivity === 'Offline'
                        ? 'Offline'
                        : selectedVehicle.gpsStatus || 'OK'}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Calibration</span>
                    <span className="font-semibold text-slate-900">
                      {selectedVehicle.calibrationStatus || 'Calibrated'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Telemetry Trend Chart */}
              <div className="p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Recent Battery Trend (Simulated)
                </div>
                <div className="h-36">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={telemetryTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="battery"
                        name="Battery (%)"
                        stroke="#0F2942"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Communication History */}
              <div className="p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Communication History
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto text-xs">
                  {(selectedVehicle.commLogs && selectedVehicle.commLogs.length > 0
                    ? selectedVehicle.commLogs
                    : [
                        {
                          id: 'DEFAULT-LOG',
                          timestamp: selectedVehicle.lastCommunication,
                          type: 'Sync',
                          message: `Last telemetry heartbeat (${selectedVehicle.connectivity})`,
                        },
                      ]
                  ).map((log) => (
                    <div key={log.id} className="flex items-start gap-2">
                      <Activity className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-900">
                          {log.type}: {log.message}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateTime(log.timestamp)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add Vehicle Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Add Demonstration Vehicle & Device
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Device ID</label>
                <input
                  required
                  value={newDeviceId}
                  onChange={(e) => setNewDeviceId(e.target.value)}
                  placeholder="e.g. RQ-IOT-8850"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vehicle Registration (Demo)
                </label>
                <input
                  required
                  value={registration}
                  onChange={(e) => setRegistration(e.target.value)}
                  placeholder="e.g. KA-03-MN-1024"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md text-sm"
                  >
                    <option value="Car">Car</option>
                    <option value="Motorcycle">Motorcycle</option>
                    <option value="Scooter">Scooter</option>
                    <option value="Commercial Vehicle">Commercial Vehicle</option>
                    <option value="Bus">Bus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md text-sm"
                  >
                    <option value="Bengaluru">Bengaluru</option>
                    <option value="Mumbai">Mumbai</option>
                    <option value="Delhi NCR">Delhi NCR</option>
                    <option value="Hyderabad">Hyderabad</option>
                    <option value="Pune">Pune</option>
                    <option value="Chennai">Chennai</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Make / Model</label>
                <input
                  value={makeModel}
                  onChange={(e) => setMakeModel(e.target.value)}
                  placeholder="e.g. Tata Punch EV"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-md text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
                >
                  Add Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
