import {
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Calendar,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PenSquare,
  Plug,
  Settings,
  User,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest, formatDateTimeIST } from '../lib/api';
import type {
  AppPage,
  Business,
  NotificationItem,
  ProviderSummary,
  UserProfile,
} from '../types';
import { AnalyticsView } from './views/AnalyticsView';
import { AppointmentsView } from './views/AppointmentsView';
import { ContentStudioView } from './views/ContentStudioView';
import { DashboardView } from './views/DashboardView';
import { InboxView } from './views/InboxView';
import { KnowledgeView } from './views/KnowledgeView';
import { LeadsView } from './views/LeadsView';
import { ReceptionistView } from './views/ReceptionistView';
import { RoiView } from './views/RoiView';
import {
  IntegrationsView,
  ProfileView,
  SettingsView,
  WorkflowsView,
} from './views/WorkflowsIntegrationsViews';

interface AppShellProps {
  user: UserProfile;
  business: Business;
  providers: ProviderSummary[];
  isDemoAccount: boolean;
  onBusinessUpdated: (b: Business) => void;
  onUserUpdated: (u: UserProfile) => void;
  onLogout: () => Promise<void>;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'receptionist', label: 'AI Receptionist', icon: MessageSquare },
  { id: 'inbox', label: 'Customer Inbox', icon: Inbox },
  { id: 'leads', label: 'Lead Management', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'content', label: 'Content Studio', icon: PenSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'roi', label: 'ROI Calculator', icon: Calculator },
  { id: 'workflows', label: 'Workflows', icon: Workflow },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'profile', label: 'User Profile', icon: User },
];

export function AppShell({
  user,
  business,
  providers,
  isDemoAccount,
  onBusinessUpdated,
  onUserUpdated,
  onLogout,
}: AppShellProps) {
  const [page, setPage] = useState<AppPage>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

  const supabaseDemo = providers.find((p) => p.provider === 'supabase')?.mode !== 'live';
  const sarvamConfigured = providers.find((p) => p.provider === 'sarvam')?.status === 'connected';
  const googleConnected = providers.find((p) => p.provider === 'google_calendar')?.status === 'connected';

  useEffect(() => {
    apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications')
      .then((res) => {
        setNotifications(res.notifications);
        setUnread(res.unreadCount);
      })
      .catch(() => {});
  }, [page]);

  async function markAllRead() {
    await apiRequest('/notifications/mark-read', { method: 'POST' });
    setUnread(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === page);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-950 text-slate-300 flex flex-col shrink-0 transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => setPage('dashboard')}
            className="font-display text-lg font-bold text-white tracking-tight cursor-pointer"
          >
            ApexScale AI
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto clean-scroll px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPage(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-400' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center text-xs font-semibold shrink-0">
              {user.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user.fullName}</p>
              <p className="text-xs text-slate-400 truncate capitalize">
                {user.role} · {business.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-900 border border-slate-800 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-700 hover:text-slate-950"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-slate-500 truncate">
              {business.name} / <span className="text-slate-950 font-medium">{activeNav?.label}</span>
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {(supabaseDemo || isDemoAccount) && (
              <span className="text-xs font-medium text-amber-800 whitespace-nowrap">
                Demo Mode · Local Store
              </span>
            )}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 text-slate-600 hover:text-slate-950 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-teal-600 text-white text-[10px] font-semibold rounded-full flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-950">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-xs text-teal-700 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`p-3.5 text-xs ${n.isRead ? '' : 'bg-teal-50/40'}`}>
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.body}</p>
                          <p className="text-slate-400 mt-1">{formatDateTimeIST(n.createdAt)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {page === 'dashboard' && <DashboardView business={business} onNavigate={setPage} />}
          {page === 'receptionist' && (
            <ReceptionistView
              business={business}
              sarvamConfigured={sarvamConfigured}
              onNavigate={setPage}
            />
          )}
          {page === 'inbox' && <InboxView />}
          {page === 'leads' && <LeadsView />}
          {page === 'appointments' && (
            <AppointmentsView business={business} googleConnected={googleConnected} />
          )}
          {page === 'knowledge' && <KnowledgeView />}
          {page === 'content' && <ContentStudioView />}
          {page === 'analytics' && <AnalyticsView business={business} />}
          {page === 'roi' && <RoiView business={business} />}
          {page === 'workflows' && <WorkflowsView />}
          {page === 'integrations' && <IntegrationsView />}
          {page === 'settings' && (
            <SettingsView business={business} onBusinessUpdated={onBusinessUpdated} />
          )}
          {page === 'profile' && <ProfileView user={user} onUserUpdated={onUserUpdated} />}
        </main>
      </div>
    </div>
  );
}
