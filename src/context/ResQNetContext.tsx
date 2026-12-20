import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  resqnetApi,
  type BackendAuditRecord,
  type BackendDevice,
  type BackendIncident,
  type BackendVehicle,
} from '../api/resqnetApi';
import { DEFAULT_SETTINGS } from '../data/mockData';
import { generateScenarioData } from '../features/incidents/simulationEngine';
import type {
  DeviceConnectivity,
  EventClassification,
  Incident,
  IncidentLifecycleStatus,
  IncidentNotification,
  OperatorSettings,
  SimulationEventType,
  VehicleCategory,
  VehicleDevice,
} from '../types/resqnet';

export type BackendConnectionStatus = 'Connected' | 'Connecting' | 'Disconnected';

const SETTINGS_STORAGE_KEY = 'resqnet_sim_settings_v2';

interface ResQNetContextValue {
  incidents: Incident[];
  vehicles: VehicleDevice[];
  settings: OperatorSettings;
  notifications: IncidentNotification[];
  connectionStatus: BackendConnectionStatus;
  apiError: string | null;
  refreshFromBackend: () => Promise<void>;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  transitionIncidentStatus: (
    incidentId: string,
    targetStatus: IncidentLifecycleStatus,
    actionLabel: string,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  simulateEvent: (eventType: SimulationEventType) => Promise<Incident | null>;
  addInvestigationNote: (incidentId: string, content: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addVehicle: (vehicle: Omit<VehicleDevice, 'id' | 'lastCommunication' | 'totalEventsToday'>) => void;
  runDeviceHealthCheck: (deviceId: string) => void;
  simulateDeviceConnectivityLoss: (deviceId: string) => void;
  simulateDeviceReconnect: (deviceId: string) => void;
  updateSettings: (partial: Partial<OperatorSettings>) => void;
  resetSimulationData: () => void;
}

const ResQNetContext = createContext<ResQNetContextValue | undefined>(undefined);

function mapBackendIncident(
  inc: BackendIncident,
  vehiclesById: Map<string, BackendVehicle>,
  devicesById: Map<string, BackendDevice>,
  audits: BackendAuditRecord[]
): Incident {
  const veh = vehiclesById.get(inc.vehicle_id);
  const dev = devicesById.get(inc.device_id);
  const eventType = (inc.event_type as EventClassification) || 'High-Impact Collision';
  const scenario = generateScenarioData(eventType);

  return {
    id: inc.incident_id,
    deviceId: inc.device_id,
    vehicleId: inc.vehicle_id,
    vehicleRegistration: veh?.registration_reference || inc.vehicle_id,
    vehicleCategory: (veh?.vehicle_type as VehicleCategory) || 'Passenger Car',
    eventType,
    severity: inc.severity,
    confidence: inc.detection_confidence,
    timestamp: inc.detected_at,
    locationName: 'Backend Geo-Coordinate',
    city: 'India',
    coordinates: { lat: inc.latitude, lng: inc.longitude },
    locationMeta: {
      gpsAccuracyMeters: inc.gps_accuracy,
      locationTimestamp: inc.detected_at,
      isStale: false,
      isUnavailable: false,
    },
    status: inc.lifecycle_status,
    deviceConnectivity: (dev?.connectivity_status as DeviceConnectivity) || 'Online',
    telemetry: scenario.telemetry,
    reasoning: scenario.reasoning,
    timeline: audits.map((a) => ({
      id: a.audit_id,
      timestamp: a.timestamp,
      actor: a.operator_id ? `Operator ${a.operator_id}` : 'ResQNet Backend',
      action: a.action,
      previousStatus: (a.previous_value as IncidentLifecycleStatus) || undefined,
      newStatus: a.new_value as IncidentLifecycleStatus,
      reason: a.reason || undefined,
    })),
    isSimulated: true,
  };
}

export const ResQNetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [vehicles, setVehicles] = useState<VehicleDevice[]>([]);
  const [notifications, setNotifications] = useState<IncidentNotification[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<BackendConnectionStatus>('Connecting');
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  const [settings, setSettings] = useState<OperatorSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  const refreshFromBackend = useCallback(async () => {
    setConnectionStatus('Connecting');
    setApiError(null);
    try {
      const [vehRes, devRes, incRes] = await Promise.all([
        resqnetApi.listVehicles(),
        resqnetApi.listDevices(),
        resqnetApi.listIncidents(),
      ]);

      const vehMap = new Map(vehRes.items.map((v) => [v.vehicle_id, v]));
      const devMap = new Map(devRes.items.map((d) => [d.device_id, d]));

      const mappedVehicles: VehicleDevice[] = devRes.items.map((d) => {
        const v = vehMap.get(d.vehicle_id);
        return {
          id: d.vehicle_id,
          deviceId: d.device_id,
          vehicleRegistration: v?.registration_reference || d.vehicle_id,
          vehicleCategory: (v?.vehicle_type as VehicleCategory) || 'Passenger Car',
          makeModel: 'Fleet Unit',
          connectivity: (d.connectivity_status as DeviceConnectivity) || 'Online',
          batteryPercent: d.battery_level,
          lastCommunication: d.last_seen_at,
          installationStatus: 'Active',
          firmwareVersion: d.firmware_version,
          city: 'India',
          coordinates: { lat: 12.9716, lng: 77.5946 },
          totalEventsToday: incRes.items.filter((i) => i.device_id === d.device_id).length,
          health: d.connectivity_status === 'Offline' ? 'Offline' : 'Healthy',
        };
      });

      const auditsList = await Promise.all(
        incRes.items.map((inc) =>
          resqnetApi.getIncidentAudit(inc.incident_id).catch(() => [])
        )
      );

      const mappedIncidents = incRes.items.map((inc, idx) =>
        mapBackendIncident(inc, vehMap, devMap, auditsList[idx])
      );

      setVehicles(mappedVehicles);
      setIncidents(mappedIncidents);
      setConnectionStatus('Connected');
    } catch (err) {
      setConnectionStatus('Disconnected');
      setApiError(err instanceof Error ? err.message : 'Backend unavailable');
      setVehicles([]);
      setIncidents([]);
    }
  }, []);

  useEffect(() => {
    refreshFromBackend();
  }, [refreshFromBackend]);

  const transitionIncidentStatus = async (
    incidentId: string,
    targetStatus: IncidentLifecycleStatus,
    actionLabel: string,
    reason?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      await resqnetApi.updateIncidentStatus(incidentId, {
        new_status: targetStatus,
        operator_id: settings.operatorId,
        action: actionLabel,
        reason,
      });
      await refreshFromBackend();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to update status',
      };
    }
  };

