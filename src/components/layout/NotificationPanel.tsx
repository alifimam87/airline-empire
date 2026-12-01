'use client';
// src/components/layout/NotificationPanel.tsx
import { X, Bell, Info, AlertTriangle, CheckCircle2, AlertOctagon } from 'lucide-react';
import type { GameNotification } from '../../types';
import { dateToGameDate } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

interface NotificationPanelProps {
  open: boolean;
  notifications: GameNotification[];
  onDismiss: (id: string) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
}

const TYPE_CONFIG: Record<
  GameNotification['type'],
  { icon: React.ElementType; color: string; bg: string; border: string }
> = {
  info: { icon: Info, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)' },
  success: { icon: CheckCircle2, color: '#10b981', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.25)' },
  warning: { icon: AlertTriangle, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)' },
  danger: { icon: AlertOctagon, color: '#ef4444', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.25)' },
};

export default function NotificationPanel({
  open,
  notifications,
  onDismiss,
  onMarkAllRead,
  onClose,
}: NotificationPanelProps) {
  const { t } = useTranslation();
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/20" onClick={onClose} />}
      <aside
        className={`
          fixed top-0 right-0 h-full w-[360px] z-40
          bg-[#0d1529] border-l border-[#1e293b]
          flex flex-col shadow-2xl
          transition-transform duration-300 ease-in-out
          ${open ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e293b] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[#3b82f6]" />
            <h3 className="text-[#e2e8f0] font-semibold text-sm">{t('notifications')}</h3>
            {unread > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white bg-red-500">
                {unread}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unread > 0 && (
              <button onClick={onMarkAllRead} className="text-xs text-[#3b82f6] hover:text-[#60a5fa] font-medium">
                {t('markAllRead')}
              </button>
            )}
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-[#475569] hover:text-[#e2e8f0] hover:bg-[#1a2235]">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 px-3 space-y-2">
          {notifications.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-3 opacity-40">
              <Bell className="w-10 h-10 text-[#475569]" />
              <p className="text-[#475569] text-sm">{t('noNotifications')}</p>
            </div>
          )}

          {notifications.map((notif) => {
            const cfg = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.info;
            const Icon = cfg.icon;
            return (
              <div
                key={notif.id}
                className="relative rounded-xl p-3.5"
                style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
              >
                {!notif.read && (
                  <span className="absolute top-3.5 right-3.5 w-1.5 h-1.5 rounded-full" style={{ background: cfg.color }} />
                )}
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}20` }}>
                    <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-[#e2e8f0] text-xs font-semibold leading-tight">{notif.title}</h4>
                    <p className="text-[#94a3b8] text-xs mt-1 leading-relaxed">{notif.message}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[#475569] text-[10px]">
                        {dateToGameDate(new Date(notif.timestamp))}
                      </span>
                      <button onClick={() => onDismiss(notif.id)} className="text-[10px] text-[#475569] hover:text-[#94a3b8]">
                        {t('dismiss')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}
