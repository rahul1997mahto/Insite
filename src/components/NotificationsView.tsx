import React from 'react';
import { Bell, CheckCheck, MessageCircle } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { INSITE_COMPANY } from '../types/portal';
import { buildWhatsAppUrl, formatDisplayDate } from '../utils/construction';
import { t } from '../utils/i18n';

interface NotificationsViewProps {
  onOpenProject: (projectId: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onOpenProject }) => {
  const { user, language, notifications, markNotificationRead, markAllNotificationsRead } = usePortal();

  const visibleNotifs = notifications.filter(
    (n) => !user || user.role === 'admin' || n.recipientRole === user.role
  );

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#FF0000]" />
            <h2 className="font-display text-lg font-bold text-neutral-950">
              {t(language, 'navAlerts')} (Push &amp; WhatsApp)
            </h2>
          </div>

          {visibleNotifs.some((n) => !n.read) && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 min-h-[38px]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {visibleNotifs.length === 0 ? (
          <p className="text-sm text-neutral-500 py-6 text-center">No notifications right now.</p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {visibleNotifs.map((n) => (
              <div
                key={n.id}
                className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-neutral-900">
                      {n.channel === 'whatsapp' ? 'WhatsApp Alert' : 'Push Notification'}
                    </span>
                    <span>·</span>
                    <span className="font-mono-num">{formatDisplayDate(n.createdAt)}</span>
                    {!n.read && (
                      <>
                        <span>·</span>
                        <span className="font-bold text-[#FF0000]">New</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-bold text-neutral-950">{n.title}</p>
                  <p className="text-xs sm:text-sm text-neutral-600">{n.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.projectId && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        onOpenProject(n.projectId!);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 min-h-[38px]"
                    >
                      Open Site
                    </button>
                  )}
                  <a
                    href={buildWhatsAppUrl(
                      INSITE_COMPANY.whatsappNumber,
                      `Regarding InSite Build alert "${n.title}": ${n.message}`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 min-h-[38px]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#FF0000]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
