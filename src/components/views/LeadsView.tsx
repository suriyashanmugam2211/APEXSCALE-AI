import { Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatDateTimeIST } from '../../lib/api';
import type { Followup, Lead, LeadStatus } from '../../types';

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up Required',
  'Converted',
  'Not Interested',
];

export function LeadsView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Lead | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    interestedService: '',
    enquiry: '',
    source: 'manual' as Lead['source'],
    nextFollowupAt: '',
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [leadRes, fuRes] = await Promise.all([
        apiRequest<{ leads: Lead[] }>(
          `/leads?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(query)}`,
        ),
        apiRequest<{ followups: Followup[] }>('/followups'),
      ]);
      setLeads(leadRes.leads);
      setFollowups(fuRes.followups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leads.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, query]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/leads', { method: 'POST', body: JSON.stringify(form) });
      setShowAdd(false);
      setForm({
        customerName: '',
        phone: '',
        email: '',
        interestedService: '',
        enquiry: '',
        source: 'manual',
        nextFollowupAt: '',
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create lead.');
    }
  }

  async function updateLeadStatus(id: string, status: LeadStatus) {
    try {
      const res = await apiRequest<{ lead: Lead }>(`/leads/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setLeads((prev) => prev.map((l) => (l.id === id ? res.lead : l)));
      if (selected?.id === id) setSelected(res.lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update lead.');
    }
  }

  async function deleteLead(id: string) {
    try {
      await apiRequest(`/leads/${id}`, { method: 'DELETE' });
      setLeads((prev) => prev.filter((l) => l.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete lead.');
    }
  }

  async function completeFollowup(id: string) {
    setError('');
    try {
      await apiRequest(`/followups/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'completed' }),
      });
      setFollowups((prev) => prev.map((f) => (f.id === id ? { ...f, status: 'completed' } : f)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete follow-up.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Explainable heuristic priority scores · Automatic capture from Ava
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            Lead Management
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Lead
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone, service..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', ...LEAD_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                statusFilter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-950'
              }`}
            >
              {st === 'all' ? 'All' : st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {loading ? (
            <div className="h-56 animate-pulse bg-slate-100" />
          ) : leads.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">No leads found.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Lead</th>
                  <th className="py-3 px-4">Interest</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((l) => (
                  <tr
                    key={l.id}
                    onClick={() => setSelected(l)}
                    className={`cursor-pointer hover:bg-slate-50 ${selected?.id === l.id ? 'bg-teal-50/40' : ''}`}
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-950">{l.customerName}</p>
                      <p className="text-xs text-slate-500 font-mono-tabular">
                        {l.phone} · {l.source}
                      </p>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <p className="text-slate-900 truncate">{l.interestedService || 'General Enquiry'}</p>
                      <p className="text-xs text-slate-500 truncate">{l.enquiry}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {l.priorityScore}
                    </td>
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Lead status for ${l.customerName}`}
                        value={l.status}
                        onChange={(e) => updateLeadStatus(l.id, e.target.value as LeadStatus)}
                        className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white"
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label="Delete lead"
                        onClick={() => deleteLead(l.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Detail & Follow-up Queue */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-950 mb-3">
              {selected ? 'Lead Details & Score Explanation' : 'Select a Lead'}
            </h2>
            {selected ? (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-950">{selected.customerName}</p>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    {selected.phone} {selected.email ? `· ${selected.email}` : ''}
                  </p>
                </div>
                <p className="text-slate-700 leading-relaxed">{selected.enquiry}</p>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="font-mono-tabular text-xs font-semibold text-slate-900">
                    Heuristic Priority: {selected.priorityScore} / 100
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{selected.scoreExplanation}</p>
                </div>
                <p className="text-xs text-slate-500">Captured {formatDateTimeIST(selected.createdAt)}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Click any lead row to inspect its enquiry details and priority scoring breakdown.
              </p>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-950 mb-3">Pending Follow-ups</h2>
            {followups.filter((f) => f.status === 'pending').length === 0 ? (
              <p className="text-xs text-slate-500">No pending reminders right now.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {followups
                  .filter((f) => f.status === 'pending')
                  .map((f) => (
                    <div key={f.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-slate-900">{f.title}</p>
                        <p className="text-xs text-slate-500">{formatDateTimeIST(f.dueAt)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => completeFollowup(f.id)}
                        className="text-xs font-medium text-teal-700 hover:underline shrink-0 cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-950">Add Manual Lead</h2>
              <button type="button" onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Customer Name</span>
              <input
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="font-medium text-slate-700">Phone</span>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-700">Interested Service</span>
                <input
                  value={form.interestedService}
                  onChange={(e) => setForm({ ...form, interestedService: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Bridal Trial"
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Enquiry</span>
              <textarea
                required
                rows={3}
                value={form.enquiry}
                onChange={(e) => setForm({ ...form, enquiry: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Next Follow-up (optional)</span>
              <input
                type="datetime-local"
                value={form.nextFollowupAt}
                onChange={(e) => setForm({ ...form, nextFollowupAt: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Save Lead
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
