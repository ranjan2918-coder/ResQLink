import React, { createContext, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, type Language } from '../i18n/translations';

export type UserRole = 'admin' | 'operator' | 'ambulance' | 'hospital';

export interface DemoSession {
  role: UserRole;
  userId: string;
  displayName: string;
}

interface AuthLanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  speak: (text: string) => void;
  session: DemoSession | null;
  loginDemo: (role: UserRole, userId: string) => void;
  logout: () => void;
}

const AuthLanguageContext = createContext<AuthLanguageContextValue | undefined>(undefined);

const LANG_KEY = 'resqnet_lang_v1';
const SESSION_KEY = 'resqnet_demo_session_v1';

export const ROLE_HOME: Record<UserRole, string> = {
  admin: '/overview',
  operator: '/incidents',
  ambulance: '/ambulance',
  hospital: '/hospital',
};

export const AuthLanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'ta' ? 'ta' : 'en';
  });

  const [session, setSession] = useState<DemoSession | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as DemoSession) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem(LANG_KEY, language);
  }, [language]);

  useEffect(() => {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [session]);

  const t = (key: string): string => {
    return TRANSLATIONS[language][key] || TRANSLATIONS.en[key] || key;
  };

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const loginDemo = (role: UserRole, userId: string) => {
    const names: Record<UserRole, string> = {
      admin: 'Control Room Admin (Demo)',
      operator: 'Emergency Operator (Demo)',
      ambulance: 'Ambulance Driver (Demo)',
      hospital: 'Hospital Staff (Demo)',
    };
    setSession({ role, userId: userId.trim() || `${role}-demo`, displayName: names[role] });
  };

  const logout = () => {
    setSession(null);
  };

  return (
    <AuthLanguageContext.Provider
      value={{ language, setLanguage, t, speak, session, loginDemo, logout }}
    >
      {children}
    </AuthLanguageContext.Provider>
  );
};

export function useAuthLanguage(): AuthLanguageContextValue {
  const ctx = useContext(AuthLanguageContext);
  if (!ctx) throw new Error('useAuthLanguage must be used within AuthLanguageProvider');
  return ctx;
}
