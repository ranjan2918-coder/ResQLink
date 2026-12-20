const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

const DEFAULT_TIMEOUT_MS = 8000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    if (!res.ok) {
      let detail = `Request failed with status ${res.status}`;
      try {
        const body = await res.json();
        if (body?.detail) detail = String(body.detail);
      } catch {
        // ignore JSON parse error
      }
      throw new ApiError(detail, res.status);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out while contacting ResQNet backend.', 408);
    }
    throw new ApiError('Unable to reach ResQNet backend server.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export interface BackendVehicle {
  vehicle_id: string;
  vehicle_type: string;
  registration_reference: string;
  registration_status: string;
  created_at: string;
}

export interface BackendDevice {
  device_id: string;
  vehicle_id: string;
  battery_level: number;
  sensor_status: string;
  connectivity_status: string;
  firmware_version: string;
  last_seen_at: string;
}

export interface BackendIncident {
  incident_id: string;
  vehicle_id: string;
  device_id: string;
  event_type: string;
  detection_confidence: number;
  severity: 'critical' | 'high' | 'medium' | 'low';
  lifecycle_status:
    | 'DETECTED'
    | 'AWAITING_VERIFICATION'
    | 'UNDER_REVIEW'
    | 'VERIFIED'
    | 'FALSE_POSITIVE'
    | 'ESCALATED'
    | 'RESOLVED';
  latitude: number;
  longitude: number;
  gps_accuracy: number | null;
  detected_at: string;
  verified_at: string | null;
  resolved_at: string | null;
}

export interface BackendAuditRecord {
  audit_id: string;
  incident_id: string;
  action: string;
  previous_value: string | null;
  new_value: string;
  operator_id: string | null;
  reason: string | null;
  timestamp: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export const resqnetApi = {
  health: () => request<{ status: string }>('/health'),
  listVehicles: (limit = 100, offset = 0) =>
    request<Paginated<BackendVehicle>>(`/vehicles?limit=${limit}&offset=${offset}`),
  listDevices: (limit = 100, offset = 0) =>
    request<Paginated<BackendDevice>>(`/devices?limit=${limit}&offset=${offset}`),
  listIncidents: (limit = 100, offset = 0) =>
    request<Paginated<BackendIncident>>(`/incidents?limit=${limit}&offset=${offset}`),
  getIncidentAudit: (incidentId: string) =>
    request<BackendAuditRecord[]>(`/incidents/${incidentId}/audit`),
  createIncident: (payload: {
    vehicle_id: string;
    device_id: string;
    event_type: string;
    detection_confidence: number;
    severity: string;
    latitude: number;
    longitude: number;
    gps_accuracy?: number | null;
  }) =>
    request<BackendIncident>('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIncidentStatus: (
    incidentId: string,
    payload: {
      new_status: string;
      operator_id: string;
      action: string;
      reason?: string;
    }
  ) =>
    request<BackendIncident>(`/incidents/${incidentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
