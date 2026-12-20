import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Cpu,
  Database,
  Info,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  Users,
  Wifi,
} from 'lucide-react';
import { useResQNet } from '../context/ResQNetContext';
import { DEFAULT_SETTINGS } from '../data/mockData';
import type { DemoOperatorAccount, DemoOperatorRole } from '../types/resqnet';
import { formatDateTime } from '../utils/formatters';

type SettingsTab =
  | 'general'
  | 'detection'
  | 'alerts'
  | 'connectivity'
  | 'operators'
  | 'security'
  | 'data'
  | 'system';

const TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: 'general', label: 'General Configuration', icon: SettingsIcon },
    { id: 'detection', label: 'Detection Configuration', icon: Cpu },
    { id: 'alerts', label: 'Alert & Notifications', icon: Bell },
    { id: 'connectivity', label: 'Connectivity', icon: Wifi },
    { id: 'operators', label: 'Operator Management', icon: Users },
    { id: 'security', label: 'Security & Access', icon: Lock },
    { id: 'data', label: 'Data & Simulation', icon: Database },
    { id: 'system', label: 'System Information', icon: Info },
  ];

const INITIAL_DEMO_OPERATORS: DemoOperatorAccount[] = [
  {
    id: 'OP-IND-042',
    name: 'Arjun Sharma',
    role: 'Administrator',
    status: 'Active',
    lastActive: new Date().toISOString(),
  },
  {
    id: 'OP-IND-019',
    name: 'Riya Nair',
    role: 'Emergency Operator',
    status: 'Active',
    lastActive: new Date(Date.now() - 18 * 60_000).toISOString(),
  },
  {
    id: 'OP-IND-007',
    name: 'Karthik Rao',
    role: 'Analyst',
    status: 'Active',
    lastActive: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  },
];

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, resetSimulationData } = useResQNet();
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [confirmAction, setConfirmAction] = useState<'reset_demo' | 'restore_defaults' | null>(
    null
  );

  // Demo operators state
  const [operators, setOperators] = useState<DemoOperatorAccount[]>(INITIAL_DEMO_OPERATORS);
  const [newOpName, setNewOpName] = useState('');
  const [newOpRole, setNewOpRole] = useState<DemoOperatorRole>('Emergency Operator');

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (settings.impactThresholdG < 2 || settings.impactThresholdG > 20) {
      showFeedback('error', 'Impact threshold must be between 2G and 20G.');
      return;
    }
    if (settings.confidenceThresholdPercent < 30 || settings.confidenceThresholdPercent > 99) {
      showFeedback('error', 'Confidence threshold must be between 30% and 99%.');
      return;
    }
    showFeedback('success', 'Settings saved to localStorage.');
  };

  const handleAddOperator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOpName.trim()) return;
    const newOp: DemoOperatorAccount = {
      id: `OP-IND-0${50 + operators.length}`,
      name: newOpName.trim(),
      role: newOpRole,
      status: 'Active',
      lastActive: new Date().toISOString(),
    };
    setOperators((prev) => [newOp, ...prev]);
    setNewOpName('');
    showFeedback('success', `Demo operator ${newOp.name} added.`);
  };

  const handleConfirmDestructive = () => {
    if (confirmAction === 'reset_demo') {
      resetSimulationData();
      showFeedback('success', 'All simulated demo data has been reset.');
    } else if (confirmAction === 'restore_defaults') {
      updateSettings(DEFAULT_SETTINGS);
      showFeedback('success', 'Default settings restored.');
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-4">
      {/* Demo Disclaimer */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900 font-medium">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          DEMO ENVIRONMENT — NOT CONNECTED TO REAL EMERGENCY SERVICES. Settings apply to local
          simulated frontend behavior only.
        </span>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-md border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Settings Navigation */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-2 space-y-1 shadow-xs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-[#0F2942] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Settings Content */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-9 bg-white border border-slate-200 rounded-lg p-5 shadow-xs space-y-5"
        >
          {/* 1. General Configuration */}
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">General Configuration</h2>
                <p className="text-xs text-slate-500">
                  Platform identity and regional defaults for the Indian demo environment
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Platform Name</label>
                  <input
                    value={settings.platformName}
                    onChange={(e) => updateSettings({ platformName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Organization Name</label>
                  <input
                    value={settings.organizationName}
                    onChange={(e) => updateSettings({ organizationName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Default Landing Page
                  </label>
                  <select
                    value={settings.defaultLandingPage}
                    onChange={(e) =>
                      updateSettings({
                        defaultLandingPage: e.target.value as '/' | '/incidents' | '/map' | '/analytics',
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md bg-white"
                  >
                    <option value="/">Overview Dashboard</option>
                    <option value="/incidents">Live Incidents</option>
                    <option value="/map">Incident Map</option>
                    <option value="/analytics">Detection Analytics</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Time Zone</label>
                  <input
                    value={settings.timeZone}
                    onChange={(e) => updateSettings({ timeZone: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Time Format</label>
                  <select
                    value={settings.dateTimeFormat}
                    onChange={(e) =>
                      updateSettings({ dateTimeFormat: e.target.value as '24h' | '12h' })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md bg-white"
                  >
                    <option value="24h">24-Hour (Command Standard)</option>
                    <option value="12h">12-Hour (AM/PM)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 2. Detection Configuration */}
          {activeTab === 'detection' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Detection Configuration (Simulated Parameters)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adjusts simulated frontend thresholds only; does not configure a real ML model.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      impactThresholdG: DEFAULT_SETTINGS.impactThresholdG,
                      angularVelocityThresholdDegPerSec:
                        DEFAULT_SETTINGS.angularVelocityThresholdDegPerSec,
                      jerkThresholdGPerSec: DEFAULT_SETTINGS.jerkThresholdGPerSec,
                      confidenceThresholdPercent: DEFAULT_SETTINGS.confidenceThresholdPercent,
                      verificationCountdownSec: DEFAULT_SETTINGS.verificationCountdownSec,
                      classificationSensitivity: DEFAULT_SETTINGS.classificationSensitivity,
                    })
                  }
                  className="text-xs font-medium text-[#0F2942] hover:underline"
                >
                  Reset to Defaults
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Impact Threshold (G) — Current: {settings.impactThresholdG}G
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={2}
                    max={20}
                    value={settings.impactThresholdG}
                    onChange={(e) => updateSettings({ impactThresholdG: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Minimum resultant G-force to flag a simulated collision candidate.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Angular Velocity Threshold (°/s) — Current:{' '}
                    {settings.angularVelocityThresholdDegPerSec}°/s
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={360}
                    value={settings.angularVelocityThresholdDegPerSec}
                    onChange={(e) =>
                      updateSettings({
                        angularVelocityThresholdDegPerSec: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Gyroscope roll/pitch rate threshold for rollover candidates.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Jerk Threshold (G/s) — Current: {settings.jerkThresholdGPerSec} G/s
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={settings.jerkThresholdGPerSec}
                    onChange={(e) =>
                      updateSettings({ jerkThresholdGPerSec: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Confidence Threshold (%) — Current: {settings.confidenceThresholdPercent}%
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={99}
                    value={settings.confidenceThresholdPercent}
                    onChange={(e) =>
                      updateSettings({ confidenceThresholdPercent: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Verification Countdown (sec)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={settings.verificationCountdownSec}
                    onChange={(e) =>
                      updateSettings({ verificationCountdownSec: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Classification Sensitivity
                  </label>
                  <select
                    value={settings.classificationSensitivity}
                    onChange={(e) =>
                      updateSettings({
                        classificationSensitivity: e.target.value as 'Low' | 'Balanced' | 'High',
                      })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md bg-white"
                  >
                    <option value="Low">Low (Fewer false positives)</option>
                    <option value="Balanced">Balanced</option>
                    <option value="High">High (More candidates)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 3. Alert & Notification Preferences */}
          {activeTab === 'alerts' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Alert & Notification Preferences (Demo UI Only)
                </h2>
                <p className="text-xs text-slate-500">
                  Controls in-app notification badges. Does not send real SMS, email, or calls.
                </p>
              </div>
              <div className="space-y-3 text-xs">
                {[
                  { key: 'soundAlerts', label: 'Enable Sound Alerts for New Simulated Events' },
                  { key: 'desktopNotifications', label: 'Show Notification Center Badges' },
                  { key: 'criticalOnlyAlerts', label: 'Critical Incident Alerts Only' },
                  { key: 'potentialIncidentAlerts', label: 'Potential Incident Alerts' },
                  { key: 'deviceOfflineAlerts', label: 'Device Offline Alerts' },
                  { key: 'lowBatteryWarnings', label: 'Low Battery Warnings (≤25%)' },
                  { key: 'sensorFaultNotifications', label: 'Sensor Fault Notifications' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-700">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[item.key as keyof typeof settings])}
                      onChange={(e) =>
                        updateSettings({ [item.key]: e.target.checked } as Partial<typeof settings>)
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 4. Connectivity Configuration */}
          {activeTab === 'connectivity' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Connectivity Configuration</h2>
                <p className="text-xs text-slate-500">Simulated telemetry polling & timeout intervals</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Simulated Poll Interval (sec)
                  </label>
                  <select
                    value={settings.autoRefreshIntervalSec}
                    onChange={(e) =>
                      updateSettings({ autoRefreshIntervalSec: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md bg-white"
                  >
                    <option value={5}>5 seconds</option>
                    <option value={15}>15 seconds</option>
                    <option value={30}>30 seconds</option>
                    <option value={60}>60 seconds</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Offline Timeout Threshold (sec)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={600}
                    value={settings.offlineTimeoutSec}
                    onChange={(e) => updateSettings({ offlineTimeoutSec: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-md"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5. Operator Management */}
          {activeTab === 'operators' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Demo Operator Management
                </h2>
                <p className="text-xs text-slate-500">
                  Simulated operator accounts; no real authentication or user creation.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newOpName}
                  onChange={(e) => setNewOpName(e.target.value)}
                  placeholder="New demo operator name..."
                  className="flex-1 min-w-[180px] px-3 py-1.5 border border-slate-200 rounded-md text-xs"
                />
                <select
                  value={newOpRole}
                  onChange={(e) => setNewOpRole(e.target.value as DemoOperatorRole)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white"
                >
                  <option value="Administrator">Administrator</option>
                  <option value="Emergency Operator">Emergency Operator</option>
                  <option value="Analyst">Analyst</option>
                  <option value="Viewer">Viewer</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddOperator}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0F2942] text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Demo Operator
                </button>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase">
                    <th className="py-2 px-3">ID</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {operators.map((op) => (
                    <tr key={op.id}>
                      <td className="py-2 px-3 font-mono">{op.id}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{op.name}</td>
                      <td className="py-2 px-3">
                        <select
                          value={op.role}
                          onChange={(e) =>
                            setOperators((prev) =>
                              prev.map((item) =>
                                item.id === op.id
                                  ? { ...item, role: e.target.value as DemoOperatorRole }
                                  : item
                              )
                            )
                          }
                          className="px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Emergency Operator">Emergency Operator</option>
                          <option value="Analyst">Analyst</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                            op.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {op.status}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            setOperators((prev) =>
                              prev.map((item) =>
                                item.id === op.id
                                  ? {
                                      ...item,
                                      status: item.status === 'Active' ? 'Inactive' : 'Active',
                                    }
                                  : item
                              )
                            )
                          }
                          className="text-[#0F2942] font-medium hover:underline"
                        >
                          {op.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. Security & Access */}
          {activeTab === 'security' && (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded bg-blue-50 border border-blue-200 text-blue-900">
                <strong>Notice:</strong> Production authentication, authorization, encryption, and
                RBAC require backend implementation. Frontend-only checks are for demonstration only.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Current Demo Operator</span>
                  <span className="font-semibold text-slate-900">
                    {settings.operatorName} ({settings.operatorId})
                  </span>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Active Session Status</span>
                  <span className="font-semibold text-emerald-700">Local Demo Session Active</span>
                </div>
              </div>
            </div>
          )}

          {/* 7. Data & Simulation */}
          {activeTab === 'data' && (
            <div className="space-y-4 text-xs">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Data & Simulation Controls</h2>
                <p className="text-xs text-slate-500">
                  Manage local simulated data and restore defaults
                </p>
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-slate-700">Enable Simulated Incidents</span>
                <input
                  type="checkbox"
                  checked={settings.simulationEnabled}
                  onChange={(e) => updateSettings({ simulationEnabled: e.target.checked })}
                />
              </label>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction('reset_demo')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('restore_defaults')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Restore Default Settings
                </button>
              </div>
            </div>
          )}

          {/* 8. System Information */}
          {activeTab === 'system' && (
            <div className="space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-slate-900">System Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Platform Name</span>
                  <span className="font-semibold text-slate-900">{settings.platformName}</span>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Application Version</span>
                  <span className="font-semibold text-slate-900">v1.0.0-demo</span>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Data Mode</span>
                  <span className="font-semibold text-slate-900">
                    Simulated Frontend Only (localStorage)
                  </span>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Last Refresh</span>
                  <span className="font-semibold text-slate-900">
                    {formatDateTime(new Date().toISOString())}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F2942] text-white text-xs font-semibold hover:bg-[#173b5e]"
            >
              <Save className="w-3.5 h-3.5" />
              Save Preferences
            </button>
          </div>
        </form>
      </div>

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-sm p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Confirm Action</h3>
            <p className="text-xs text-slate-600">
              {confirmAction === 'reset_demo'
                ? 'This will reset all simulated incidents, vehicles, and notifications to initial demo defaults.'
                : 'This will restore all settings to their default values.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDestructive}
                className="px-3 py-1.5 rounded-md bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
