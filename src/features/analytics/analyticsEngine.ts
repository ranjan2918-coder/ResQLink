import type { Incident, IncidentSeverity } from '../../types/resqnet';

export type EvalScenarioName =
  | 'High-impact collision'
  | 'Moderate collision'
  | 'Motorcycle fall'
  | 'Vehicle rollover'
  | 'Hard braking'
  | 'Pothole impact'
  | 'Speed breaker impact'
  | 'Normal cornering'
  | 'Sudden vehicle movement'
  | 'Sensor anomaly'
  | 'Connectivity loss';

export type EvalOutcome = 'TP' | 'FP' | 'TN' | 'FN';

export interface AnalyticsRecord {
  id: string;
  source: 'Operational Incident (Sim)' | 'Evaluation Test Case (Sim)';
  scenario: EvalScenarioName;
  category: 'Crash Candidate' | 'Non-Crash / Normal' | 'Anomaly';
  timestamp: string;
  severity: IncidentSeverity;
  confidence: number;
  latencyMs: number;
  outcome: EvalOutcome;
  falsePositiveReason?: string;
  vehicleRegistration: string;
}

const now = Date.now();
const hrsAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

const SIMULATED_TEST_CASES: AnalyticsRecord[] = [
  {
    id: 'TEST-001',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'High-impact collision',
    category: 'Crash Candidate',
    timestamp: hrsAgo(3),
    severity: 'critical',
    confidence: 95,
    latencyMs: 285,
    outcome: 'TP',
    vehicleRegistration: 'SIM-TEST-01',
  },
  {
    id: 'TEST-002',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Moderate collision',
    category: 'Crash Candidate',
    timestamp: hrsAgo(8),
    severity: 'high',
    confidence: 82,
    latencyMs: 310,
    outcome: 'TP',
    vehicleRegistration: 'SIM-TEST-02',
  },
  {
    id: 'TEST-003',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Moderate collision',
    category: 'Crash Candidate',
    timestamp: daysAgo(2),
    severity: 'high',
    confidence: 46,
    latencyMs: 410,
    outcome: 'FN',
    vehicleRegistration: 'SIM-TEST-03',
  },
  {
    id: 'TEST-004',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Motorcycle fall',
    category: 'Crash Candidate',
    timestamp: hrsAgo(14),
    severity: 'high',
    confidence: 89,
    latencyMs: 330,
    outcome: 'TP',
    vehicleRegistration: 'SIM-TEST-04',
  },
  {
    id: 'TEST-005',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Vehicle rollover',
    category: 'Crash Candidate',
    timestamp: daysAgo(1),
    severity: 'critical',
    confidence: 91,
    latencyMs: 305,
    outcome: 'TP',
    vehicleRegistration: 'SIM-TEST-05',
  },
  {
    id: 'TEST-006',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Hard braking',
    category: 'Non-Crash / Normal',
    timestamp: hrsAgo(6),
    severity: 'medium',
    confidence: 55,
    latencyMs: 260,
    outcome: 'TN',
    vehicleRegistration: 'SIM-TEST-06',
  },
  {
    id: 'TEST-007',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Pothole impact',
    category: 'Non-Crash / Normal',
    timestamp: hrsAgo(10),
    severity: 'low',
    confidence: 64,
    latencyMs: 270,
    outcome: 'FP',
    falsePositiveReason: 'Pothole impact',
    vehicleRegistration: 'SIM-TEST-07',
  },
  {
    id: 'TEST-008',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Speed breaker impact',
    category: 'Non-Crash / Normal',
    timestamp: daysAgo(3),
    severity: 'low',
    confidence: 34,
    latencyMs: 250,
    outcome: 'TN',
    vehicleRegistration: 'SIM-TEST-08',
  },
  {
    id: 'TEST-009',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Normal cornering',
    category: 'Non-Crash / Normal',
    timestamp: daysAgo(4),
    severity: 'low',
    confidence: 22,
    latencyMs: 240,
    outcome: 'TN',
    vehicleRegistration: 'SIM-TEST-09',
  },
  {
    id: 'TEST-010',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Sudden vehicle movement',
    category: 'Non-Crash / Normal',
    timestamp: daysAgo(2),
    severity: 'medium',
    confidence: 68,
    latencyMs: 295,
    outcome: 'FP',
    falsePositiveReason: 'Sudden vehicle movement',
    vehicleRegistration: 'SIM-TEST-10',
  },
  {
    id: 'TEST-011',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Sensor anomaly',
    category: 'Anomaly',
    timestamp: daysAgo(5),
    severity: 'medium',
    confidence: 61,
    latencyMs: 420,
    outcome: 'FP',
    falsePositiveReason: 'Sensor noise',
    vehicleRegistration: 'SIM-TEST-11',
  },
  {
    id: 'TEST-012',
    source: 'Evaluation Test Case (Sim)',
    scenario: 'Connectivity loss',
    category: 'Anomaly',
    timestamp: daysAgo(6),
    severity: 'medium',
    confidence: 35,
    latencyMs: 890,
    outcome: 'TN',
    vehicleRegistration: 'SIM-TEST-12',
  },
];

