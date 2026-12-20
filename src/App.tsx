import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ResQNetProvider } from './context/ResQNetContext';
import {
  AuthLanguageProvider,
  ROLE_HOME,
  useAuthLanguage,
  type UserRole,
} from './context/AuthLanguageContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { RoleSelectionPage } from './pages/RoleSelectionPage';
import { RoleLoginPage } from './pages/RoleLoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { LiveIncidentsPage } from './pages/LiveIncidentsPage';
import { IncidentMapPage } from './pages/IncidentMapPage';
import { DetectionAnalyticsPage } from './pages/DetectionAnalyticsPage';
import { VehiclesDevicesPage } from './pages/VehiclesDevicesPage';
import { IncidentHistoryPage } from './pages/IncidentHistoryPage';
import { MedicalResponsePage } from './pages/MedicalResponsePage';
import { AmbulanceNavigationPage } from './pages/AmbulanceNavigationPage';
import { HospitalStaffPage } from './pages/HospitalStaffPage';
import { SettingsPage } from './pages/SettingsPage';

const RequireRole: React.FC<{ allowed: UserRole[]; children: React.ReactNode }> = ({
  allowed,
  children,
}) => {
  const { session } = useAuthLanguage();
  if (!session) {
    return <Navigate to="/roles" replace />;
  }
  if (!allowed.includes(session.role)) {
    return <Navigate to={ROLE_HOME[session.role]} replace />;
  }
  return <>{children}</>;
};

export function App() {
  return (
    <AuthLanguageProvider>
      <ResQNetProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/roles" element={<RoleSelectionPage />} />
            <Route path="/login/:role" element={<RoleLoginPage />} />

            {/* Authenticated Role-Guarded Dashboard Routes */}
            <Route element={<DashboardLayout />}>
              <Route
                path="overview"
                element={
                  <RequireRole allowed={['admin']}>
                    <OverviewPage />
                  </RequireRole>
                }
              />
              <Route
                path="incidents"
                element={
                  <RequireRole allowed={['admin', 'operator']}>
                    <LiveIncidentsPage />
                  </RequireRole>
                }
              />
              <Route
                path="map"
                element={
                  <RequireRole allowed={['admin', 'operator']}>
                    <IncidentMapPage />
                  </RequireRole>
                }
              />
              <Route
                path="analytics"
                element={
                  <RequireRole allowed={['admin']}>
                    <DetectionAnalyticsPage />
                  </RequireRole>
                }
              />
              <Route
                path="vehicles"
                element={
                  <RequireRole allowed={['admin']}>
                    <VehiclesDevicesPage />
                  </RequireRole>
                }
              />
              <Route
                path="history"
                element={
                  <RequireRole allowed={['admin']}>
                    <IncidentHistoryPage />
                  </RequireRole>
                }
              />
              <Route
                path="medical"
                element={
                  <RequireRole allowed={['admin', 'operator']}>
                    <MedicalResponsePage />
                  </RequireRole>
                }
              />
              <Route
                path="ambulance"
                element={
                  <RequireRole allowed={['admin', 'ambulance']}>
                    <AmbulanceNavigationPage />
                  </RequireRole>
                }
              />
              <Route
                path="hospital"
                element={
                  <RequireRole allowed={['admin', 'hospital']}>
                    <HospitalStaffPage />
                  </RequireRole>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireRole allowed={['admin']}>
                    <SettingsPage />
                  </RequireRole>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ResQNetProvider>
    </AuthLanguageProvider>
  );
}

export default App;
