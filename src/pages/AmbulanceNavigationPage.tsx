import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useAuthLanguage } from '../context/AuthLanguageContext';

type DriverStatus =
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'NAVIGATING'
  | 'AT_SCENE'
  | 'PATIENT_PICKED_UP'
  | 'ROUTE_OBSTRUCTION'
  | 'ARRIVED_HOSPITAL';

export const AmbulanceNavigationPage: React.FC = () => {
  const { t, speak } = useAuthLanguage();
  const [status, setStatus] = useState<DriverStatus>('ASSIGNED');
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);

  const handleAction = (next: DriverStatus, label: string) => {
    setStatus(next);
    setConfirmMsg(label);
    speak(label);
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>DEMO AMBULANCE INTERFACE:</strong> {t('demoNotice')}
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="w-5 h-5 text-[#0F2942]" />
            <h2 className="text-base font-bold text-slate-900">AMB-BLR-01</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speak(`${t('acceptAssignment')}. Outer Ring Road, Bengaluru.`)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <Volume2 className="w-4 h-4" />
              {t('speak')}
            </button>
            <span className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">
              {status}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <MapPin className="w-4 h-4 text-red-600 shrink-0" />
            Outer Ring Road, Marathahalli, Bengaluru
          </div>
          <div className="text-slate-700 text-xs">
            Hospital: <strong>Apex Trauma & Neuro Center (Demo)</strong>
          </div>
          <div className="text-slate-500 text-xs">6.4 km • ~13 min (No live traffic)</div>
        </div>

        {confirmMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            {confirmMsg}
          </div>
        )}

        {/* Large >=56px Accessible Driver Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            onClick={() => handleAction('ACCEPTED', t('acceptAssignment'))}
            className="min-h-[56px] px-4 rounded-lg bg-[#0F2942] text-white text-sm font-bold hover:bg-[#173b5e] inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            {t('acceptAssignment')}
          </button>
          <button
            onClick={() => handleAction('NAVIGATING', t('startNavigation'))}
            className="min-h-[56px] px-4 rounded-lg border-2 border-[#0F2942] bg-white text-[#0F2942] text-sm font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-2"
          >
            <Navigation className="w-5 h-5" />
            {t('startNavigation')}
          </button>
          <button
            onClick={() => handleAction('AT_SCENE', t('confirmAtScene'))}
            className="min-h-[56px] px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-2"
          >
            <MapPin className="w-5 h-5" />
            {t('confirmAtScene')}
          </button>
          <button
            onClick={() => handleAction('PATIENT_PICKED_UP', t('confirmPickup'))}
            className="min-h-[56px] px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-2"
          >
            <UserCheck className="w-5 h-5" />
            {t('confirmPickup')}
          </button>
          <button
            onClick={() => handleAction('ROUTE_OBSTRUCTION', t('reportObstruction'))}
            className="min-h-[56px] px-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-bold hover:bg-amber-100 inline-flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-5 h-5" />
            {t('reportObstruction')}
          </button>
          <button
            onClick={() => handleAction('ARRIVED_HOSPITAL', t('arrivedHospital'))}
            className="min-h-[56px] px-4 rounded-lg bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            {t('arrivedHospital')}
          </button>
        </div>
      </div>
    </div>
  );
};
