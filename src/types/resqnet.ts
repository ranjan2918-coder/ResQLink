export type IncidentSeverity = 'critical' | 'high' | 'medium' | 'low';

export type EventClassification =
  | 'High-Impact Collision'
  | 'Moderate-Impact Collision'
  | 'Motorcycle Rollover'
  | 'Hard Braking'
  | 'Pothole Impact'
  | 'Speed Breaker'
  | 'Normal Cornering'
  | 'Sensor Anomaly'
  | 'Connectivity Loss';

export type IncidentLifecycleStatus =
  | 'DETECTED'
  | 'AWAITING_VERIFICATION'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'FALSE_POSITIVE'
  | 'ESCALATED'
  | 'RESOLVED';

export type DeviceConnectivity = 'Online' | 'Intermittent' | 'Offline';

export type VehicleCategory =
  | 'Two-Wheeler'
  | 'Motorcycle'
  | 'Scooter'
  | 'Car'
  | 'Passenger Car'
  | 'Commercial Vehicle'
  | 'Commercial Van'
  | 'Heavy Truck'
  | 'Bus'
  | 'Fleet Taxi';

export type DeviceHealthStatus = 'Healthy' | 'Warning' | 'Critical' | 'Offline';

export type SensorUnitStatus = 'OK' | 'Fault' | 'Calibration Needed' | 'Offline';

export interface DeviceCommLogEntry {
  id: string;
  timestamp: string;
  type:
    | 'Sync'
    | 'Connectivity Loss'
    | 'Reconnection'
    | 'GPS Update'
    | 'Battery Warning'
    | 'Sensor Fault'
    | 'Health Check';
  message: string;
}

export type InstallationStatus = 'Active' | 'Maintenance' | 'Pending Calibration';

export interface SensorWaveformPoint {
  tMs: number;
  accelX: number;
  accelY: number;
  accelZ: number;
  accelMag: number;
  gyroMag: number;
}

export interface TelemetryEvidence {
  accelX: number;
  accelY: number;
  accelZ: number;
  peakAccelerationG: number;
  gyroX: number;
  gyroY: number;
  gyroZ: number;
  jerkGPerSec: number;
  orientationChangeDeg: number;
  preImpactSpeedKmh: number;
  postImpactSpeedKmh: number;
  postImpactMovement: 'Stationary' | 'Slow Roll (<5 km/h)' | 'Normal Motion Resumed' | 'Unknown';
  detectionLatencyMs: number;
  waveform: SensorWaveformPoint[];
}

export interface DetectionReasoning {
  summary: string;
  supportingEvidence: string[];
  contradictoryEvidence: string[];
}

export interface LocationMetadata {
  gpsAccuracyMeters: number | null;
  locationTimestamp: string;
  isStale: boolean;
  isUnavailable: boolean;
}

export interface IncidentTimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  previousStatus?: IncidentLifecycleStatus;
  newStatus?: IncidentLifecycleStatus;
  reason?: string;
  note?: string;
}

export interface InvestigationNote {
  id: string;
  timestamp: string;
  operatorId: string;
  operatorName: string;
  content: string;
}

export interface Incident {
  id: string;
  deviceId: string;
  vehicleId: string;
  vehicleRegistration: string;
  vehicleCategory: VehicleCategory;
  eventType: EventClassification;
  severity: IncidentSeverity;
  confidence: number; // 0-100
  timestamp: string; // ISO string
  locationName: string;
  city: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  locationMeta: LocationMetadata;
  status: IncidentLifecycleStatus;
  deviceConnectivity: DeviceConnectivity;
  telemetry: TelemetryEvidence;
  reasoning: DetectionReasoning;
  timeline: IncidentTimelineEntry[];
  investigationNotes?: InvestigationNote[];
  escalatedAt?: string;
  isSimulated: boolean;
}

export type NotificationKind =
  | 'new_candidate'
  | 'high_priority'
  | 'verification_reminder'
  | 'connectivity_warning'
  | 'escalation_confirmation';

export interface IncidentNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  incidentId: string;
  timestamp: string;
  read: boolean;
}

export interface VehicleDevice {
  id: string;
  deviceId: string;
  vehicleRegistration: string;
  vehicleCategory: VehicleCategory;
  makeModel: string;
  connectivity: DeviceConnectivity;
  batteryPercent: number;
  lastCommunication: string; // ISO string
  installationStatus: InstallationStatus;
  firmwareVersion: string;
  city: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  totalEventsToday: number;
  health?: DeviceHealthStatus;
  installationDate?: string;
  accelerometerStatus?: SensorUnitStatus;
  gyroscopeStatus?: SensorUnitStatus;
  gpsStatus?: SensorUnitStatus;
  calibrationStatus?: 'Calibrated' | 'Pending';
  commLogs?: DeviceCommLogEntry[];
}

export type DemoOperatorRole =
  | 'Administrator'
  | 'Emergency Operator'
  | 'Analyst'
  | 'Viewer';

export interface DemoOperatorAccount {
  id: string;
  name: string;
  role: DemoOperatorRole;
  status: 'Active' | 'Inactive';
  lastActive: string;
}

export interface OperatorSettings {
  operatorName: string;
  operatorRole: string;
  operatorId: string;
  shiftRegion: string;
  // General
  platformName: string;
  organizationName: string;
  defaultLandingPage: '/' | '/incidents' | '/map' | '/analytics';
  timeZone: string;
  dateTimeFormat: '24h' | '12h';
  // Detection (Simulated)
  impactThresholdG: number;
  angularVelocityThresholdDegPerSec: number;
  jerkThresholdGPerSec: number;
  confidenceThresholdPercent: number;
  verificationCountdownSec: number;
  classificationSensitivity: 'Low' | 'Balanced' | 'High';
  // Alerts
  soundAlerts: boolean;
  desktopNotifications: boolean;
  criticalOnlyAlerts: boolean;
  potentialIncidentAlerts: boolean;
  deviceOfflineAlerts: boolean;
  lowBatteryWarnings: boolean;
  sensorFaultNotifications: boolean;
  // Connectivity & Simulation
  autoRefreshIntervalSec: number;
  offlineTimeoutSec: number;
  simulationEnabled: boolean;
  simulationFrequencySec: number;
  compactTableMode: boolean;
}

export type SimulationEventType = EventClassification;
