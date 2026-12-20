import React, { useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, ShieldCheck, Volume2 } from 'lucide-react';
import { useAuthLanguage } from '../context/AuthLanguageContext';

type HospitalStatus = 'INCOMING' | 'ACKNOWLEDGED' | 'TRAUMA_READY' | 'HANDOVER_COMPLETE';

export const HospitalStaffPage: React.FC = () => {
  const { t, speak } = useAuthLanguage();
  const [status, setStatus] = useState<HospitalStatus>('INCOMING');
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);

  const handleAction = (next: HospitalStatus, label: string) => {
    setStatus(next);
    setConfirmMsg(label);
    speak(label);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>{t('demoNotice')}</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {t('roleHospital')} — Apex Trauma Center (Demo)
              </h2>
              <p className="text-xs text-slate-500">Status: {status}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speak(`Incoming ambulance AMB-BLR-01. Status: ${status}`)}
            className="min-h-[44px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Volume2 className="w-4 h-4" />
            {t('speak')}
          </button>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm space-y-1">
          <div className="font-bold text-slate-900">Incoming: AMB-BLR-01 (Demo)</div>
          <div className="text-slate-600">Suspected Triage: Head injury (Operator-entered)</div>
          <div className="text-slate-500 text-xs">Est. Arrival: ~13 min (No live traffic)</div>
        </div>

        {confirmMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            {confirmMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3">
          <button
            onClick={() => handleAction('ACKNOWLEDGED', t('ackIncoming'))}
            className="min-h-[56px] w-full rounded-lg bg-[#0F2942] text-white text-base font-bold hover:bg-[#173b5e] inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            {t('ackIncoming')}
          </button>
          <button
            onClick={() => handleAction('TRAUMA_READY', t('markReady'))}
            className="min-h-[56px] w-full rounded-lg border-2 border-[#0F2942] bg-white text-[#0F2942] text-base font-bold hover:bg-slate-50 inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-5 h-5" />
            {t('markReady')}
          </button>
          <button
            onClick={() => handleAction('HANDOVER_COMPLETE', t('confirmHandover'))}
            className="min-h-[56px] w-full rounded-lg bg-emerald-600 text-white text-base font-bold hover:bg-emerald-700 inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            {t('confirmHandover')}
          </button>
        </div>
      </div>
    </div>
  );
};