  const simulateEvent = async (eventType: SimulationEventType): Promise<Incident | null> => {
    const targetDevice = vehicles[0];
    if (!targetDevice) return null;
    const scenario = generateScenarioData(eventType);
    try {
      const created = await resqnetApi.createIncident({
        vehicle_id: targetDevice.id,
        device_id: targetDevice.deviceId,
        event_type: eventType,
        detection_confidence: scenario.confidence,
        severity: scenario.severity,
        latitude: 12.9716,
        longitude: 77.5946,
        gps_accuracy: scenario.gpsAccuracyMeters,
      });
      await refreshFromBackend();
      return incidents.find((i) => i.id === created.incident_id) || null;
    } catch {
      return null;
    }
  };

  const addInvestigationNote = (incidentId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const nowIso = new Date().toISOString();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              investigationNotes: [
                ...(inc.investigationNotes || []),
                {
                  id: `NOTE-${Date.now()}`,
                  timestamp: nowIso,
                  operatorId: settings.operatorId,
                  operatorName: settings.operatorName,
                  content: trimmed,
                },
              ],
            }
          : inc
      )
    );
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const addVehicle = (
    vehicle: Omit<VehicleDevice, 'id' | 'lastCommunication' | 'totalEventsToday'>
  ) => {
    const nowIso = new Date().toISOString();
    setVehicles((prev) => [
      {
        ...vehicle,
        id: `VEH-${101 + prev.length}`,
        lastCommunication: nowIso,
        totalEventsToday: 0,
      },
      ...prev,
    ]);
  };

  const runDeviceHealthCheck = (deviceId: string) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.deviceId === deviceId ? { ...v, lastCommunication: new Date().toISOString() } : v
      )
    );
  };

  const simulateDeviceConnectivityLoss = (deviceId: string) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.deviceId === deviceId ? { ...v, connectivity: 'Offline', health: 'Offline' } : v
      )
    );
  };

  const simulateDeviceReconnect = (deviceId: string) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.deviceId === deviceId ? { ...v, connectivity: 'Online', health: 'Healthy' } : v
      )
    );
  };

  const updateSettings = (partial: Partial<OperatorSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const resetSimulationData = () => {
    refreshFromBackend();
  };

  return (
    <ResQNetContext.Provider
      value={{
        incidents,
        vehicles,
        settings,
        notifications,
        connectionStatus,
        apiError,
        refreshFromBackend,
        selectedIncidentId,
        setSelectedIncidentId,
        globalSearch,
        setGlobalSearch,
        transitionIncidentStatus,
        simulateEvent,
        addInvestigationNote,
        markNotificationRead,
        markAllNotificationsRead,
        addVehicle,
        runDeviceHealthCheck,
        simulateDeviceConnectivityLoss,
        simulateDeviceReconnect,
        updateSettings,
        resetSimulationData,
      }}
    >
      {children}
    </ResQNetContext.Provider>
  );
};

export function useResQNet(): ResQNetContextValue {
  const ctx = useContext(ResQNetContext);
  if (!ctx) {
    throw new Error('useResQNet must be used within a ResQNetProvider');
  }
  return ctx;
}
