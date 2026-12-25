import { Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../../lib/api';
import type { Business, RoiInputs, RoiScenario } from '../../types';

export function RoiView({ business }: { business: Business }) {
  const [scenarios, setScenarios] = useState<RoiScenario[]>([]);
  const [scenarioName, setScenarioName] = useState('Baseline Monthly Estimate');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const [inputs, setInputs] = useState<RoiInputs>({
    dailyEnquiries: 35,
    avgResponseMinutes: 12,
    missedPerWeek: 18,
    avgCustomerValue: 1650,
    conversionRatePct: 35,
    employeeHourlyCost: 180,
    monthlyOperationalCost: 2499,
    automationSharePct: 60,
    recoveryRatePct: 35,
  });

  useEffect(() => {
    apiRequest<{ scenarios: RoiScenario[] }>('/roi/scenarios')
      .then((res) => setScenarios(res.scenarios))
      .catch(() => {});
  }, []);

  const calc = useMemo(() => {
    const autoShare = Math.min(0.85, Math.max(0.1, (inputs.automationSharePct ?? 60) / 100));
    const recRate = Math.min(0.75, Math.max(0.1, (inputs.recoveryRatePct ?? 35) / 100));
    const monthlyEnquiries = inputs.dailyEnquiries * 30;
    const minPer = Math.min(inputs.avgResponseMinutes, 8);
    const hoursSaved = Number(((monthlyEnquiries * autoShare * minPer) / 60).toFixed(1));
    const savings = Math.round(hoursSaved * inputs.employeeHourlyCost);
    const missedMonthly = (inputs.missedPerWeek / 7) * 30;
    const recovered = Number((missedMonthly * recRate).toFixed(1));
    const addRev = Math.round(recovered * (inputs.conversionRatePct / 100) * inputs.avgCustomerValue);
    const netMonthly = Math.round(savings + addRev - inputs.monthlyOperationalCost);
    return {
      hoursSaved,
      savings,
      recovered,
      addRev,
      netMonthly,
      yearly: netMonthly * 12,
    };
  }, [inputs]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const res = await apiRequest<{ scenario: RoiScenario }>('/roi/scenarios', {
        method: 'POST',
        body: JSON.stringify({ name: scenarioName, inputs }),
      });
      setScenarios((prev) => [res.scenario, ...prev]);
      setSavedMsg('Scenario saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save scenario.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError('');
    try {
      await apiRequest(`/roi/scenarios/${id}`, { method: 'DELETE' });
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete scenario.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">Transparent formulas with editable conservative assumptions</p>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
          ROI Calculator
        </h1>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
      {savedMsg && <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-4 py-3">{savedMsg}</p>}

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-950">Business Assumptions</h2>
          {(
            [
              ['dailyEnquiries', 'Daily customer enquiries'],
              ['avgResponseMinutes', 'Avg. response time (minutes)'],
              ['missedPerWeek', 'Missed enquiries per week'],
              ['avgCustomerValue', `Avg. customer value (${business.currency})`],
              ['conversionRatePct', 'Estimated conversion rate (%)'],
              ['employeeHourlyCost', `Staff hourly cost (${business.currency})`],
              ['monthlyOperationalCost', `Monthly platform cost (${business.currency})`],
              ['automationSharePct', 'Conservative AI share (%)'],
              ['recoveryRatePct', 'Missed enquiry recovery (%)'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-slate-700">{label}</span>
              <input
                type="number"
                value={inputs[key] ?? 0}
                onChange={(e) => setInputs({ ...inputs, [key]: Number(e.target.value) })}
                className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono-tabular text-right"
              />
            </label>
          ))}

          <div className="pt-3 border-t border-slate-200 flex gap-2">
            <input
              required
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Scenario name"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Scenario'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-slate-950 text-white rounded-xl p-6">
              <p className="text-xs text-slate-400">Estimated Monthly Net Benefit</p>
              <p className="mt-2 font-mono-tabular text-3xl font-bold">
                {formatCurrency(calc.netMonthly, business.currency)}
              </p>
              <p className="mt-2 text-xs text-teal-400">
                Est. Yearly: {formatCurrency(calc.yearly, business.currency)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Hours saved / mo</span>
                <span className="font-mono-tabular font-semibold">{calc.hoursSaved} hrs</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Operational savings</span>
                <span className="font-mono-tabular font-semibold">{formatCurrency(calc.savings, business.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Recovered enquiries</span>
                <span className="font-mono-tabular font-semibold">{calc.recovered}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Potential add. revenue</span>
                <span className="font-mono-tabular font-semibold">{formatCurrency(calc.addRev, business.currency)}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-4 py-3">
            These figures are estimates based on the information provided. Actual results may vary.
          </p>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Saved Scenarios ({scenarios.length})
              </h2>
            </div>
            {scenarios.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No saved scenarios yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {scenarios.map((s) => (
                  <div key={s.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-medium text-slate-950">{s.name}</p>
                      <p className="text-xs text-slate-500 font-mono-tabular">
                        Net {formatCurrency(s.outputs.netMonthlyBenefit, business.currency)}/mo · {s.outputs.hoursSavedMonthly} hrs saved
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
