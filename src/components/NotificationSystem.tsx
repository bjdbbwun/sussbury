import React, { useState, useEffect, useRef } from 'react';
import { Bell, AlertCircle, AlertTriangle, ShieldCheck, FileText, CheckCircle2, X, ChevronRight, Volume2, VolumeX, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import supabase, { FamilyAlert } from '../lib/supabase';
import type { Language } from '../i18n';
import { notificationsCopy } from '../i18n/notifications';
import { formatDay } from '../lib/when';
import { getAuthHeaders } from '../lib/api';

interface NotificationSystemProps {
  language: Language;
  theme: 'light'| 'dark';
  /** Where "view all" goes: the family screen, where the circle and its alerts live. */
  onViewAll?: () => void;
}

interface AlertWithSenior extends FamilyAlert {
  senior_name?: string;
}


export const NotificationSystem = ({ language, theme, onViewAll }: NotificationSystemProps) => {
  const c = notificationsCopy[language];
  const [alerts, setAlerts] = useState<AlertWithSenior[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState(() => {
    return localStorage.getItem('sentry_sound_enabled') !== 'false';
  });
  
  const dropdownRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<HTMLAudioElement | null>(null);

  // Refs for stale closure prevention
  const stateRef = useRef({ language, isSoundEnabled });
  useEffect(() => {
    stateRef.current = { language, isSoundEnabled };
  }, [language, isSoundEnabled]);

  useEffect(() => {
    // Initialize audio
    soundRef.current = new Audio('/sounds/alert.mp3');
    
    // Request notification permission
    if ('Notification'in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          localStorage.setItem('sentry_notifications_granted', 'true');
        }
      });
    }

    // Initial fetch of unread alerts
    // The list comes from the server, which is the only place a family row may
    // be read from: the table is closed to the browser, so a direct select here
    // would answer permission denied and the bell would stay empty.
    const fetchInitialAlerts = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      try {
        const response = await fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() });
        if (!response.ok) return;
        const body = (await response.json()) as {
          circle?: { id: string; name: string | null; alerts: any[] }[];
        };
        const unread = (body.circle ?? []).flatMap((row) =>
          (row.alerts ?? [])
            .filter((alert) => alert.is_read === false)
            .map((alert) => ({ ...alert, senior_name: row.name || c.member })),
        );
        setAlerts(unread.slice(0, 10));
        setUnreadCount(unread.length);
      } catch {
        // A bell that cannot be read shows nothing rather than a guess.
      }
    };

    fetchInitialAlerts();

    // Subscribe to realtime changes
    let channel: any = null;
    let mounted = true;
    
    const setupSubscription = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !mounted) return;

        // Change the channel name to be unique per user as requested
        const channelName = `realtime:notifications-${user.id}-${Date.now()}`;
        
        // Refactor to ensure .on is called before .subscribe
        channel = supabase.channel(channelName);
        
        channel.on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'family_alerts',
            filter: `guardian_id=eq.${user.id}`
          },
          async (payload) => {
            if (!mounted) return;
            const newAlert = payload.new as FamilyAlert;
            
            // The name comes from the same server list, so a realtime alert and
            // a loaded one read the same.
            const alertWithSenior: AlertWithSenior = {
              ...newAlert,
              senior_name: c.member
            };

            setAlerts(prev => [alertWithSenior, ...prev].slice(0, 20));
            setUnreadCount(prev => prev + 1);

            // Handle background notification
            if (document.visibilityState === 'hidden'&& Notification.permission === 'granted') {
              showBrowserNotification(alertWithSenior);
            }

            // Handle sound using stateRef for current settings
            if (stateRef.current.isSoundEnabled && (alertWithSenior.alert_type === 'critical_threat'|| alertWithSenior.alert_type === 'sos_manual')) {
              soundRef.current?.play().catch(e => console.error('Audio play failed', e));
            }
          }
        ).subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            console.log(`Sussbury: Notifications channel active [${channelName}]`);
          }
        });
      } catch (error) {
        console.error('Subscription setup failed:', error);
      }
    }

    setupSubscription();

    // Close dropdown on click outside
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      mounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []); // Run only once on mount

  const showBrowserNotification = (alert: AlertWithSenior) => {
 const title =  'Sussbury';
    const body = `${alert.senior_name}: وصلت رسالة خطيرة. ${alert.message || alert.alert_type}`;
    
    const notification = new Notification(title, {
      body,
      icon: '/image_0.png',
    });

    notification.onclick = () => {
      window.focus();
      setIsOpen(true);
    };
  };

  const markAllAsRead = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      const response = await fetch('/api/v1/family/alerts/read', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ all: true }),
      });
      if (!response.ok) return;
      setAlerts([]);
      setUnreadCount(0);
    } catch {
      // The badge stays where it was: a failed mark must not look done.
    }
  };

  const markAsRead = async (alertId: string) => {
    try {
      const response = await fetch('/api/v1/family/alerts/read', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ id: alertId }),
      });
      if (!response.ok) return;
      setAlerts(prev => prev.filter(a => a.id !== alertId));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      // Same: nothing on the screen changes if the server did not change it.
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'critical_threat' : return <AlertCircle className="w-5 h-5 text-[var(--sussbury-danger-ink)]"/>;
      case 'sos_manual' : return <ShieldAlert className="w-5 h-5 text-[var(--sussbury-danger-ink)] animate-pulse"/>;
      case 'weekly_report' : return <FileText className="w-5 h-5 text-[var(--sussbury-accent)]"/>;
      default: return <Bell className="w-5 h-5 text-[var(--sussbury-accent)]"/>;
    }
  };

  const getTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return c.justNow;
    if (diffMins < 60) return c.minutesAgo.replace('{n}', String(diffMins));
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return c.hoursAgo.replace('{n}', String(diffHours));
    return formatDay(date, language);
  };

  return (
    <div className="relative"ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative rounded-[var(--r-md)] p-2.5 text-[var(--sussbury-text-muted)] transition-colors hover:bg-[var(--sussbury-ground)] hover:text-[var(--sussbury-text)]"
      >
        <Bell className="h-5 w-5"/>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-[var(--sussbury-danger)] text-[var(--sussbury-on-verdict)] text-[10px] font-normal rounded-full flex items-center justify-center border-2 border-[var(--sussbury-ground)] ">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <div
            className={`absolute ${ 'end-0'} mt-4 w-[350px] max-h-[400px] overflow-hidden bg-[var(--sussbury-surface)] dark:bg-[var(--sussbury-surface)] border ${
 theme === 'dark' ? 'border-[var(--sussbury-border)]' : 'border-[var(--sussbury-border)]'} rounded-[12px] z-[100] flex flex-col`}
          >
            <div className={`p-4 border-b ${theme === 'dark' ? 'border-[var(--sussbury-border)] bg-[var(--sussbury-ground)]' : 'border-[var(--sussbury-border)] bg-[var(--sussbury-ground)]'} flex items-center justify-between`}>
              <h4 className="text-xs font-normal text-[var(--sussbury-text-muted)]">{c.title}</h4>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    const newValue = !isSoundEnabled;
                    setIsSoundEnabled(newValue);
                    localStorage.setItem('sentry_sound_enabled', String(newValue));
                  }}
                  className="p-1 hover:bg-[var(--sussbury-ground)] rounded-lg text-[var(--sussbury-text)]/40 hover:text-[var(--sussbury-text)] transition-colors">
                  {isSoundEnabled ? <Volume2 className="w-4 h-4"/> : <VolumeX className="w-4 h-4"/>}
                </button>
                <button 
                  onClick={markAllAsRead}
                  className="text-[10px] font-normal text-[var(--sussbury-accent)] hover:text-[var(--sussbury-accent)] underline decoration-[var(--sussbury-accent)]/30 underline-offset-4">
                  {c.markAll}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {alerts.length > 0 ? (
                alerts.map(alert => (
                  <div 
                    key={alert.id}
                    className={`p-4 border-b ${theme === 'dark' ? 'border-[var(--sussbury-border)]' : 'border-[var(--sussbury-border)]'} hover:bg-[var(--sussbury-ground)] transition-colors relative group`}
                  >
                    {!alert.is_read && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--sussbury-accent)]"/>
                    )}
                    <div className="flex gap-3">
                      <div className={`p-2 rounded-lg shrink-0 ${theme === 'dark' ? 'bg-[var(--sussbury-ground)]' : 'bg-[var(--sussbury-ground)]'}`}>
                        {getAlertIcon(alert.alert_type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-normal tracking-tight ${theme === 'dark' ? 'text-[var(--sussbury-text)]' : 'text-[var(--sussbury-text)]'}`}>
                            {alert.senior_name}
                          </span>
                          <span className="text-[9px] text-[var(--sussbury-text-muted)]">
                            {getTimeAgo(alert.created_at)}
                          </span>
                        </div>
                        <p className={`text-[11px] leading-snug mb-3 ${theme === 'dark' ? 'text-[var(--sussbury-text)]/60' : 'text-[var(--sussbury-text-muted)]'}`}>
                          {alert.message || (alert.alert_type === 'critical_threat' ? c.critical : alert.alert_type)}
                        </p>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => markAsRead(alert.id)}
                            className="text-[9px] font-normal text-[var(--sussbury-accent)] bg-[var(--sussbury-accent)]/10 px-2 py-1 rounded-lg">
                            {c.details}
                          </button>
                          <button 
                            onClick={() => markAsRead(alert.id)}
                            className="opacity-0 group-hover:opacity-100 text-[9px] font-normal text-[var(--sussbury-text-muted)] transition-opacity">
                            {c.dismiss}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center flex flex-col items-center gap-3">
                  <div className={`p-4 rounded-full ${theme === 'dark' ? 'bg-[var(--sussbury-ground)]' : 'bg-[var(--sussbury-ground)]'}`}>
                    <Bell className="w-8 h-8 text-[var(--sussbury-text-muted)]"/>
                  </div>
                  <p className="text-[10px] font-normal text-[var(--sussbury-text-muted)]">
                    {c.empty}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onViewAll?.()}
              className={`w-full p-4 text-center text-[10px] font-normal ${theme === 'dark' ? 'bg-[var(--sussbury-ground)] hover:bg-[var(--sussbury-ground)] text-[var(--sussbury-text-muted)]' : 'bg-[var(--sussbury-ground)] hover:bg-[var(--sussbury-ground)] text-[var(--sussbury-text-muted)]'}`}>
              {c.viewAll}
            </button>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
