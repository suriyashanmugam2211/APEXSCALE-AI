import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { Business, ProviderSummary, UserProfile } from '../types';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  onBack: () => void;
  onSuccess: (payload: {
    user: UserProfile;
    business: Business | null;
    providers: ProviderSummary[];
    isDemoAccount?: boolean;
  }) => void;
}

export function AuthView({ initialMode, onBack, onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('salon');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        const res = await apiRequest<{ message: string }>('/auth/password-reset', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfo(res.message);
      } else if (mode === 'register') {
        const res = await apiRequest<{
          token: string;
          user: UserProfile;
          business: Business;
          providers: ProviderSummary[];
        }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, phone, businessName, category }),
        });
        setAuthToken(res.token);
        onSuccess({ user: res.user, business: res.business, providers: res.providers, isDemoAccount: false });
      } else {
        const res = await apiRequest<{
          token: string;
          user: UserProfile;
          business: Business | null;
          providers: ProviderSummary[];
        }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onSuccess({ user: res.user, business: res.business, providers: res.providers, isDemoAccount: false });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(role: 'owner' | 'staff') {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        user: UserProfile;
        business: Business;
        providers: ProviderSummary[];
        isDemoAccount: boolean;
      }>('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setAuthToken(res.token);
      onSuccess({
        user: res.user,
        business: res.business,
        providers: res.providers,
        isDemoAccount: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12">
      {/* Left studio panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-slate-950 text-white p-12 flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to ApexScale AI
          </button>
          <h1 className="mt-10 font-display text-3xl font-bold leading-tight [text-wrap:balance]">
            Run every enquiry, booking, and follow-up from one calm workspace.
          </h1>
          <p className="mt-4 text-slate-300 text-sm leading-relaxed max-w-sm">
            Create an isolated workspace for your business or explore our seeded Glow Studio Chennai salon account right away.
          </p>
        </div>

        <div className="pt-6 border-t border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-teal-600 text-white font-display font-semibold text-sm flex items-center justify-center shrink-0">
              AV
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Ava AI Receptionist</p>
              <p className="text-xs text-slate-400">Tamil · English · Tanglish · Hindi</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <div className="lg:hidden mb-6">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          </div>

          <h2 className="font-display text-2xl font-bold text-slate-950">
            {mode === 'login' ? 'Sign in to ApexScale' : mode === 'register' ? 'Create your business account' : 'Reset password'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Access your dashboard, Ava receptionist, and booking calendar.'
              : mode === 'register'
              ? 'Start with a guided 6-step setup for your studio.'
              : 'Enter your account email to request a reset link.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Full Name</span>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    placeholder="Priya Narayanan"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">Business Name</span>
                    <input
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      placeholder="Aura Salon"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">Category</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="salon">Salon / Beauty Studio</option>
                      <option value="tuition">Tuition Centre</option>
                      <option value="repair">Repair Shop</option>
                      <option value="clinic">Clinic (Admin)</option>
                      <option value="retail">Local Retail</option>
                      <option value="agency">Digital Agency</option>
                      <option value="fitness">Fitness Studio</option>
                    </select>
                  </label>
                </div>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Phone Number</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    placeholder="+91 98401 55210"
                  />
                </label>
              </>
            )}

            <label className="block text-sm">
              <span className="font-medium text-slate-700">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder="you@business.in"
              />
            </label>

            {mode !== 'reset' && (
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Password</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="••••••••"
                />
              </label>
            )}

            {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
            {info && <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">{info}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Workspace'
                : 'Send Reset Instructions'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-slate-600">
            {mode === 'login' ? (
              <>
                <button type="button" onClick={() => setMode('register')} className="hover:text-slate-950 font-medium cursor-pointer">
                  Need an account? Register
                </button>
                <button type="button" onClick={() => setMode('reset')} className="hover:text-slate-950 cursor-pointer">
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setMode('login')} className="hover:text-slate-950 font-medium cursor-pointer">
                Back to Sign In
              </button>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-3">Quick Demo Access — Glow Studio Chennai</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('owner')}
                className="py-2 px-3 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                Demo Owner View
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('staff')}
                className="py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Demo Staff View
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
