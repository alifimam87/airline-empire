'use client';
// src/components/dashboard/RecentActivity.tsx
import { Bell, Plane, TrendingUp, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { useGameStore } from '../../store/gameStore';
import { dateToGameDate } from '../../lib/utils';
import { cn } from '../../lib/utils';
import type { GameNotification } from '../../types';
import { useTranslation } from '../../lib/i18n';

function NotificationIcon({ type }: { type: GameNotification['type'] }) {
  const map = {
    info: <Info className="w-4 h-4 text-blue-400" />,
    success: <CheckCircle className="w-4 h-4 text-emerald-400" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    danger: <AlertTriangle className="w-4 h-4 text-red-400" />,
  };
  return map[type] ?? map.info;
}

function bgColor(type: GameNotification['type']) {
  return {
    info: 'bg-blue-900/20 border-blue-800/30',
    success: 'bg-emerald-900/20 border-emerald-800/30',
    warning: 'bg-amber-900/20 border-amber-800/30',
    danger: 'bg-red-900/20 border-red-800/30',
  }[type] ?? 'bg-slate-800 border-slate-700';
}

export function RecentActivity() {
  const { t } = useTranslation();
  const { notifications } = useGameStore();

  const recent = notifications.slice(0, 8);

  return (
    <Card>
      <CardHeader>
        <CardTitle icon={<Bell className="w-4 h-4" />}>{t('recentActivity')}</CardTitle>
        <span className="text-xs text-slate-500">{notifications.length} events</span>
      </CardHeader>
      <CardBody className="space-y-2 p-4">
        {recent.length === 0 ? (
          <div className="text-center py-8 text-slate-600">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No activity yet. Start your airline!</p>
          </div>
        ) : (
          recent.map((notif) => (
            <div
              key={notif.id}
              className={cn('flex items-start gap-3 p-3 rounded-lg border', bgColor(notif.type))}
            >
              <div className="mt-0.5 shrink-0">
                <NotificationIcon type={notif.type} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-200 leading-snug">{notif.title}</p>
                <p className="text-xs text-slate-400 mt-0.5 leading-snug line-clamp-2">{notif.message}</p>
              </div>
              <span className="text-xs text-slate-600 shrink-0">
                {dateToGameDate(new Date(notif.timestamp))}
              </span>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}
