import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Building2, CheckCircle2, Navigation, Stethoscope } from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';

const INJURY_OPTIONS = [
  'Head injury',
  'Spinal injury',
  'Severe bleeding',
  'Multiple trauma',
  'Fracture',
  'Chest injury',
  'Abdominal injury',
  'Burns',
  'Unspecified',
];

const DEMO_HOSPITALS = [
  {
    id: 'HOSP-BLR-01',
    name: 'Apex Trauma & Neuro Center (Demo)',
    city: 'Bengaluru',
    distanceKm: 6.4,
    estMin: 13,
    suitability: 'CONFIRMED_SUITABLE',
    confirmed: ['emergency_dept', 'trauma_care', 'neurosurgery', 'ct_mri', 'blood_bank'],
    unverified: [],
    source: 'Demo Registry (Simulated)',
  },
  {
    id: 'HOSP-BLR-02',
    name: 'Central General Hospital (Demo)',
    city: 'Bengaluru',
    distanceKm: 3.2,
    estMin: 7,
    suitability: 'NEEDS_VERIFICATION',
    confirmed: ['emergency_dept', 'trauma_care', 'ct_mri'],
    unverified: ['neurosurgery'],
    source: 'Demo Registry (Simulated)',
  },
];

export const MedicalResponsePage: React.FC = () => {
  const { incidents, selectedIncidentId } = useResQNet();
  const navigate = useNavigate();

  const activeIncident =
    incidents.find((i) => i.id === selectedIncidentId) || incidents[0] || null;

  const [selectedInjuries, setSelectedInjuries] = useState<string[]>(['Head injury']);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(DEMO_HOSPITALS[0].id);
  const [assignedMsg, setAssignedMsg] = useState<string | null>(null);

  const toggleInjury = (inj: string) => {
    setSelectedInjuries((prev) =>
      prev.includes(inj) ? prev.filter((x) => x !== inj) : [...prev, inj]
    );
  };

  const handleAssignAmbulance = () => {
    const hosp = DEMO_HOSPITALS.find((h) => h.id === selectedHospitalId);
    setAssignedMsg(
      `Simulated ambulance AMB-BLR-01 assigned to ${hosp?.name} for ${activeIncident?.id || 'incident'}.`
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>DEMO / SIMULATED TRIAGE & HOSPITAL MATCHING:</strong> Sensor data cannot diagnose
          injuries. Hospital capabilities and travel times are simulated without live bed or traffic
          data.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Triage & Injury Requirements */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#0F2942]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Medical Triage & Injury Requirements
            </h2>
          </div>

          <div className="text-xs text-slate-600">
            Active Incident:{' '}
            <strong className="text-slate-900">
              {activeIncident ? `${activeIncident.id} (${activeIncident.city})` : 'None selected'}
            </strong>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Suspected Injury Categories</div>
            <div className="flex flex-wrap gap-2">
              {INJURY_OPTIONS.map((inj) => {
                const active = selectedInjuries.includes(inj);
                return (
                  <button
                    key={inj}
                    type="button"
                    onClick={() => toggleInjury(inj)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      active
                        ? 'bg-[#0F2942] text-white border-[#0F2942]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {inj}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hospital Capability Comparison */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0F2942]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Hospital Capability Matching & Ranking
              </h2>
            </div>
            <button
              onClick={() => navigate('/ambulance')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open Ambulance Navigation
            </button>
          </div>

          <div className="space-y-3">
            {DEMO_HOSPITALS.map((h, idx) => (
              <div
                key={h.id}
                onClick={() => setSelectedHospitalId(h.id)}
                className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                  selectedHospitalId === h.id
                    ? 'border-[#0F2942] bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    #{idx + 1} {h.name}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      h.suitability === 'CONFIRMED_SUITABLE'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {h.suitability === 'CONFIRMED_SUITABLE'
                      ? 'Confirmed Suitable'
                      : 'Needs Verification'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Est. Travel: ~{h.estMin} min ({h.distanceKm} km, no live traffic) • Source:{' '}
                  {h.source}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Confirmed: {h.confirmed.join(', ')}
                  {h.unverified.length > 0 && ` • Unverified: ${h.unverified.join(', ')}`}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={handleAssignAmbulance}
              className="px-4 py-2 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
            >
              Assign Ambulance (Simulated)
            </button>
            {assignedMsg && (
              <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {assignedMsg}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
