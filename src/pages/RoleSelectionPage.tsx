import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Ambulance, ArrowLeft, Building2, Headphones, ShieldCheck } from 'lucide-react';
import { useAuthLanguage } from '../context/AuthLanguageContext';

export const RoleSelectionPage: React.FC = () => {
  const { t } = useAuthLanguage();
  const navigate = useNavigate();

  const roles = [
    { id: 'admin', title: t('roleAdmin'), desc: t('roleAdminDesc'), icon: ShieldCheck },
    { id: 'operator', title: t('roleOperator'), desc: t('roleOperatorDesc'), icon: Headphones },
    { id: 'ambulance', title: t('roleAmbulance'), desc: t('roleAmbulanceDesc'), icon: Ambulance },
    { id: 'hospital', title: t('roleHospital'), desc: t('roleHospitalDesc'), icon: Building2 },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-3xl space-y-6">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('brand')}
        </button>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942]">{t('chooseRole')}</h1>
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-1.5 mt-2">
              {t('demoNotice')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={r.id}
                  onClick={() => navigate(`/login/${r.id}`)}
                  className="min-h-[112px] text-left p-5 rounded-xl border border-slate-200 hover:border-[#0F2942] hover:bg-slate-50 transition-colors flex items-start gap-4"
                >
                  <div className="w-12 h-12 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-base font-bold text-slate-900">{r.title}</div>
                    <div className="text-xs text-slate-500 mt-1">{r.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
