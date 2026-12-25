import { Calendar as CalendarIcon, List, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  apiRequest,
  formatCurrency,
  formatDateIST,
  formatTimeIST,
  getTomorrowIST,
} from '../../lib/api';
import type {
  Appointment,
  AppointmentStatus,
  Business,
  BusinessService,
  StaffMember,
} from '../../types';

interface AppointmentsViewProps {
  business: Business;
  googleConnected: boolean;
}

const STATUSES: AppointmentStatus[] = ['Requested', 'Confirmed', 'Completed', 'Cancelled', 'No-show'];

export function AppointmentsView({ business, googleConnected }: AppointmentsViewProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<BusinessService[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    serviceId: '',
    staffId: '',
    date: getTomorrowIST(),
    time: '11:00',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    notes: '',
  });
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [apRes, bizRes] = await Promise.all([
        apiRequest<{ appointments: Appointment[] }>('/appointments'),
        apiRequest<{ services: BusinessService[]; staff: StaffMember[] }>('/business'),
      ]);
      setAppointments(apRes.appointments);
      setServices(bizRes.services);
      setStaff(bizRes.staff);
      if (!form.serviceId && bizRes.services.length > 0) {
        setForm((f) => ({ ...f, serviceId: bizRes.services[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!showCreate || !form.date || !form.serviceId) return;
    apiRequest<{ slots: string[] }>(
      `/appointments/availability?date=${encodeURIComponent(form.date)}&serviceId=${encodeURIComponent(form.serviceId)}${form.staffId ? `&staffId=${encodeURIComponent(form.staffId)}` : ''}`,
    )
      .then((res) => {
        setAvailableSlots(res.slots);
        if (res.slots.length > 0 && !res.slots.includes(form.time)) {
          setForm((f) => ({ ...f, time: res.slots[0] }));
        }
      })
      .catch(() => setAvailableSlots([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCreate, form.date, form.serviceId, form.staffId]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await apiRequest('/appointments', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreate(false);
      setForm((f) => ({ ...f, customerName: '', customerPhone: '', customerEmail: '', notes: '' }));
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: AppointmentStatus) {
    try {
      await apiRequest(`/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  const filtered = appointments.filter((a) => statusFilter === 'all' || a.status === statusFilter);

  // Group by date for Calendar View
  const groupedByDate = filtered.reduce<Record<string, Appointment[]>>((acc, appt) => {
    const key = formatDateIST(appt.startTime);
    acc[key] = acc[key] || [];
    acc[key].push(appt);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {googleConnected
              ? 'Google Calendar sync enabled'
              : 'Stored in internal database · Google Calendar not connected'}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            Appointments
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'calendar' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" /> Schedule
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Booking
          </button>
        </div>
      </div>

      {/* Status filter tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {['all', ...STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              statusFilter === st
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:text-slate-950'
            }`}
          >
            {st === 'all' ? 'All Bookings' : st}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="h-56 bg-slate-100 rounded-xl animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center text-sm text-slate-500">
          No appointments match this filter.
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Ref</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Service &amp; Staff</th>
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-700 whitespace-nowrap">
                    {a.bookingRef}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-950">{a.customerName}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">{a.customerPhone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-slate-900">{a.serviceName}</p>
                    <p className="text-xs text-slate-500">
                      {a.staffName || 'Studio Team'} · {a.durationMinutes} min · {a.source}
                    </p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                    <p>{formatDateIST(a.startTime)}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      {formatTimeIST(a.startTime)} – {formatTimeIST(a.endTime)}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-900 whitespace-nowrap">
                    {formatCurrency(a.price, business.currency)}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Status for ${a.bookingRef}`}
                      value={a.status}
                      onChange={(e) => updateStatus(a.id, e.target.value as AppointmentStatus)}
                      className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white text-slate-800"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-5">
          {Object.entries(groupedByDate).map(([dateLabel, items]) => (
            <div key={dateLabel} className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="font-display text-sm font-semibold text-slate-950 mb-3">{dateLabel}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((a) => (
                  <div key={a.id} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {formatTimeIST(a.startTime)}
                      </span>
                      <span className="text-teal-700 font-medium">{a.status}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-950">{a.customerName}</p>
                    <p className="text-xs text-slate-600">{a.serviceName}</p>
                    <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
                      {a.bookingRef} · {a.staffName || 'Studio Team'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Booking Drawer/Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-950">Create Appointment</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="font-medium text-slate-700">Service</span>
                <select
                  required
                  value={form.serviceId}
                  onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.durationMinutes}m · ₹{s.price})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-700">Staff Member</span>
                <select
                  value={form.staffId}
                  onChange={(e) => setForm({ ...form, staffId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Auto-assign</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="font-medium text-slate-700">Date</span>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-700">Available Slot</span>
                <select
                  required
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white font-mono-tabular"
                >
                  {availableSlots.length === 0 ? (
                    <option value="">No open slots on this date</option>
                  ) : (
                    availableSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="font-medium text-slate-700">Customer Name</span>
                <input
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-700">Phone Number</span>
                <input
                  required
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Notes (optional)</span>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            {formError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || availableSlots.length === 0}
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {saving ? 'Booking...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
