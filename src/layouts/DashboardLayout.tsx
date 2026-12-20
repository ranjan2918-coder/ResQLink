import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Wifi,
} from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import { useAuthLanguage, type UserRole } from '../context/AuthLanguageContext';
import { SimulationModal } from '../components/SimulationModal';
import { formatRelativeTime } from '../utils/formatters';

const NAV_ITEMS: {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}[] = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard, roles: ['admin'] },
  { to: '/incidents', label: 'Live Incidents', icon: AlertOctagon, roles: ['admin', 'operator'] },
  { to: '/map', label: 'Incident Map', icon: MapPin, roles: ['admin', 'operator'] },
  { to: '/analytics', label: 'Detection Analytics', icon: BarChart3, roles: ['admin'] },
  { to: '/vehicles', label: 'Vehicles & Devices', icon: Car, roles: ['admin'] },
  { to: '/history', label: 'Incident History', icon: History, roles: ['admin'] },
  { to: '/medical', label: 'Medical Response', icon: Stethoscope, roles: ['admin', 'operator'] },
  { to: '/ambulance', label: 'Ambulance Nav', icon: Navigation, roles: ['admin', 'ambulance'] },
  { to: '/hospital', label: 'Hospital Desk', icon: Building2, roles: ['admin', 'hospital'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['admin'] },
];

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const {
    incidents,
    vehicles,
    settings,
    notifications,
    connectionStatus,
    apiError,
    refreshFromBackend,
    markNotificationRead,
    markAllNotificationsRead,
    globalSearch,
    setGlobalSearch,
    setSelectedIncidentId,
  } = useResQNet();
  const location = useLocation();
  const navigate = useNavigate();

  const { language, setLanguage, session, logout, t } = useAuthLanguage();
  const visibleNavItems = NAV_ITEMS.filter((item) =>
    session ? item.roles.includes(session.role) : true
  );
  const currentNav =
    visibleNavItems.find((item) => location.pathname.startsWith(item.to)) ||
    visibleNavItems[0] ||
    NAV_ITEMS[0];

  const pendingIncidents = incidents.filter(
    (i) => i.status === 'AWAITING_VERIFICATION' || i.status === 'UNDER_REVIEW' || i.status === 'DETECTED'
  );
  const unreadNotifications = notifications.filter((n) => !n.read);
  const onlineCount = vehicles.filter((v) => v.connectivity === 'Online').length;

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-slate-900">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col bg-white border-r border-slate-200 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-md bg-[#0F2942] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <div className="text-sm font-bold tracking-tight text-[#0F2942]">ResQLink</div>
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">
                  Command Center
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors relative ${
                    isActive
                      ? 'bg-[#0F2942] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.to === '/incidents' && pendingIncidents.length > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-red-500 text-white">
                    {pendingIncidents.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Operator & System Status */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
          {!collapsed ? (
            <>
              <div className="flex items-center justify-between text-xs px-1">
                <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Sim Telemetry
                </span>
                <span className="text-slate-500">
                  {onlineCount}/{vehicles.length} Online
                </span>
              </div>
              <div className="flex items-center gap-2.5 p-2 rounded-md bg-white border border-slate-200">
                <div className="w-8 h-8 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {settings.operatorName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {settings.operatorName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{settings.operatorRole}</div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Sim Telemetry Active" />
              <div
                className="w-8 h-8 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-xs font-semibold"
                title={settings.operatorName}
              >
                {settings.operatorName
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>ResQLink</span>
                <span>/</span>
                <span className="text-slate-700 font-medium truncate">{currentNav.label}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Global Search */}
            <div className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search ID, vehicle, city..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
              />
            </div>

            {/* Simulate Event Button */}
            <button
              onClick={() => setSimModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F2942] text-white text-xs sm:text-sm font-medium hover:bg-[#173b5e] transition-colors shrink-0"
            >
              <Radio className="w-4 h-4" />
              <span className="hidden sm:inline">Simulate Event</span>
            </button>

            {/* Language Switcher & Logout */}
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="w-3.5 h-3.5" />
              {language === 'en' ? 'தமிழ்' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title={t('logout')}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('logout')}</span>
            </button>

            {/* System Connectivity */}
            <div
              className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium ${
                connectionStatus === 'Connected'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : connectionStatus === 'Connecting'
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-red-50 border-red-200 text-red-700'
              }`}
              title={apiError || `Backend status: ${connectionStatus}`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>{connectionStatus}</span>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-md text-slate-600 hover:bg-slate-100 border border-slate-200 bg-white"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-50 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Notifications ({unreadNotifications.length} unread)
                    </span>
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#0F2942] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No notifications.
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setSelectedIncidentId(n.incidentId);
                            setNotifOpen(false);
                            navigate('/incidents');
                          }}
                          className={`w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors ${
                            !n.read ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0">
                              {formatRelativeTime(n.timestamp)}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                            {n.message}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 overflow-y-auto space-y-4">
          {connectionStatus === 'Disconnected' && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-red-800">
              <span>
                <strong>Backend Disconnected:</strong> {apiError || 'Unable to reach FastAPI server.'}
              </span>
              <button
                onClick={refreshFromBackend}
                className="px-2.5 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700 shrink-0"
              >
                Retry
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      <SimulationModal isOpen={simModalOpen} onClose={() => setSimModalOpen(false)} />
    </div>
  );
};
