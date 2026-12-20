import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ambulance,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Headphones,
  ShieldCheck,
} from 'lucide-react';
import { ROLE_HOME, useAuthLanguage, type UserRole } from '../context/AuthLanguageContext';

export const RoleLoginPage: React.FC = () => {
  const { role } = useParams<{ role: string }>();
  const validRole: UserRole =
    role === 'admin' || role === 'operator' || role === 'ambulance' || role === 'hospital'
      ? role
      : 'operator';

  const { t, loginDemo } = useAuthLanguage();
  const navigate = useNavigate();

  const [userId, setUserId] = useState(`${validRole}-demo-01`);
  const [password, setPassword] = useState('demo1234');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleMeta: Record<UserRole, { title: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = {
    admin: { title: t('roleAdmin'), desc: t('roleAdminDesc'), icon: ShieldCheck },
    operator: { title: t('roleOperator'), desc: t('roleOperatorDesc'), icon: Headphones },
    ambulance: { title: t('roleAmbulance'), desc: t('roleAmbulanceDesc'), icon: Ambulance },
    hospital: { title: t('roleHospital'), desc: t('roleHospitalDesc'), icon: Building2 },
  };

  const meta = roleMeta[validRole];
  const Icon = meta.icon;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim() || !password.trim()) {
      setError('Please enter both User ID and Password.');
      return;
    }
    loginDemo(validRole, userId);
    navigate(ROLE_HOME[validRole], { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <button
          onClick={() => navigate('/roles')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('backToRoles')}
        </button>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{meta.title}</h1>
              <p className="text-xs text-slate-500">{meta.desc}</p>
            </div>
          </div>

          <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Demo Authentication:</strong> Not production security.
          </div>

          {error && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('username')}
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full min-h-[52px] px-4 border border-slate-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('password')}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[52px] pl-4 pr-12 border border-slate-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[56px] rounded-lg bg-[#0F2942] text-white text-base font-bold hover:bg-[#173b5e]"
          >
            {t('loginBtn')}
          </button>
        </form>
      </div>
    </div>
  );
};
