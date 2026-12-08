import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  FolderKanban,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { INSITE_COMPANY, LanguageCode, Project } from '../types/portal';
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  getActivityDelayInfo,
} from '../utils/construction';
import { t, translateProjectStatus } from '../utils/i18n';
import { AdminDashboardView } from './AdminDashboardView';
import { NewRequestView } from './NewRequestView';
import { NotificationsView } from './NotificationsView';
import { ProjectDetailView } from './ProjectDetailView';
import { PWAInstallButton } from './PWAInstallButton';

type MainTab = 'projects' | 'request' | 'admin' | 'alerts';

export const PortalShell: React.FC<{ initialShareToken?: string | null }> = ({
  initialShareToken,
}) => {
  const {
    user,
    language,
    setLanguage,
    todayISO,
    projects,
    unreadCount,
    logout,
  } = usePortal();

  const [mainTab, setMainTab] = useState<MainTab>('projects');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() => {
    if (initialShareToken) {
      const matched = projects.find((p) => p.shareToken === initialShareToken);
      return matched?.id ?? null;
    }
    return null;
  });
  const [projectInitialTab, setProjectInitialTab] = useState<'overview' | 'gantt'>(
    initialShareToken ? 'gantt' : 'overview'
  );
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const visibleProjects = useMemo(() => {
    if (!user) return [];
    if (user.role === 'admin') return projects;
    if (user.role === 'consultant') {
      return projects.filter(
        (p) =>
          p.consultantUids.includes(user.uid) ||
          p.consultantPhones.includes(user.phone) ||
          (initialShareToken && p.shareToken === initialShareToken)
      );
    }
    return projects.filter(
      (p) => p.clientUid === user.uid || p.clientPhone === user.phone
    );
  }, [initialShareToken, projects, user]);

  const selectedProject: Project | undefined = visibleProjects.find(
    (p) => p.id === selectedProjectId
  );

  const openProject = (projectId: string, tab: 'overview' | 'gantt' = 'overview') => {
    setSelectedProjectId(projectId);
    setProjectInitialTab(tab);
    setMainTab('projects');
  };

  const navItems: Array<{ id: MainTab; label: string; show: boolean }> = [
    { id: 'projects', label: t(language, 'navProjects'), show: true },
    {
      id: 'request',
      label: t(language, 'navRequest'),
      show: user?.role === 'client' || user?.role === 'admin',
    },
    { id: 'admin', label: t(language, 'navAdmin'), show: user?.role === 'admin' },
    { id: 'alerts', label: t(language, 'navAlerts'), show: true },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col pb-20 md:pb-8">
      {/* Compact Sticky Top Bar (52px, <= 15% mobile height budget with bottom bar) */}
      <header className="sticky top-0 z-30 h-[54px] bg-black text-white border-b border-neutral-800 px-3 sm:px-6 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Mark */}
        <button
          type="button"
          onClick={() => {
            setSelectedProjectId(null);
            setMainTab('projects');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
        >
          <img
            src={INSITE_COMPANY.logoPath}
            alt="InSite Build logo"
            className="w-8 h-8 object-contain"
            referrerPolicy="no-referrer"
          />
          <span className="font-display font-bold text-base tracking-tight text-white">
            {t(language, 'appName')}
          </span>
        </button>

        {/* Zone 2: Desktop Single-Line Nav Links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          {navItems
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedProjectId(null);
                  setMainTab(item.id);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  mainTab === item.id && !selectedProject
                    ? 'border-[#FF0000] text-white'
                    : 'border-transparent text-neutral-300 hover:text-white'
                }`}
              >
                {item.label}
                {item.id === 'alerts' && unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
            ))}
        </nav>

        {/* Zone 3: Language Switch + Install + Sign Out */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg bg-neutral-900 border border-neutral-800 p-0.5" role="group" aria-label="Language toggle">
            {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === code ? 'bg-[#FF0000] text-white' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'hi' ? 'हिं' : 'मरा'}
              </button>
            ))}
          </div>

          <div className="hidden sm:block">
            <PWAInstallButton label={t(language, 'installApp')} compact />
          </div>

          <button
            type="button"
            onClick={logout}
            aria-label={t(language, 'logout')}
            title={t(language, 'logout')}
            className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-900 min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Offline Indicator */}
      {!isOnline && (
        <div className="bg-neutral-900 text-white text-xs text-center py-2 px-4 font-medium">
          {t(language, 'offlineBanner')}
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
        {mainTab === 'projects' && selectedProject ? (
          <ProjectDetailView
            project={selectedProject}
            initialTab={projectInitialTab}
            onBack={() => setSelectedProjectId(null)}
          />
        ) : mainTab === 'projects' ? (
          <div className="space-y-6">
            {/* Hero / Context Strip */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-neutral-200 rounded-2xl p-5">
              <div className="space-y-1">
                <p className="text-xs font-medium text-neutral-500">
                  {user?.name} ·{' '}
                  <span className="text-neutral-900 font-semibold capitalize">
                    {user?.role === 'consultant'
                      ? t(language, 'roleConsultant')
                      : user?.role === 'admin'
                      ? t(language, 'roleAdmin')
                      : t(language, 'roleClient')}
                  </span>
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-neutral-950">
                  {user?.role === 'admin'
                    ? t(language, 'allSites')
                    : user?.role === 'consultant'
                    ? t(language, 'assignedSites')
                    : t(language, 'mySites')}
                </h1>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <a
                  href={buildWhatsAppUrl(
                    INSITE_COMPANY.whatsappNumber,
                    `Hello Rahul (InSite Build), this is ${user?.name || 'a client'}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4 text-[#FF0000]" />
                  <span>{t(language, 'whatsappBtn')}</span>
                </a>
                <a
                  href={`tel:+91${INSITE_COMPANY.phone}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 min-h-[44px]"
                >
                  <Phone className="w-4 h-4 text-[#FF0000]" />
                  <span>{t(language, 'callBtn')}</span>
                </a>
                {user?.role !== 'consultant' && (
                  <button
                    type="button"
                    onClick={() => setMainTab('request')}
                    className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs font-semibold hover:bg-red-700 min-h-[44px]"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{t(language, 'navRequest')}</span>
                  </button>
                )}
                <div className="col-span-2 sm:hidden">
                  <PWAInstallButton label={t(language, 'installApp')} compact />
                </div>
              </div>
            </div>

            {/* Project Cards Grid */}
            {visibleProjects.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-neutral-600">{t(language, 'noProjects')}</p>
                {user?.role !== 'consultant' && (
                  <button
                    type="button"
                    onClick={() => setMainTab('request')}
                    className="px-5 py-2.5 rounded-xl bg-[#FF0000] text-white text-xs font-semibold min-h-[44px]"
                  >
                    {t(language, 'navRequest')}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {visibleProjects.map((proj) => {
                  const delayedActs = proj.activities.filter(
                    (a) => getActivityDelayInfo(a, todayISO).isDelayed
                  );
                  const coverImg = proj.updates[0]?.photoUrl;

                  return (
                    <article
                      key={proj.id}
                      className="bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-neutral-400 transition-colors"
                    >
                      {coverImg && (
                        <img
                          src={coverImg}
                          alt={proj.title}
                          className="w-full h-44 object-cover bg-neutral-100"
                          referrerPolicy="no-referrer"
                        />
                      )}

                      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                            <span>{proj.serviceTypes.join(' · ')}</span>
                            <span aria-hidden="true">/</span>
                            <span className="font-semibold text-neutral-950">
                              {translateProjectStatus(language, proj.status)}
                            </span>
                            {proj.warranty && (
                              <>
                                <span aria-hidden="true">/</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#FF0000]" />
                                  {proj.warranty.warrantyYears}Y Warranty
                                </span>
                              </>
                            )}
                          </div>

                          <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950">
                            {proj.title}
                          </h2>

                          <p className="text-xs text-neutral-600 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#FF0000] mt-0.5 shrink-0" />
                            <span>{proj.address}</span>
                          </p>

                          {delayedActs.length > 0 && (
                            <p className="text-xs font-semibold text-[#FF0000] flex items-center gap-1.5 pt-1">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {delayedActs.length}{' '}
                                {delayedActs.length === 1 ? 'delayed activity' : 'delayed activities'} (
                                {delayedActs[0].name})
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="space-y-3 pt-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-neutral-600 font-medium">
                                {t(language, 'overallProgress')}
                              </span>
                              <span className="font-mono-num font-bold text-neutral-950">
                                {proj.overallProgress}%
                              </span>
                            </div>
                            <div className="h-2.5 bg-neutral-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#FF0000]"
                                style={{ width: `${proj.overallProgress}%` }}
                              />
                            </div>
                            <p className="text-[11px] font-mono-num text-neutral-500">
                              {t(language, 'expectedCompletion')}:{' '}
                              {formatDisplayDate(proj.expectedCompletionDate)}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => openProject(proj.id, 'overview')}
                              className="py-2.5 px-3 rounded-xl bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[44px]"
                            >
                              Open Project
                            </button>
                            <button
                              type="button"
                              onClick={() => openProject(proj.id, 'gantt')}
                              className="py-2.5 px-3 rounded-xl border border-neutral-300 bg-white text-neutral-950 text-xs font-semibold hover:bg-neutral-100 min-h-[44px]"
                            >
                              {t(language, 'tabGantt')}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : mainTab === 'request' ? (
          <NewRequestView onSubmitted={() => setMainTab('projects')} />
        ) : mainTab === 'admin' && user?.role === 'admin' ? (
          <AdminDashboardView onOpenProject={(id) => openProject(id, 'overview')} />
        ) : (
          <NotificationsView onOpenProject={(id) => openProject(id, 'overview')} />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (56px, total sticky <= 13% on 844px viewport) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-neutral-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedProjectId(null);
            setMainTab('projects');
          }}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-semibold ${
            mainTab === 'projects' ? 'text-[#FF0000]' : 'text-neutral-600'
          }`}
        >
          <FolderKanban className="w-5 h-5 mb-0.5" />
          <span className="truncate max-w-[76px]">{t(language, 'navProjects')}</span>
        </button>

        {user?.role === 'admin' ? (
          <button
            type="button"
            onClick={() => {
              setSelectedProjectId(null);
              setMainTab('admin');
            }}
            className={`flex flex-col items-center justify-center h-full text-[10px] font-semibold ${
              mainTab === 'admin' ? 'text-[#FF0000]' : 'text-neutral-600'
            }`}
          >
            <Briefcase className="w-5 h-5 mb-0.5" />
            <span className="truncate max-w-[76px]">{t(language, 'navAdmin')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSelectedProjectId(null);
              setMainTab('request');
            }}
            disabled={user?.role === 'consultant'}
            className={`flex flex-col items-center justify-center h-full text-[10px] font-semibold ${
              mainTab === 'request' ? 'text-[#FF0000]' : 'text-neutral-600'
            } disabled:opacity-40`}
          >
            <PlusCircle className="w-5 h-5 mb-0.5" />
            <span className="truncate max-w-[76px]">{t(language, 'navRequest')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setSelectedProjectId(null);
            setMainTab('alerts');
          }}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-semibold ${
            mainTab === 'alerts' ? 'text-[#FF0000]' : 'text-neutral-600'
          }`}
        >
          <Bell className="w-5 h-5 mb-0.5" />
          <span className="truncate max-w-[76px]">
            {t(language, 'navAlerts')}
            {unreadCount > 0 ? ` (${unreadCount})` : ''}
          </span>
        </button>

        <a
          href={`tel:+91${INSITE_COMPANY.phone}`}
          className="flex flex-col items-center justify-center h-full text-[10px] font-semibold text-neutral-800"
        >
          <Phone className="w-5 h-5 mb-0.5 text-[#FF0000]" />
          <span className="truncate max-w-[76px]">{t(language, 'navContact')}</span>
        </a>
      </nav>
    </div>
  );
};