function mapIncidentToScenario(inc: Incident): EvalScenarioName {
  switch (inc.eventType) {
    case 'High-Impact Collision':
      return 'High-impact collision';
    case 'Moderate-Impact Collision':
      return 'Moderate collision';
    case 'Motorcycle Rollover':
      return 'Motorcycle fall';
    case 'Hard Braking':
      return 'Hard braking';
    case 'Pothole Impact':
      return 'Pothole impact';
    case 'Speed Breaker':
      return 'Speed breaker impact';
    case 'Normal Cornering':
      return 'Normal cornering';
    case 'Sensor Anomaly':
      return 'Sensor anomaly';
    case 'Connectivity Loss':
      return 'Connectivity loss';
  }
}

export function buildUnifiedAnalyticsRecords(incidents: Incident[]): AnalyticsRecord[] {
  const operational: AnalyticsRecord[] = incidents.map((inc) => {
    const scenario = mapIncidentToScenario(inc);
    const isCrash =
      inc.eventType === 'High-Impact Collision' ||
      inc.eventType === 'Moderate-Impact Collision' ||
      inc.eventType === 'Motorcycle Rollover';
    const isAnomaly =
      inc.eventType === 'Sensor Anomaly' || inc.eventType === 'Connectivity Loss';

    let outcome: EvalOutcome = 'TN';
    let fpReason: string | undefined;

    if (inc.status === 'VERIFIED' || inc.status === 'ESCALATED' || inc.status === 'RESOLVED') {
      outcome = isCrash ? 'TP' : 'FP';
    } else if (inc.status === 'FALSE_POSITIVE') {
      outcome = 'FP';
      fpReason =
        inc.eventType === 'Pothole Impact'
          ? 'Pothole impact'
          : inc.eventType === 'Speed Breaker'
            ? 'Speed breaker'
            : inc.eventType === 'Hard Braking'
              ? 'Hard braking'
              : inc.eventType === 'Sensor Anomaly'
                ? 'Sensor noise'
                : 'Uncertain event classification';
    } else {
      outcome = isCrash ? 'TP' : 'TN';
    }

    return {
      id: inc.id,
      source: 'Operational Incident (Sim)',
      scenario,
      category: isCrash ? 'Crash Candidate' : isAnomaly ? 'Anomaly' : 'Non-Crash / Normal',
      timestamp: inc.timestamp,
      severity: inc.severity,
      confidence: inc.confidence,
      latencyMs: inc.telemetry.detectionLatencyMs,
      outcome,
      falsePositiveReason: fpReason,
      vehicleRegistration: inc.vehicleRegistration,
    };
  });

  return [...operational, ...SIMULATED_TEST_CASES];
}
