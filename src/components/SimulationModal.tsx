import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bike,
  Car,
  Cpu,
  Gauge,
  Navigation,
  Radio,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import type { SimulationEventType } from '../types/resqnet';

interface SimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const EVENT_OPTIONS: {
  type: SimulationEventType;
  label: string;
  description: string;
  category: 'Crash Candidate' | 'Normal / Non-Crash' | 'Anomaly / Telemetry';
  icon: React.ReactNode;
}[] = [
  {
    type: 'High-Impact Collision',
    label: 'High-Impact Collision',
    description: 'Sudden >10G pulse, GNSS speed drop to 0, stationary post-impact.',
    category: 'Crash Candidate',
    icon: <ShieldAlert className="w-5 h-5 text-red-600" />,
  },
  {
    type: 'Moderate-Impact Collision',
    label: 'Moderate-Impact Collision',
    description: 'Multi-axis impact (~7.7G), speed reduction with slow roll.',
    category: 'Crash Candidate',
    icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
  },
  {
    type: 'Motorcycle Rollover',
    label: 'Motorcycle Rollover',
    description: 'High roll-axis gyro (215°/s), 82° tilt, stationary post-event.',
    category: 'Crash Candidate',
    icon: <Bike className="w-5 h-5 text-amber-600" />,
  },
  {
    type: 'Hard Braking',
    label: 'Hard Braking',
    description: 'Gradual negative longitudinal accel (-2.9G), normal motion resumed.',
    category: 'Normal / Non-Crash',
    icon: <Gauge className="w-5 h-5 text-blue-600" />,
  },
  {
    type: 'Pothole Impact',
    label: 'Pothole Impact',
    description: 'Short vertical Z-axis shock (+3.4G), uninterrupted speed.',
    category: 'Normal / Non-Crash',
    icon: <Activity className="w-5 h-5 text-slate-600" />,
  },
  {
    type: 'Speed Breaker',
    label: 'Speed Breaker',
    description: 'Low-severity vertical pitch/bounce (+2.1G), normal driving.',
    category: 'Normal / Non-Crash',
    icon: <Car className="w-5 h-5 text-slate-600" />,
  },
  {
    type: 'Normal Cornering',
    label: 'Normal Cornering',
    description: 'Smooth lateral Y-axis force (1.6G) and yaw rate; no impact.',
    category: 'Normal / Non-Crash',
    icon: <Navigation className="w-5 h-5 text-slate-600" />,
  },
  {
    type: 'Sensor Anomaly',
    label: 'Sensor Anomaly',
    description: 'Single-axis IMU spike with zero gyro response; contradictory evidence.',
    category: 'Anomaly / Telemetry',
    icon: <Cpu className="w-5 h-5 text-amber-600" />,
  },
  {
    type: 'Connectivity Loss',
    label: 'Connectivity Loss',
    description: 'Abrupt telemetry interruption; GNSS unavailable/stale.',
    category: 'Anomaly / Telemetry',
    icon: <WifiOff className="w-5 h-5 text-red-600" />,
  },
];

export const SimulationModal: React.FC<SimulationModalProps> = ({ isOpen, onClose }) => {
  const { simulateEvent, setSelectedIncidentId } = useResQNet();
  const navigate = useNavigate();
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleTrigger = async (type: SimulationEventType) => {
    const created = await simulateEvent(type);
    if (created) {
      setLastCreatedId(created.id);
      setSelectedIncidentId(created.id);
    }
  };

  const handleViewIncident = () => {
    onClose();
    navigate('/incidents');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-[#0F2942]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                IoT Event Simulation Engine (Demonstration Mode)
              </h2>
              <p className="text-xs text-slate-500">
                Generates internally consistent simulated telemetry. Normal events never auto-verify.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
            aria-label="Close simulator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto">
          {EVENT_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              onClick={() => handleTrigger(opt.type)}
              className="text-left p-3.5 rounded-lg border border-slate-200 hover:border-[#0F2942] hover:bg-slate-50/80 transition-colors flex items-start gap-2.5 group"
            >
              <div className="mt-0.5 shrink-0">{opt.icon}</div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 group-hover:text-[#0F2942]">
                  {opt.label}
                </div>
                <span
                  className={`inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    opt.category === 'Crash Candidate'
                      ? 'bg-red-50 text-red-700'
                      : opt.category === 'Anomaly / Telemetry'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {opt.category}
                </span>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  {opt.description}
                </p>
              </div>
            </button>
          ))}
        </div>

        {lastCreatedId && (
          <div className="mx-5 mb-5 p-3 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-emerald-800">
              Simulated event <span className="font-semibold">{lastCreatedId}</span> generated and
              added to Live Incidents.
            </div>
            <button
              onClick={handleViewIncident}
              className="px-3 py-1.5 rounded bg-[#0F2942] text-white text-xs font-medium hover:bg-[#173b5e] shrink-0"
            >
              Inspect in Live Incidents
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
