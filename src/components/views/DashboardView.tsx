import { ArrowRight, Calendar, MessageSquare, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, formatCurrency, formatDateTimeIST } from '../../lib/api';
import type { AnalyticsPayload, AppPage, Business } from '../../types';

interface DashboardViewProps {
  business: Business;
  onNavigate: (page: AppPage) => void;
}

export function DashboardView({ business, onNavigate }: DashboardViewProps) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [rangeDays, setRangeDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<AnalyticsPayload>(`/analytics?days=${rangeDays}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rangeDays]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="h-72 bg-slate-200 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
        {error || 'No dashboard metrics available yet.'}
      </div>
    );
  }

  const { summary } = data;

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {business.name} · {business.timezone}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
            Studio Overview
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  rangeDays === d ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('receptionist')}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Ava
          </button>
        </div>
      </div>

      {/* Handover Alert Strip (only if pending human escalations exist) */}
      {summary.pendingHandovers > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-950">
            <strong>{summary.pendingHandovers}</strong> customer conversation
            {summary.pendingHandovers === 1 ? '' : 's'} waiting for human assistance inside the Customer Inbox.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('inbox')}
            className="text-sm font-semibold text-amber-900 hover:underline inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            Review Inbox <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary KPI Grid — flat single-level borders, tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Enquiries', value: summary.totalEnquiries, sub: `${summary.newLeads} new leads` },
          {
            label: 'Appointments Booked',
            value: summary.appointmentsBooked,
            sub: `${summary.completedAppointments} completed · ${summary.appointmentCompletionRate}%`,
          },
          {
            label: 'Lead Conversion Rate',
            value: `${summary.leadConversionRate}%`,
            sub: `${summary.convertedLeads} of ${summary.totalLeads} leads`,
          },
          {
            label: 'Estimated Time Saved',
            value: `${summary.estimatedHoursSaved} hrs`,
            sub: `~${formatCurrency(summary.estimatedCostSavings, business.currency)} cost est.`,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-2 font-mono-tabular text-2xl sm:text-3xl font-semibold text-slate-950">
              {kpi.value}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-950">
              7-Day Enquiries &amp; Appointments
            </h2>
            <span className="text-xs text-slate-500">Live database records</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trendDays} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="enquiries"
                  name="Enquiries"
                  stroke="#0F172A"
                  fill="#E2E8F0"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="appointments"
                  name="Appointments"
                  stroke="#0D9488"
                  fill="#CCFBF1"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-950 mb-4">
            Lead Pipeline
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.leadStatusDistribution}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
              >
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" name="Leads" fill="#0D9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Upcoming Appointments & Recent Leads */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-950">Upcoming Appointments</h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {data.upcomingAppointments.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No upcoming bookings yet.{' '}
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-teal-700 font-medium hover:underline cursor-pointer"
              >
                Create your first booking
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-950 truncate">{a.customerName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {a.serviceName} · {formatDateTimeIST(a.startTime)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular text-xs font-medium text-slate-700">{a.bookingRef}</p>
                    <p className="text-xs text-teal-700">{a.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-950">Recent Leads</h2>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              Manage Leads
            </button>
          </div>
          {data.recentLeads.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No leads captured yet. Enquiries handled by Ava appear here automatically.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentLeads.map((l) => (
                <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-950 truncate">{l.customerName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {l.interestedService || l.enquiry}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular text-xs font-semibold text-slate-900">{l.priorityScore}/100</p>
                    <p className="text-xs text-slate-500">{l.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-3 gap-4 pt-2">
        {[
          { page: 'receptionist' as AppPage, icon: MessageSquare, title: 'Test Ava Receptionist', desc: 'Chat or speak in Tamil & English' },
          { page: 'appointments' as AppPage, icon: Calendar, title: 'Check Slot Availability', desc: 'Internal conflict-free calendar' },
          { page: 'leads' as AppPage, icon: Users, title: 'Review Follow-ups', desc: `${summary.pendingFollowups} pending reminders` },
        ].map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onNavigate(item.page)}
            className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-4 text-left flex items-start gap-3 transition-colors cursor-pointer"
          >
            <item.icon className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-950">{item.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
