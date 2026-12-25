/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthView } from './components/AuthView';
import { OnboardingWizard } from './components/OnboardingWizard';
import { PublicSite } from './components/PublicSite';
import { apiRequest, setAuthToken } from './lib/api';
import type { Business, ProviderSummary, UserProfile } from './types';

export default function App() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [isDemoAccount, setIsDemoAccount] = useState(false);

  const [authScreen, setAuthScreen] = useState<null | 'login' | 'register'>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    apiRequest<{
      user: UserProfile;
      business: Business | null;
      providers: ProviderSummary[];
      isDemoAccount?: boolean;
    }>('/auth/me')
      .then((res) => {
        setUser(res.user);
        setBusiness(res.business);
        setProviders(res.providers || []);
        setIsDemoAccount(Boolean(res.isDemoAccount));
      })
      .catch(() => {
        setUser(null);
        setBusiness(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  async function handleLaunchDemo() {
    setDemoLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        user: UserProfile;
        business: Business;
        providers: ProviderSummary[];
        isDemoAccount: boolean;
      }>('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role: 'owner' }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setBusiness(res.business);
      setProviders(res.providers || []);
      setIsDemoAccount(true);
      setAuthScreen(null);
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setBusiness(null);
    setIsDemoAccount(false);
    setAuthScreen(null);
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="font-display text-sm font-medium text-slate-600">Loading ApexScale AI...</p>
      </div>
    );
  }

  // Authenticated state
  if (user && business) {
    if (!business.onboardingCompleted && !isDemoAccount) {
      return (
        <OnboardingWizard
          business={business}
          onComplete={(updated) => setBusiness(updated)}
        />
      );
    }

    return (
      <AppShell
        user={user}
        business={business}
        providers={providers}
        isDemoAccount={isDemoAccount}
        onBusinessUpdated={setBusiness}
        onUserUpdated={setUser}
        onLogout={handleLogout}
      />
    );
  }

  // Auth screen
  if (authScreen) {
    return (
      <AuthView
        initialMode={authScreen}
        onBack={() => setAuthScreen(null)}
        onSuccess={(payload) => {
          setUser(payload.user);
          setBusiness(payload.business);
          setProviders(payload.providers);
          setIsDemoAccount(Boolean(payload.isDemoAccount));
          setAuthScreen(null);
        }}
      />
    );
  }

  // Public marketing website
  return (
    <PublicSite
      onOpenAuth={(mode) => setAuthScreen(mode)}
      onLaunchDemo={handleLaunchDemo}
      demoLoading={demoLoading}
    />
  );
}
