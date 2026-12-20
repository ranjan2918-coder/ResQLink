import type {
  DetectionReasoning,
  DeviceConnectivity,
  EventClassification,
  IncidentLifecycleStatus,
  IncidentSeverity,
  SensorWaveformPoint,
  TelemetryEvidence,
} from '../../types/resqnet';

export const VALID_TRANSITIONS: Record<IncidentLifecycleStatus, IncidentLifecycleStatus[]> = {
  DETECTED: ['AWAITING_VERIFICATION', 'UNDER_REVIEW', 'FALSE_POSITIVE'],
  AWAITING_VERIFICATION: ['UNDER_REVIEW', 'VERIFIED', 'FALSE_POSITIVE'],
  UNDER_REVIEW: ['VERIFIED', 'FALSE_POSITIVE'],
  VERIFIED: ['ESCALATED', 'RESOLVED'],
  FALSE_POSITIVE: ['RESOLVED'],
  ESCALATED: ['RESOLVED'],
  RESOLVED: [],
};

export function isValidTransition(
  from: IncidentLifecycleStatus,
  to: IncidentLifecycleStatus
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

function buildWaveform(
  peakX: number,
  peakY: number,
  peakZ: number,
  peakGyro: number,
  pulseShape: 'sharp' | 'gradual' | 'vertical' | 'rollover' | 'flat'
): SensorWaveformPoint[] {
  const points: SensorWaveformPoint[] = [];
  for (let i = 0; i <= 20; i++) {
    const tMs = (i - 6) * 50; // -300ms to +700ms
    let factor = 0.05;
    if (pulseShape === 'sharp') {
      factor = i === 6 ? 1 : i === 7 ? 0.55 : i === 5 ? 0.25 : 0.04;
    } else if (pulseShape === 'gradual') {
      factor = i >= 4 && i <= 12 ? Math.sin(((i - 4) / 8) * Math.PI) * 0.85 : 0.05;
    } else if (pulseShape === 'vertical') {
      factor = i === 6 ? 1 : i === 7 ? 0.2 : 0.05;
    } else if (pulseShape === 'rollover') {
      factor = i >= 5 && i <= 11 ? 0.7 + 0.3 * Math.sin((i - 5) * 0.8) : 0.08;
    } else {
      factor = 0.03;
    }

    const ax = Number((peakX * factor).toFixed(2));
    const ay = Number((peakY * factor).toFixed(2));
    const az = Number((1.0 + peakZ * factor).toFixed(2));
    const accelMag = Number(Math.sqrt(ax * ax + ay * ay + az * az).toFixed(2));
    const gyroMag = Number((peakGyro * factor).toFixed(1));

    points.push({ tMs, accelX: ax, accelY: ay, accelZ: az, accelMag, gyroMag });
  }
  return points;
}

export interface ScenarioOutput {
  severity: IncidentSeverity;
  confidence: number;
  initialStatus: IncidentLifecycleStatus;
  connectivity: DeviceConnectivity;
  isStaleLocation: boolean;
  isUnavailableLocation: boolean;
  gpsAccuracyMeters: number | null;
  telemetry: TelemetryEvidence;
  reasoning: DetectionReasoning;
}

export function generateScenarioData(eventType: EventClassification): ScenarioOutput {
  switch (eventType) {
    case 'High-Impact Collision': {
      const accelX = -10.8;
      const accelY = 3.4;
      const accelZ = 2.6;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'critical',
        confidence: 94,
        initialStatus: 'AWAITING_VERIFICATION',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 4.5,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 112,
          gyroY: 84,
          gyroZ: 95,
          jerkGPerSec: 185,
          orientationChangeDeg: 38,
          preImpactSpeedKmh: 72,
          postImpactSpeedKmh: 0,
          postImpactMovement: 'Stationary',
          detectionLatencyMs: 290,
          waveform: buildWaveform(accelX, accelY, accelZ, 168, 'sharp'),
        },
        reasoning: {
          summary:
            'Sudden high-magnitude longitudinal deceleration pulse followed by stationary post-event state.',
          supportingEvidence: [
            `Abnormal impact pulse detected (${mag} G peak magnitude)`,
            'GNSS speed dropped from 72 km/h to 0 km/h',
            'Significant rotational movement observed (38° orientation shift)',
            'GNSS location available with 4.5m accuracy',
          ],
          contradictoryEvidence: [],
        },
      };
    }

    case 'Moderate-Impact Collision': {
      const accelX = -6.9;
      const accelY = 2.8;
      const accelZ = 1.9;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'high',
        confidence: 81,
        initialStatus: 'AWAITING_VERIFICATION',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 6.2,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 54,
          gyroY: 42,
          gyroZ: 48,
          jerkGPerSec: 96,
          orientationChangeDeg: 19,
          preImpactSpeedKmh: 48,
          postImpactSpeedKmh: 3,
          postImpactMovement: 'Slow Roll (<5 km/h)',
          detectionLatencyMs: 320,
          waveform: buildWaveform(accelX, accelY, accelZ, 83, 'sharp'),
        },
        reasoning: {
          summary:
            'Moderate multi-axis impact signature with significant speed reduction; requires human verification.',
          supportingEvidence: [
            `Impact pulse exceeded candidate threshold (${mag} G)`,
            'Pre-event speed 48 km/h reduced to <5 km/h',
          ],
          contradictoryEvidence: [
            'Vehicle exhibited slow roll (<5 km/h) rather than immediate full stop',
          ],
        },
      };
    }

    case 'Motorcycle Rollover': {
      const accelX = -4.2;
      const accelY = 5.8;
      const accelZ = 3.1;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'high',
        confidence: 87,
        initialStatus: 'AWAITING_VERIFICATION',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 5.0,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 215,
          gyroY: 68,
          gyroZ: 110,
          jerkGPerSec: 110,
          orientationChangeDeg: 82,
          preImpactSpeedKmh: 42,
          postImpactSpeedKmh: 0,
          postImpactMovement: 'Stationary',
          detectionLatencyMs: 340,
          waveform: buildWaveform(accelX, accelY, accelZ, 250, 'rollover'),
        },
        reasoning: {
          summary:
            'Abnormal two-wheeler roll rate and 82° orientation change with stationary post-event state.',
          supportingEvidence: [
            'High roll-axis gyroscope reading (215°/s)',
            'Significant orientation change (82° tilt)',
            'Post-event state: Stationary',
          ],
          contradictoryEvidence: [],
        },
      };
    }

    case 'Hard Braking': {
      const accelX = -2.9;
      const accelY = 0.4;
      const accelZ = 0.3;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'medium',
        confidence: 52,
        initialStatus: 'DETECTED',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 5.5,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 8,
          gyroY: 16,
          gyroZ: 6,
          jerkGPerSec: 24,
          orientationChangeDeg: 4,
          preImpactSpeedKmh: 62,
          postImpactSpeedKmh: 28,
          postImpactMovement: 'Normal Motion Resumed',
          detectionLatencyMs: 265,
          waveform: buildWaveform(accelX, accelY, accelZ, 19, 'gradual'),
        },
        reasoning: {
          summary:
            'Gradual negative longitudinal acceleration consistent with emergency braking; no collision signature.',
          supportingEvidence: ['Sustained negative X-axis deceleration (-2.9 G)'],
          contradictoryEvidence: [
            'Limited rotational movement (4° orientation change)',
            'Vehicle resumed normal motion (28 km/h)',
          ],
        },
      };
    }

    case 'Pothole Impact': {
      const accelX = -0.6;
      const accelY = 0.5;
      const accelZ = 3.4;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'low',
        confidence: 38,
        initialStatus: 'DETECTED',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 7.0,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 14,
          gyroY: 22,
          gyroZ: 7,
          jerkGPerSec: 48,
          orientationChangeDeg: 5,
          preImpactSpeedKmh: 38,
          postImpactSpeedKmh: 36,
          postImpactMovement: 'Normal Motion Resumed',
          detectionLatencyMs: 275,
          waveform: buildWaveform(accelX, accelY, accelZ, 27, 'vertical'),
        },
        reasoning: {
          summary:
            'Short vertical Z-axis suspension shock pulse with uninterrupted forward speed.',
          supportingEvidence: ['Short vertical acceleration spike (+3.4 G Z-axis)'],
          contradictoryEvidence: [
            'Minimal longitudinal deceleration (-0.6 G)',
            'Vehicle maintained speed (38 → 36 km/h)',
          ],
        },
      };
    }

    case 'Speed Breaker': {
      const accelX = -0.4;
      const accelY = 0.2;
      const accelZ = 2.1;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'low',
        confidence: 29,
        initialStatus: 'DETECTED',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 6.0,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 6,
          gyroY: 18,
          gyroZ: 4,
          jerkGPerSec: 18,
          orientationChangeDeg: 3,
          preImpactSpeedKmh: 26,
          postImpactSpeedKmh: 24,
          postImpactMovement: 'Normal Motion Resumed',
          detectionLatencyMs: 250,
          waveform: buildWaveform(accelX, accelY, accelZ, 19, 'vertical'),
        },
        reasoning: {
          summary: 'Low-severity vertical pitch/bounce characteristic of a road speed breaker.',
          supportingEvidence: ['Minor vertical Z-axis pulse (+2.1 G)'],
          contradictoryEvidence: [
            'Low pre-event speed (26 km/h)',
            'Normal motion continued without interruption',
          ],
        },
      };
    }

    case 'Normal Cornering': {
      const accelX = -0.3;
      const accelY = 1.6;
      const accelZ = 0.2;
      const mag = Number(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(1));
      return {
        severity: 'low',
        confidence: 22,
        initialStatus: 'DETECTED',
        connectivity: 'Online',
        isStaleLocation: false,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 5.0,
        telemetry: {
          accelX,
          accelY,
          accelZ,
          peakAccelerationG: mag,
          gyroX: 12,
          gyroY: 5,
          gyroZ: 34,
          jerkGPerSec: 11,
          orientationChangeDeg: 8,
          preImpactSpeedKmh: 34,
          postImpactSpeedKmh: 32,
          postImpactMovement: 'Normal Motion Resumed',
          detectionLatencyMs: 240,
          waveform: buildWaveform(accelX, accelY, accelZ, 36, 'gradual'),
        },
        reasoning: {
          summary: 'Smooth lateral acceleration and yaw rate consistent with normal cornering.',
          supportingEvidence: ['Moderate lateral Y-axis force (1.6 G)'],
          contradictoryEvidence: [
            'No impact jerk spike (11 G/s)',
            'Normal vehicle motion maintained',
          ],
        },
      };
    }

    case 'Sensor Anomaly': {
      return {
        severity: 'medium',
        confidence: 41,
        initialStatus: 'AWAITING_VERIFICATION',
        connectivity: 'Intermittent',
        isStaleLocation: true,
        isUnavailableLocation: false,
        gpsAccuracyMeters: 28.0,
        telemetry: {
          accelX: 0.2,
          accelY: -0.1,
          accelZ: 9.8,
          peakAccelerationG: 9.8,
          gyroX: 0,
          gyroY: 0,
          gyroZ: 0,
          jerkGPerSec: 140,
          orientationChangeDeg: 0,
          preImpactSpeedKmh: 45,
          postImpactSpeedKmh: 45,
          postImpactMovement: 'Normal Motion Resumed',
          detectionLatencyMs: 410,
          waveform: buildWaveform(0.2, -0.1, 8.8, 0, 'flat'),
        },
        reasoning: {
          summary:
            'Single-axis IMU spike with zero gyroscope response; likely sensor glitch or mounting vibration.',
          supportingEvidence: ['Single-axis Z-spike recorded'],
          contradictoryEvidence: [
            'Zero gyroscope rotation across all three axes',
            'GNSS speed unchanged (45 km/h)',
            'Stale GNSS fix (28m accuracy)',
          ],
        },
      };
    }

    case 'Connectivity Loss': {
      return {
        severity: 'medium',
        confidence: 35,
        initialStatus: 'AWAITING_VERIFICATION',
        connectivity: 'Offline',
        isStaleLocation: true,
        isUnavailableLocation: true,
        gpsAccuracyMeters: null,
        telemetry: {
          accelX: -0.8,
          accelY: 0.3,
          accelZ: 0.5,
          peakAccelerationG: 1.3,
          gyroX: 4,
          gyroY: 3,
          gyroZ: 2,
          jerkGPerSec: 8,
          orientationChangeDeg: 2,
          preImpactSpeedKmh: 52,
          postImpactSpeedKmh: 0,
          postImpactMovement: 'Unknown',
          detectionLatencyMs: 920,
          waveform: buildWaveform(-0.8, 0.3, 0.5, 5, 'flat'),
        },
        reasoning: {
          summary:
            'Device heartbeat lost unexpectedly; last known telemetry does not confirm a collision.',
          supportingEvidence: ['Abrupt telemetry stream interruption'],
          contradictoryEvidence: [
            'No impact acceleration pulse detected (1.3 G)',
            'GNSS location unavailable / stale',
          ],
        },
      };
    }
  }
}
