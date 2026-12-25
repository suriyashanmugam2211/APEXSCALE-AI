import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency, formatDateTimeIST } from '../../lib/api';
import type {
  Business,
  BusinessService,
  ProviderSummary,
  StaffMember,
  SupportedLanguage,
  UserProfile,
  Workflow,
  WorkflowExecution,
} from '../../types';

// ============================================================
// WORKFLOWS VIEW
// ============================================================
export function WorkflowsView() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ workflows: Workflow[]; executions: WorkflowExecution[] }>('/workflows')
      .then((res) => {
        setWorkflows(res.workflows);
        setExecutions(res.executions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load workflows.'));
  }, []);

  async function toggleWorkflow(wf: Workflow) {
    setError('');
    try {
      const res = await apiRequest<{ workflow: Workflow }>(`/workflows/${wf.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !wf.enabled }),
      });
      setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? res.workflow : w)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update workflow.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">Core automated flows for leads, bookings, follow-ups, and handover</p>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
          Workflow Automation
        </h1>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

      <div className="grid md:grid-cols-2 gap-4">
        {workflows.map((wf) => (
          <div key={wf.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-slate-950">{wf.name}</h2>
                <button
                  type="button"
                  onClick={() => toggleWorkflow(wf)}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    wf.enabled ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {wf.enabled ? 'Active' : 'Paused'}
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-3">
                <strong>Trigger:</strong> {wf.triggerDescription}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                <strong>Condition:</strong> {wf.conditions}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                <strong>Action:</strong> {wf.actionDescription}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-950">Execution History</h2>
        </div>
        {executions.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No workflow runs recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {executions.map((ex) => (
              <div key={ex.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{ex.workflowName}</p>
                  <p className="text-xs text-slate-600">{ex.details}</p>
                </div>
                <div className="text-xs text-slate-500 font-mono-tabular shrink-0">
                  {ex.status} · {formatDateTimeIST(ex.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// INTEGRATIONS VIEW
// ============================================================
export function IntegrationsView() {
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ providers: ProviderSummary[] }>('/integrations')
      .then((res) => setProviders(res.providers))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">Truthful live connection status · External keys stay strictly server-side</p>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
          Integrations
        </h1>
      </div>

      {loading ? (
        <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div key={p.provider} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-slate-950">{p.name}</h2>
                <span
                  className={`text-xs font-semibold ${
                    p.status === 'connected'
                      ? 'text-teal-700'
                      : p.status === 'demo_mode'
                      ? 'text-amber-700'
                      : 'text-slate-500'
                  }`}
                >
                  {p.status === 'connected'
                    ? 'Connected (Live)'
                    : p.status === 'demo_mode'
                    ? 'Demo Storage Active'
                    : 'Disconnected'}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
              <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                {p.details}
              </p>
              <p className="text-[11px] font-mono-tabular text-slate-400">
                Env vars: {p.requiredEnv.join(', ')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// SETTINGS VIEW (Business profile, services, staff, Ava config)
// ============================================================
export function SettingsView({
  business,
  onBusinessUpdated,
}: {
  business: Business;
  onBusinessUpdated: (b: Business) => void;
}) {
  const [form, setForm] = useState(business);
  const [services, setServices] = useState<BusinessService[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const [newSvc, setNewSvc] = useState({ name: '', category: 'Hair', price: '800', durationMinutes: '45' });
  const [newStaff, setNewStaff] = useState({ name: '', roleTitle: 'Stylist', phone: '' });

  useEffect(() => {
    setForm(business);
  }, [business]);

  async function loadExtras() {
    try {
      const res = await apiRequest<{ services: BusinessService[]; staff: StaffMember[] }>('/business');
      setServices(res.services);
      setStaff(res.staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load services & staff.');
    }
  }

  useEffect(() => {
    void loadExtras();
  }, []);

  async function saveBusiness(e: FormEvent) {
    e.preventDefault();
    setSavedMsg('');
    setError('');
    try {
      const res = await apiRequest<{ business: Business }>('/business', {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.name,
          address: form.address,
          phone: form.phone,
          email: form.email,
          description: form.description,
          aiReceptionistName: form.aiReceptionistName,
          aiGreeting: form.aiGreeting,
          aiTone: form.aiTone,
          preferredLanguage: form.preferredLanguage,
        }),
      });
      onBusinessUpdated(res.business);
      setSavedMsg('Business settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  }

  async function addService(e: FormEvent) {
    e.preventDefault();
    if (!newSvc.name.trim()) return;
    setError('');
    try {
      await apiRequest('/services', {
        method: 'POST',
        body: JSON.stringify({
          name: newSvc.name,
          category: newSvc.category,
          price: Number(newSvc.price),
          durationMinutes: Number(newSvc.durationMinutes),
          available: true,
        }),
      });
      setNewSvc({ name: '', category: 'Hair', price: '800', durationMinutes: '45' });
      await loadExtras();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add service.');
    }
  }

  async function deleteService(id: string) {
    setError('');
    try {
      await apiRequest(`/services/${id}`, { method: 'DELETE' });
      setServices((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete service.');
    }
  }

  async function addStaff(e: FormEvent) {
    e.preventDefault();
    if (!newStaff.name.trim()) return;
    setError('');
    try {
      await apiRequest('/business/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: newStaff.name,
          roleTitle: newStaff.roleTitle,
          phone: newStaff.phone,
          specialties: [],
        }),
      });
      setNewStaff({ name: '', roleTitle: 'Stylist', phone: '' });
      await loadExtras();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add staff member.');
    }
  }

  async function deleteStaff(id: string) {
    setError('');
    try {
      await apiRequest(`/business/staff/${id}`, { method: 'DELETE' });
      setStaff((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete staff member.');
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Manage business profile, services, staff, and Ava receptionist behavior</p>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

      <form onSubmit={saveBusiness} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-950">Business &amp; AI Receptionist</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="text-sm">
            <span className="font-medium text-slate-700">Business Name</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm">
            <span className="font-medium text-slate-700">Receptionist Name</span>
            <input
              value={form.aiReceptionistName}
              onChange={(e) => setForm({ ...form, aiReceptionistName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm">
            <span className="font-medium text-slate-700">Phone</span>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm">
            <span className="font-medium text-slate-700">Email</span>
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
        </div>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Address</span>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">AI Greeting Message</span>
          <textarea
            rows={2}
            value={form.aiGreeting}
            onChange={(e) => setForm({ ...form, aiGreeting: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex items-center justify-between">
          <span className="text-xs text-teal-700 font-medium">{savedMsg}</span>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>

      {/* Services CRUD */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-950">Services &amp; Pricing ({services.length})</h2>
        <div className="divide-y divide-slate-100">
          {services.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-slate-950">{s.name}</p>
                <p className="text-xs text-slate-500">
                  {s.category} · {s.durationMinutes} min · {formatCurrency(s.price, business.currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteService(s.id)}
                className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={addService} className="grid sm:grid-cols-12 gap-2.5 pt-3 border-t border-slate-200">
          <input
            required
            placeholder="New service name"
            value={newSvc.name}
            onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
            className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Price"
            value={newSvc.price}
            onChange={(e) => setNewSvc({ ...newSvc, price: e.target.value })}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
          />
          <input
            type="number"
            placeholder="Min"
            value={newSvc.durationMinutes}
            onChange={(e) => setNewSvc({ ...newSvc, durationMinutes: e.target.value })}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
          />
          <button
            type="submit"
            className="sm:col-span-3 py-2 px-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Service
          </button>
        </form>
      </div>

      {/* Staff CRUD */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-950">Team Members ({staff.length})</h2>
        <div className="divide-y divide-slate-100">
          {staff.map((st) => (
            <div key={st.id} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-slate-950">{st.name}</p>
                <p className="text-xs text-slate-500">
                  {st.roleTitle} {st.phone ? `· ${st.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteStaff(st.id)}
                className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={addStaff} className="grid sm:grid-cols-12 gap-2.5 pt-3 border-t border-slate-200">
          <input
            required
            placeholder="Staff name"
            value={newStaff.name}
            onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
            className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Role title"
            value={newStaff.roleTitle}
            onChange={(e) => setNewStaff({ ...newStaff, roleTitle: e.target.value })}
            className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={newStaff.phone}
            onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
            className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="sm:col-span-2 py-2 px-3 text-sm font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
          >
            Add
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// USER PROFILE VIEW
// ============================================================
export function ProfileView({
  user,
  onUserUpdated,
}: {
  user: UserProfile;
  onUserUpdated: (u: UserProfile) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(user.preferredLanguage);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaved('');
    setError('');
    try {
      const res = await apiRequest<{ user: UserProfile }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, preferredLanguage }),
      });
      onUserUpdated(res.user);
      setSaved('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">User Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          {user.email} · Role: {user.role}
        </p>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Full Name</span>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Phone</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Preferred Language</span>
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="en">English</option>
            <option value="ta">Tamil (தமிழ்)</option>
            <option value="tanglish">Tanglish</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
        </label>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-teal-700 font-medium">{saved}</span>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
