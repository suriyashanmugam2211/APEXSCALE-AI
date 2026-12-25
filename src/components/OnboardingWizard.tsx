import { Check, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { Business, BusinessHour, SupportedLanguage } from '../types';

interface OnboardingWizardProps {
  business: Business;
  onComplete: (updated: Business) => void;
}

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STEP_LABELS = ['Profile', 'Hours', 'Services', 'Ava AI', 'Knowledge', 'Finish'];

export function OnboardingWizard({ business, onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [profile, setProfile] = useState({
    name: business.name,
    category: business.category,
    description: business.description,
    address: business.address,
    phone: business.phone,
    email: business.email,
    timezone: business.timezone || 'Asia/Kolkata',
    preferredLanguage: business.preferredLanguage || ('en' as SupportedLanguage),
  });

  const [hours, setHours] = useState<BusinessHour[]>(business.hours);
  const [servicesDraft, setServicesDraft] = useState<
    Array<{ name: string; category: string; price: string; durationMinutes: string }>
  >([{ name: 'Precision Haircut & Blowdry', category: 'Hair', price: '750', durationMinutes: '45' }]);

  const [aiConfig, setAiConfig] = useState({
    aiReceptionistName: business.aiReceptionistName || 'Ava',
    aiGreeting: business.aiGreeting,
    aiTone: business.aiTone,
    aiVoice: business.aiVoice || 'meera',
    aiCapabilities: business.aiCapabilities,
  });

  const [faqTitle, setFaqTitle] = useState('Cancellation & Studio FAQ');
  const [faqContent, setFaqContent] = useState(
    'Appointments can be rescheduled free up to 4 hours before start time. We accept UPI, cards, and cash at reception.',
  );

  async function saveAndNext() {
    setError('');
    setSaving(true);
    try {
      if (step === 0) {
        await apiRequest('/business', { method: 'PATCH', body: JSON.stringify(profile) });
      } else if (step === 1) {
        await apiRequest('/business', { method: 'PATCH', body: JSON.stringify({ hours }) });
      } else if (step === 2) {
        for (const s of servicesDraft) {
          if (s.name.trim() && Number(s.price) >= 0) {
            await apiRequest('/services', {
              method: 'POST',
              body: JSON.stringify({
                name: s.name.trim(),
                category: s.category || 'General',
                description: '',
                price: Number(s.price) || 0,
                durationMinutes: Number(s.durationMinutes) || 45,
                available: true,
              }),
            });
          }
        }
      } else if (step === 3) {
        await apiRequest('/business', { method: 'PATCH', body: JSON.stringify(aiConfig) });
      } else if (step === 4) {
        if (faqTitle.trim() && faqContent.trim().length >= 10) {
          await apiRequest('/knowledge', {
            method: 'POST',
            body: JSON.stringify({ title: faqTitle, docType: 'faq', content: faqContent }),
          });
        }
      } else if (step === 5) {
        const res = await apiRequest<{ business: Business }>('/business', {
          method: 'PATCH',
          body: JSON.stringify({ onboardingCompleted: true }),
        });
        onComplete(res.business);
        return;
      }
      setStep((s) => Math.min(5, s + 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save step.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs font-medium text-teal-700">Studio Setup</p>
            <h1 className="font-display text-2xl font-bold text-slate-950">Configure {profile.name || 'your business'}</h1>
          </div>
          <span className="font-mono-tabular text-xs text-slate-500">Step {step + 1} of 6</span>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-6 gap-2 mb-8">
          {STEP_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={`text-left pt-2 border-t-2 transition-colors ${
                idx < step
                  ? 'border-teal-600 text-teal-700'
                  : idx === step
                  ? 'border-slate-900 text-slate-950 font-semibold'
                  : 'border-slate-200 text-slate-400'
              }`}
            >
              <span className="text-xs whitespace-nowrap">{idx + 1}. {label}</span>
            </button>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-8">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-950">Business Profile</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Business Name</span>
                  <input
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Category</span>
                  <select
                    value={profile.category}
                    onChange={(e) => setProfile({ ...profile, category: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="salon">Salons &amp; Beauty Studios</option>
                    <option value="tuition">Tuition Centre</option>
                    <option value="repair">Repair Shop</option>
                    <option value="clinic">Clinic (Administrative)</option>
                    <option value="retail">Small Retail</option>
                    <option value="agency">Digital Agency</option>
                    <option value="fitness">Fitness Studio</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Description</span>
                <textarea
                  rows={3}
                  value={profile.description}
                  onChange={(e) => setProfile({ ...profile, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Address</span>
                <input
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid sm:grid-cols-3 gap-4">
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Phone</span>
                  <input
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Timezone</span>
                  <select
                    value={profile.timezone}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="Asia/Singapore">Asia/Singapore</option>
                    <option value="Asia/Dubai">Asia/Dubai</option>
                    <option value="UTC">UTC</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Default Language</span>
                  <select
                    value={profile.preferredLanguage}
                    onChange={(e) => setProfile({ ...profile, preferredLanguage: e.target.value as SupportedLanguage })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="en">English</option>
                    <option value="ta">Tamil</option>
                    <option value="tanglish">Tanglish</option>
                    <option value="hi">Hindi</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-950 mb-4">Operating Hours</h2>
              {hours.map((h, idx) => (
                <div key={h.dayOfWeek} className="grid grid-cols-12 items-center gap-3 py-2 border-b border-slate-100">
                  <label className="col-span-4 flex items-center gap-2 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={h.isOpen}
                      onChange={(e) => {
                        const copy = [...hours];
                        copy[idx] = { ...h, isOpen: e.target.checked };
                        setHours(copy);
                      }}
                    />
                    {DAY_LABELS[h.dayOfWeek]}
                  </label>
                  <input
                    type="time"
                    disabled={!h.isOpen}
                    value={h.openTime}
                    onChange={(e) => {
                      const copy = [...hours];
                      copy[idx] = { ...h, openTime: e.target.value };
                      setHours(copy);
                    }}
                    className="col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:opacity-40"
                  />
                  <input
                    type="time"
                    disabled={!h.isOpen}
                    value={h.closeTime}
                    onChange={(e) => {
                      const copy = [...hours];
                      copy[idx] = { ...h, closeTime: e.target.value };
                      setHours(copy);
                    }}
                    className="col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:opacity-40"
                  />
                </div>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-950">Services &amp; Pricing</h2>
                <button
                  type="button"
                  onClick={() =>
                    setServicesDraft([...servicesDraft, { name: '', category: 'Hair', price: '500', durationMinutes: '45' }])
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Service
                </button>
              </div>
              {servicesDraft.map((s, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2.5 items-center">
                  <input
                    placeholder="Service name"
                    value={s.name}
                    onChange={(e) => {
                      const copy = [...servicesDraft];
                      copy[idx].name = e.target.value;
                      setServicesDraft(copy);
                    }}
                    className="col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    value={s.price}
                    onChange={(e) => {
                      const copy = [...servicesDraft];
                      copy[idx].price = e.target.value;
                      setServicesDraft(copy);
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                  <input
                    type="number"
                    placeholder="Min"
                    value={s.durationMinutes}
                    onChange={(e) => {
                      const copy = [...servicesDraft];
                      copy[idx].durationMinutes = e.target.value;
                      setServicesDraft(copy);
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                  <button
                    type="button"
                    aria-label="Remove service"
                    onClick={() => setServicesDraft(servicesDraft.filter((_, i) => i !== idx))}
                    className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-950">AI Receptionist Configuration</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Receptionist Name</span>
                  <input
                    value={aiConfig.aiReceptionistName}
                    onChange={(e) => setAiConfig({ ...aiConfig, aiReceptionistName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm">
                  <span className="font-medium text-slate-700">Tone</span>
                  <select
                    value={aiConfig.aiTone}
                    onChange={(e) =>
                      setAiConfig({ ...aiConfig, aiTone: e.target.value as Business['aiTone'] })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="warm_professional">Warm &amp; Professional</option>
                    <option value="friendly_casual">Friendly &amp; Casual</option>
                    <option value="luxury_concierge">Luxury Concierge</option>
                    <option value="concise_direct">Concise &amp; Direct</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Greeting Message</span>
                <textarea
                  rows={3}
                  value={aiConfig.aiGreeting}
                  onChange={(e) => setAiConfig({ ...aiConfig, aiGreeting: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid sm:grid-cols-2 gap-2 pt-2 text-sm">
                {(
                  [
                    ['booking', 'Check slots & create bookings'],
                    ['leads', 'Capture & score customer leads'],
                    ['knowledge', 'Answer from Knowledge Base'],
                    ['handover', 'Transfer complex chats to staff'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={aiConfig.aiCapabilities[key]}
                      onChange={(e) =>
                        setAiConfig({
                          ...aiConfig,
                          aiCapabilities: { ...aiConfig.aiCapabilities, [key]: e.target.checked },
                        })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-950">Starter Knowledge Base</h2>
              <p className="text-sm text-slate-600">
                Add key policies or FAQs now so {aiConfig.aiReceptionistName} only answers with verified facts. You can upload PDF, TXT, DOCX, or CSV files anytime later.
              </p>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Document Title</span>
                <input
                  value={faqTitle}
                  onChange={(e) => setFaqTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">FAQ / Policy Text</span>
                <textarea
                  rows={5}
                  value={faqContent}
                  onChange={(e) => setFaqContent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="text-center py-6 space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
                <Check className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-950">Ready to launch {profile.name}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your profile, hours, services, receptionist settings, and starter knowledge base are saved. Open your dashboard to test {aiConfig.aiReceptionistName} right away.
              </p>
            </div>
          )}

          {error && <p className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

          <div className="mt-8 pt-5 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              disabled={step === 0 || saving}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-950 disabled:opacity-40 cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={saveAndNext}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : step === 5 ? 'Enter Dashboard' : 'Save & Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
