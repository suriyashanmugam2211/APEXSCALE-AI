import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, formatCurrency } from '../../lib/api';
import type { AnalyticsPayload, Business } from '../../types';

export function AnalyticsView({ business }: { business: Business }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiRequest<AnalyticsPayload>(`/analytics?days=${days}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) {
    return <div className="h-72 bg-slate-100 rounded-xl animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
        {error || 'No analytics data available.'}
      </div>
    );
  }

  const { summary } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Computed directly from persisted database records</p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            Business Analytics
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                days === d ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              {d === 365 ? '1y' : `${d}d`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Enquiries', value: summary.totalEnquiries },
          { label: 'Converted Leads', value: summary.convertedLeads },
          { label: 'Pending Follow-ups', value: summary.pendingFollowups },
          { label: 'Est. Monthly Savings', value: formatCurrency(summary.estimatedCostSavings, business.currency) },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-slate-950">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-950 mb-4">
            Enquiries, Bookings &amp; Conversions
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trendDays} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="enquiries" stroke="#0F172A" strokeWidth={2} name="Enquiries" />
                <Line type="monotone" dataKey="appointments" stroke="#0D9488" strokeWidth={2} name="Appointments" />
                <Line type="monotone" dataKey="converted" stroke="#4F46E5" strokeWidth={2} name="Converted" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-950 mb-4">
            Service Popularity
          </h2>
          {data.servicePopularity.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No appointment data recorded yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.servicePopularity} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="service" width={140} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="bookings" name="Bookings" fill="#0F172A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
