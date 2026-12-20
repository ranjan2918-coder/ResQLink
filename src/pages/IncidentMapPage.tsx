import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import {
  ArrowRight,
  Flame,
  Layers,
  MapPin,
  Navigation,
  SlidersHorizontal,
} from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import {
  ConnectivityBadge,
  LifecycleStatusBadge,
  SeverityBadge,
} from '../components/Badges';
import {
  clusterIncidents,
  getIncidentMarkerColor,
  haversineDistanceKm,
  SIMULATED_RESPONSE_LOCATIONS,
} from '../features/maps/geoUtils';
import type { IncidentLifecycleStatus, IncidentSeverity } from '../types/resqnet';
import { formatDateTime, formatRelativeTime } from '../utils/formatters';

type TimeRangeFilter = 'all' | '1h' | '24h' | '7d';

export const IncidentMapPage: React.FC = () => {
  const { incidents, vehicles, selectedIncidentId, setSelectedIncidentId } = useResQNet();
  const navigate = useNavigate();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [zoomLevel, setZoomLevel] = useState(5);
  const [controlsOpen, setControlsOpen] = useState(true);

  // Layer toggles
  const [showIncidents, setShowIncidents] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showOfflineDevices, setShowOfflineDevices] = useState(true);
  const [showResponseLocations, setShowResponseLocations] = useState(true);
  const [heatmapMode, setHeatmapMode] = useState(false);

  // Filters
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IncidentLifecycleStatus | 'all'>('all');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');

  const filteredIncidents = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      timeRange === '1h'
        ? 3_600_000
        : timeRange === '24h'
          ? 86_400_000
          : timeRange === '7d'
            ? 7 * 86_400_000
            : null;

    return incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (cutoffMs !== null && now - new Date(inc.timestamp).getTime() > cutoffMs) return false;
      return true;
    });
  }, [incidents, severityFilter, statusFilter, timeRange]);

  const selectedIncident =
    filteredIncidents.find((i) => i.id === selectedIncidentId) ||
    filteredIncidents[0] ||
    null;

  // Nearest other incident for geographic distance context
  const nearestIncidentInfo = useMemo(() => {
    if (!selectedIncident || filteredIncidents.length < 2) return null;
    let minDist = Infinity;
    let nearestId = '';
    filteredIncidents.forEach((other) => {
      if (other.id === selectedIncident.id) return;
      const d = haversineDistanceKm(
        selectedIncident.coordinates.lat,
        selectedIncident.coordinates.lng,
        other.coordinates.lat,
        other.coordinates.lng
      );
      if (d < minDist) {
        minDist = d;
        nearestId = other.id;
      }
    });
    return nearestId ? { id: nearestId, distanceKm: minDist } : null;
  }, [selectedIncident, filteredIncidents]);

  // Hotspot cities (>= 2 active incidents)
  const hotspotCities = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredIncidents
      .filter((i) => i.status !== 'RESOLVED' && i.status !== 'FALSE_POSITIVE')
      .forEach((i) => {
        counts[i.city] = (counts[i.city] || 0) + 1;
      });
    return Object.entries(counts)
      .filter(([, count]) => count >= 2)
      .map(([city, count]) => ({ city, count }));
  }, [filteredIncidents]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Render markers, clusters, and heatmap
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    // 1. Heatmap Mode
    if (heatmapMode && showIncidents) {
      filteredIncidents.forEach((inc) => {
        const radiusMeters = inc.severity === 'critical' ? 35000 : 22000;
        L.circle([inc.coordinates.lat, inc.coordinates.lng], {
          radius: radiusMeters,
          color: 'transparent',
          fillColor: inc.severity === 'critical' ? '#DC2626' : '#EA580C',
          fillOpacity: 0.28,
        }).addTo(group);
      });
    }

    // 2. Incident Markers / Clusters
    if (showIncidents) {
      const clusters = clusterIncidents(filteredIncidents, zoomLevel);
      clusters.forEach((cluster) => {
        if (cluster.incidents.length > 1) {
          const icon = L.divIcon({
            className: 'resqnet-cluster-icon',
            html: `<div style="background:#0F2942;color:#fff;border:2px solid #fff;border-radius:9999px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${cluster.incidents.length}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          });
          const m = L.marker([cluster.lat, cluster.lng], { icon });
          m.bindTooltip(`${cluster.incidents.length} simulated incidents in area (click to zoom)`);
          m.on('click', () => {
            map.setView([cluster.lat, cluster.lng], Math.min(12, zoomLevel + 3), {
              animate: true,
            });
          });
          m.addTo(group);
        } else {
          const inc = cluster.incidents[0];
          const color = getIncidentMarkerColor(inc);
          const isSelected = selectedIncident?.id === inc.id;
          const marker = L.circleMarker([inc.coordinates.lat, inc.coordinates.lng], {
            radius: isSelected ? 11 : 8,
            color: isSelected ? '#0F2942' : '#FFFFFF',
            weight: isSelected ? 3 : 2,
            fillColor: color,
            fillOpacity: 0.92,
          });
          marker.bindPopup(
            `<div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.4;">
              <strong>${inc.id}</strong> (${inc.severity.toUpperCase()})<br/>
              ${inc.eventType}<br/>
              <span style="color:#64748B;">${inc.locationName}, ${inc.city}</span><br/>
              <span style="color:#64748B;">Status: ${inc.status}</span>
            </div>`
          );
          marker.on('click', () => {
            setSelectedIncidentId(inc.id);
          });
          marker.addTo(group);
        }
      });
    }

    // 3. Vehicle / Device Locations (Online & Intermittent)
    if (showVehicles) {
      vehicles
        .filter((v) => v.connectivity !== 'Offline')
        .forEach((veh) => {
          const m = L.circleMarker([veh.coordinates.lat, veh.coordinates.lng], {
            radius: 5,
            color: '#0F2942',
            weight: 1.5,
            fillColor: '#10B981',
            fillOpacity: 0.85,
          });
          m.bindTooltip(
            `Vehicle ${veh.vehicleRegistration} (${veh.connectivity})<br/>Device: ${veh.deviceId}`
          );
          m.addTo(group);
        });
    }

    // 4. Offline Devices
    if (showOfflineDevices) {
      vehicles
        .filter((v) => v.connectivity === 'Offline')
        .forEach((veh) => {
          const m = L.circleMarker([veh.coordinates.lat, veh.coordinates.lng], {
            radius: 6,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: '#64748B',
            fillOpacity: 0.9,
          });
          m.bindTooltip(
            `Offline Device: ${veh.deviceId}<br/>Vehicle: ${veh.vehicleRegistration}`
          );
          m.addTo(group);
        });
    }

    // 5. Simulated Emergency Response Locations
    if (showResponseLocations) {
      SIMULATED_RESPONSE_LOCATIONS.forEach((resp) => {
        const icon = L.divIcon({
          className: 'resqnet-resp-icon',
          html: `<div style="background:#0F2942;color:#fff;border:2px solid #fff;border-radius:4px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,0.2);">H</div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
        const m = L.marker([resp.coordinates.lat, resp.coordinates.lng], { icon });
        m.bindTooltip(`${resp.name}<br/>${resp.type}`);
        m.addTo(group);
      });
    }
  }, [
    filteredIncidents,
    vehicles,
    zoomLevel,
    showIncidents,
    showVehicles,
    showOfflineDevices,
    showResponseLocations,
    heatmapMode,
    selectedIncident,
    setSelectedIncidentId,
  ]);

  const resetIndiaView = () => {
    mapRef.current?.setView([20.5937, 78.9629], 5, { animate: true });
  };

  const matchedVehicle = selectedIncident
    ? vehicles.find((v) => v.deviceId === selectedIncident.deviceId)
    : null;

  return (
    <div className="space-y-4">
      {/* DEMO DATA Banner */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-slate-800 text-[10px]">
            DEMO DATA
          </span>
          <span>
            Simulated Indian road locations & response posts. Coordinates do not represent live
            emergencies.
          </span>
        </div>
        <div className="flex items-center gap-2">
          {hotspotCities.length > 0 && (
            <span className="text-[11px] font-medium px-2 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
              Multi-Incident Zone: {hotspotCities.map((h) => `${h.city} (${h.count})`).join(', ')}
            </span>
          )}
          <button
            onClick={resetIndiaView}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Navigation className="w-3.5 h-3.5" />
            Recenter
          </button>
        </div>
      </div>

      {/* Main Map + Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Map Workspace */}
        <div className="lg:col-span-8 relative bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
          <div ref={mapContainerRef} className="w-full h-[620px]" />

          {/* Floating Control Panel */}
          <div className="absolute top-3 right-3 z-[400] w-64 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg shadow-md overflow-hidden">
            <button
              onClick={() => setControlsOpen((o) => !o)}
              className="w-full px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Map Controls & Filters
              </span>
              <span className="text-[10px] text-slate-500">{controlsOpen ? 'Hide' : 'Show'}</span>
            </button>

            {controlsOpen && (
              <div className="p-3 space-y-3 text-xs">
                {/* Layer Toggles */}
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-700 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> Layers
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600">Incidents</span>
                    <input
                      type="checkbox"
                      checked={showIncidents}
                      onChange={(e) => setShowIncidents(e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600">Online Vehicles</span>
                    <input
                      type="checkbox"
                      checked={showVehicles}
                      onChange={(e) => setShowVehicles(e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600">Offline Devices</span>
                    <input
                      type="checkbox"
                      checked={showOfflineDevices}
                      onChange={(e) => setShowOfflineDevices(e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600">Response Posts (Demo)</span>
                    <input
                      type="checkbox"
                      checked={showResponseLocations}
                      onChange={(e) => setShowResponseLocations(e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer pt-1 border-t border-slate-100">
                    <span className="text-slate-800 font-medium flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-red-600" /> Heatmap Mode
                    </span>
                    <input
                      type="checkbox"
                      checked={heatmapMode}
                      onChange={(e) => setHeatmapMode(e.target.checked)}
                    />
                  </label>
                </div>

                {/* Filters */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <select
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value as IncidentSeverity | 'all')}
                    className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="all">All Severities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as IncidentLifecycleStatus | 'all')
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white"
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
                    value={timeRange}
                    onChange={(e) => setTimeRange(e.target.value as TimeRangeFilter)}
                    className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="all">Time: All</option>
                    <option value="1h">Last 1 Hour</option>
                    <option value="24h">Last 24 Hours</option>
                    <option value="7d">Last 7 Days</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Side Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-semibold text-slate-900">
                Selected Incident Details
              </h2>
              <p className="text-xs text-slate-500">Click any map marker to inspect</p>
            </div>

            {selectedIncident ? (
              <div className="p-4 space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{selectedIncident.id}</span>
                  <SeverityBadge severity={selectedIncident.severity} />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <LifecycleStatusBadge status={selectedIncident.status} />
                  <ConnectivityBadge status={selectedIncident.deviceConnectivity} />
                </div>

                <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-semibold text-slate-900">{selectedIncident.eventType}</div>
                  <div className="text-slate-600">
                    Confidence: <strong>{selectedIncident.confidence}%</strong>
                  </div>
                  <div className="text-slate-600">
                    Vehicle: <strong>{selectedIncident.vehicleRegistration}</strong> (
                    {selectedIncident.deviceId})
                  </div>
                  <div className="text-slate-600">
                    Detected: {formatDateTime(selectedIncident.timestamp)}
                  </div>
                  {matchedVehicle && (
                    <div className="text-slate-600">
                      Last Comm: {formatRelativeTime(matchedVehicle.lastCommunication)}
                    </div>
                  )}
                </div>

                <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-800 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0F2942]" />
                    {selectedIncident.locationName}, {selectedIncident.city}
                  </div>
                  <div className="text-slate-600">
                    Coords: {selectedIncident.coordinates.lat.toFixed(4)}° N,{' '}
                    {selectedIncident.coordinates.lng.toFixed(4)}° E
                  </div>
                  <div className="text-slate-600">
                    GPS Accuracy:{' '}
                    {selectedIncident.locationMeta.gpsAccuracyMeters !== null
                      ? `±${selectedIncident.locationMeta.gpsAccuracyMeters}m`
                      : 'Unavailable'}
                  </div>
                  {nearestIncidentInfo && (
                    <div className="text-slate-600 pt-1 border-t border-slate-200 mt-1">
                      Nearest Incident ({nearestIncidentInfo.id}):{' '}
                      <strong>{nearestIncidentInfo.distanceKm} km</strong> away
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    onClick={() =>
                      mapRef.current?.setView(
                        [selectedIncident.coordinates.lat, selectedIncident.coordinates.lng],
                        13,
                        { animate: true }
                      )
                    }
                    className="w-full py-2 px-3 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Zoom to Incident
                  </button>
                  <button
                    onClick={() => navigate('/incidents')}
                    className="w-full py-2 px-3 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e] inline-flex items-center justify-center gap-1.5"
                  >
                    Open in Live Incidents <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 text-xs text-slate-500 text-center">
                No incidents match the current map filters.
              </div>
            )}
          </div>

          {/* Compact Legend */}
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-xs text-xs space-y-2">
            <div className="font-semibold text-slate-800">Marker Legend</div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Critical Collision
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" /> Potential Collision
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#CA8A04]" /> Awaiting Review
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" /> Resolved
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" /> Offline Device
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-[#0F2942]" /> Response Post (Demo)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
