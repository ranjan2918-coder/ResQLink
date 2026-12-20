import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Ambulance,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Headphones,
  History,
  MapPin,
  Menu,
  Radio,
  ShieldCheck,
  Stethoscope,
  Volume2,
  X,
} from 'lucide-react';
import { useAuthLanguage } from '../context/AuthLanguageContext';

export const LandingPage: React.FC = () => {
  const { language, setLanguage, t, speak } = useAuthLanguage();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const navLinks = [
    { href: '#home', label: 'Home' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#features', label: 'Platform Features' },
    { href: '#network', label: 'Emergency Network' },
    { href: '#roles', label: 'Choose Your Role' },
  ];

  return (
    <div id="home" className="min-h-screen bg-[#F5F7FA] text-slate-900 flex flex-col scroll-smooth">
      {/* Demo Environment Disclaimer */}
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
        {t('demoNotice')}
      </div>

      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-md bg-[#0F2942] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-[#0F2942] tracking-tight">{t('brand')}</span>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#0F2942] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() =>
                speak(
                  `${t('brand')}. Every Second Matters. Every Response Counts. ${t('demoNotice')}`
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              aria-label={t('speak')}
            >
              <Volume2 className="w-4 h-4" />
              <span className="hidden xl:inline">{t('speak')}</span>
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="w-4 h-4" />
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>

            <button
              onClick={() => navigate('/roles')}
              className="hidden sm:inline-flex px-4 py-2 rounded-md bg-[#0F2942] text-white text-sm font-semibold hover:bg-[#173b5e]"
            >
              {t('signIn')}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-medium text-slate-700 hover:text-[#0F2942]"
              >
                {link.label}
              </a>
            ))}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/roles');
              }}
              className="w-full py-2.5 rounded-md bg-[#0F2942] text-white text-sm font-semibold"
            >
              {t('signIn')}
            </button>
          </div>
        )}
      </header>

      {/* Split-Layout Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#0F2942] text-xs font-bold tracking-wider uppercase">
              <Radio className="w-3.5 h-3.5 text-red-600" />
              SMART EMERGENCY RESPONSE NETWORK
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold text-[#0F2942] tracking-tight leading-tight">
              Every Second Matters. Every Response Counts.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              ResQNet connects vehicle collision alerts, emergency operators, ambulances, and
              hospitals in one coordinated workflow—turning raw sensor alerts into verified,
              actionable emergency response.
            </p>

            <div className="flex flex-wrap gap-3.5 pt-2">
              <a
                href="#how-it-works"
                className="min-h-[56px] px-6 py-3 rounded-lg bg-[#0F2942] text-white text-base font-semibold hover:bg-[#173b5e] inline-flex items-center gap-2 shadow-sm"
              >
                Explore ResQNet
                <ArrowRight className="w-5 h-5" />
              </a>
              <button
                onClick={() => navigate('/roles')}
                className="min-h-[56px] px-6 py-3 rounded-lg border-2 border-[#0F2942] bg-white text-[#0F2942] text-base font-semibold hover:bg-slate-50 inline-flex items-center gap-2"
              >
                {t('chooseRole')}
              </button>
            </div>

            <p className="text-xs text-slate-500 pt-1">
              Designed to coordinate emergency response across control rooms, ambulances, and
              hospitals.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 shadow-md bg-slate-100">
              {!imgError ? (
                <img
                  src="/hero-ambulance.jpg"
                  alt="Modern emergency ambulance responding on an urban Indian road"
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-slate-500">
                  <Ambulance className="w-12 h-12 text-[#0F2942] mb-2" />
                  <span className="text-sm font-medium">
                    ResQNet Emergency Response Coordination
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Key Information Strip */}
      <section className="bg-[#0F2942] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: AlertTriangle,
              title: 'Collision Alert Reception',
              desc: 'Receives structured crash-candidate packets from vehicle IoT units.',
            },
            {
              icon: MapPin,
              title: 'Real-Time Location Sharing',
              desc: 'Displays incident coordinates and GPS accuracy on live maps.',
            },
            {
              icon: Headphones,
              title: 'Emergency Response Coordination',
              desc: 'Guides operator verification, escalation, and audit logging.',
            },
            {
              icon: Building2,
              title: 'Hospital & Ambulance Connectivity',
              desc: 'Matches trauma capabilities and guides ambulance navigation.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white/10 shrink-0">
                  <Icon className="w-5 h-5 text-blue-200" />
                </div>
                <div>
                  <div className="text-sm font-bold">{item.title}</div>
                  <div className="text-xs text-slate-300 mt-0.5">{item.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <main className="flex-1">
        {/* How ResQNet Works (5-Stage Timeline) */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">
              From Collision to Coordinated Response
            </h2>
            <p className="text-sm text-slate-600">
              External vehicle hardware detects physical impact events and transmits them to
              ResQNet for human verification and response coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {[
              {
                step: '1',
                title: 'Collision Detected',
                desc: 'Vehicle collision-detection hardware triggers an emergency event.',
                icon: AlertOctagon,
                color: 'text-red-600 bg-red-50',
              },
              {
                step: '2',
                title: 'Alert Received',
                desc: 'ResQNet receives the alert and associated incident information.',
                icon: Radio,
                color: 'text-amber-600 bg-amber-50',
              },
              {
                step: '3',
                title: 'Location Identified',
                desc: 'The incident location is made available to emergency operators.',
                icon: MapPin,
                color: 'text-blue-600 bg-blue-50',
              },
              {
                step: '4',
                title: 'Response Coordinated',
                desc: 'Operators coordinate ambulance assignment and hospital response.',
                icon: Ambulance,
                color: 'text-[#0F2942] bg-slate-100',
              },
              {
                step: '5',
                title: 'Incident Resolved',
                desc: 'Response progress and incident history are recorded.',
                icon: CheckCircle2,
                color: 'text-emerald-700 bg-emerald-50',
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.step}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-400">STEP {s.step}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{s.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Platform Features */}
        <section id="features" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">
                One Platform. Every Emergency Response Role.
              </h2>
              <p className="text-sm text-slate-600">
                Built-in modules for monitoring, verification, mapping, hospital matching, and
                audit tracking.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: AlertOctagon,
                  title: 'Emergency Incident Monitoring',
                  desc: 'Inspect incoming alerts, 3-axis sensor waveforms, and verify or reject candidates.',
                },
                {
                  icon: MapPin,
                  title: 'Live Incident Mapping',
                  desc: 'Interactive OpenStreetMap view with severity markers, clustering, and heatmaps.',
                },
                {
                  icon: Ambulance,
                  title: 'Ambulance Coordination',
                  desc: 'Dedicated mobile-first driver interface for pickup, route updates, and arrival.',
                },
                {
                  icon: Stethoscope,
                  title: 'Hospital Capability Matching',
                  desc: 'Matches suspected triage requirements against verified hospital capabilities.',
                },
                {
                  icon: History,
                  title: 'Incident Management & History',
                  desc: 'Searchable investigation workspace with immutable audit timelines and CSV export.',
                },
                {
                  icon: BarChart3,
                  title: 'Response Analytics',
                  desc: 'Track detection precision, false-positive causes, latency, and fleet health.',
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="p-6 rounded-xl border border-slate-200 bg-[#F5F7FA]/60 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#0F2942] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                    <p className="text-sm text-slate-600">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Emergency Response Network */}
        <section id="network" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">
              Connected Emergency Response Network
            </h2>
            <p className="text-sm text-slate-600">
              How participants coordinate within the ResQNet architecture (demonstration workflow).
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            {[
              { icon: Radio, label: 'Vehicle Sensor' },
              { icon: ShieldCheck, label: 'ResQNet Platform' },
              { icon: Headphones, label: 'Control Room' },
              { icon: Ambulance, label: 'Ambulance' },
              { icon: Building2, label: 'Hospital' },
            ].map((node, idx, arr) => {
              const Icon = node.icon;
              return (
                <React.Fragment key={node.label}>
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 text-[#0F2942] flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">{node.label}</span>
                  </div>
                  {idx < arr.length - 1 && (
                    <ArrowRight className="w-5 h-5 text-slate-400 rotate-90 md:rotate-0 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Choose Your Role */}
        <section id="roles" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">
                Access Your ResQNet Workspace
              </h2>
              <p className="text-sm text-slate-600">
                Select your operational role to enter the demonstration workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  role: 'admin',
                  title: t('roleAdmin'),
                  desc: t('roleAdminDesc'),
                  icon: ShieldCheck,
                },
                {
                  role: 'operator',
                  title: t('roleOperator'),
                  desc: t('roleOperatorDesc'),
                  icon: Headphones,
                },
                {
                  role: 'ambulance',
                  title: t('roleAmbulance'),
                  desc: t('roleAmbulanceDesc'),
                  icon: Ambulance,
                },
                {
                  role: 'hospital',
                  title: t('roleHospital'),
                  desc: t('roleHospitalDesc'),
                  icon: Building2,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.role}
                    onClick={() => navigate(`/login/${item.role}`)}
                    className="min-h-[180px] text-left bg-[#F5F7FA] border border-slate-200 hover:border-[#0F2942] hover:bg-white rounded-xl p-6 shadow-xs transition-all flex flex-col justify-between group"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#0F2942] text-white flex items-center justify-center">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="mt-4 space-y-1.5">
                      <div className="text-base font-bold text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-600">{item.desc}</div>
                      <div className="text-xs font-bold text-[#0F2942] pt-2 inline-flex items-center gap-1 group-hover:underline">
                        Access Workspace <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why ResQNet */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">Why ResQNet</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Clock,
                title: 'Delayed Awareness',
                desc: 'Emergency operators may not immediately know that a collision has occurred.',
              },
              {
                icon: Activity,
                title: 'Fragmented Coordination',
                desc: 'Vehicle alerts, emergency operators, ambulances, and hospitals need a connected workflow.',
              },
              {
                icon: Eye,
                title: 'Response Visibility',
                desc: 'Incident progress and response status need to be tracked in one place.',
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <Icon className="w-6 h-6 text-[#0F2942]" />
                  <h3 className="text-base font-bold text-slate-900">{b.title}</h3>
                  <p className="text-sm text-slate-600">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-[#0F2942] text-white py-14 px-4 text-center">
          <div className="max-w-2xl mx-auto space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold">
              Be Part of a More Connected Emergency Response System.
            </h2>
            <p className="text-sm text-slate-300">
              ResQNet brings emergency-response participants together through one coordinated
              platform.
            </p>
            <div className="pt-2">
              <button
                onClick={() => navigate('/roles')}
                className="min-h-[56px] px-7 py-3 rounded-lg bg-white text-[#0F2942] text-base font-bold hover:bg-slate-100 inline-flex items-center gap-2"
              >
                {t('chooseRole')}
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 text-xs text-slate-600">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-[#0F2942]">
              <ShieldCheck className="w-4 h-4" />
              ResQLink
            </div>
            <p>{t('tagline')}</p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-900">Quick Links</div>
            <div className="flex flex-col gap-1.5">
              {navLinks.map((l) => (
                <a key={l.href} href={l.href} className="hover:text-[#0F2942]">
                  {l.label}
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-900">Role Access</div>
            <div className="flex flex-col gap-1.5">
              <button onClick={() => navigate('/login/admin')} className="text-left hover:text-[#0F2942]">
                {t('roleAdmin')}
              </button>
              <button onClick={() => navigate('/login/operator')} className="text-left hover:text-[#0F2942]">
                {t('roleOperator')}
              </button>
              <button onClick={() => navigate('/login/ambulance')} className="text-left hover:text-[#0F2942]">
                {t('roleAmbulance')}
              </button>
              <button onClick={() => navigate('/login/hospital')} className="text-left hover:text-[#0F2942]">
                {t('roleHospital')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-900">Language & Notice</div>
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 font-semibold text-slate-700"
            >
              <Globe className="w-3.5 h-3.5" />
              {language === 'en' ? 'Switch to தமிழ்' : 'Switch to English'}
            </button>
            <p className="text-[11px] text-amber-800">{t('demoNotice')}</p>
            <p className="text-[11px] text-slate-400">© 2026 ResQLink Prototype</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
