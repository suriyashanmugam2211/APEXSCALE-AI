import { ArrowRight, Check, Mail, Menu, Phone, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';

interface PublicSiteProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLaunchDemo: () => Promise<void>;
  demoLoading: boolean;
}

export function PublicSite({ onOpenAuth, onLaunchDemo, demoLoading }: PublicSiteProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    businessName: '',
    phone: '',
    message: '',
  });
  const [contactState, setContactState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [contactMessage, setContactMessage] = useState('');

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    setContactState('sending');
    setContactMessage('');
    try {
      const res = await apiRequest<{ message: string }>('/public/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactState('sent');
      setContactMessage(res.message);
      setContactForm({ name: '', email: '', businessName: '', phone: '', message: '' });
    } catch (err) {
      setContactState('error');
      setContactMessage(err instanceof Error ? err.message : 'Unable to send message.');
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: strictly 3 zones — Wordmark | 4 single-line links | 1 primary action */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            ApexScale AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#contact" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-slate-700 hover:text-slate-950"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 flex flex-col gap-3 text-sm font-medium text-slate-700">
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Pricing</a>
            <a href="#contact" onClick={() => setMobileMenuOpen(false)}>Contact</a>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-slate-950 text-white">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-teal-400 mb-4 tracking-wide">
              AI Business Operating Assistant · Salons &amp; Local Studios
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight leading-[1.08] text-white [text-wrap:balance]">
              Never miss a customer. Automate bookings in Tamil and English.
            </h1>
            <p className="mt-6 text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl">
              Meet Ava, your multilingual AI receptionist. She answers service and policy questions from your verified studio documents, checks live slot availability, prevents double bookings, captures leads, and escalates complex requests to your team.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={demoLoading}
                onClick={onLaunchDemo}
                className="px-6 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {demoLoading ? 'Opening Demo...' : 'Explore Glow Studio Demo'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-4 py-3 text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 decoration-slate-600 hover:decoration-white transition-colors whitespace-nowrap cursor-pointer"
              >
                Register Your Business
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl bg-slate-900 border border-slate-800 p-7 sm:p-8 flex flex-col justify-between min-h-[300px] lg:min-h-[420px]">
            <div>
              <p className="text-xs font-medium text-teal-400">
                Sample Conversation · Glow Studio, Chennai
              </p>
              <div className="mt-6 space-y-4 text-sm">
                <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl px-4 py-3 max-w-[88%]">
                  <p className="text-xs text-slate-400 mb-1">Customer · Tanglish</p>
                  <p className="text-slate-100">
                    &ldquo;Hi, naalaiku evening 5 mani haircut appointment book pannanum.&rdquo;
                  </p>
                </div>
                <div className="bg-teal-950/60 border border-teal-800/60 rounded-xl px-4 py-3 ml-auto max-w-[90%]">
                  <p className="text-xs text-teal-300 mb-1">Ava · Verified Availability</p>
                  <p className="text-slate-100 leading-relaxed">
                    Precision Haircut &amp; Blowdry is ₹750 (45 min). Tomorrow at 5:00 PM is open with Karthik Rajan. Please confirm your name and phone number to lock the slot.
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-8 pt-5 border-t border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-400">
              <span>Booking saved only after confirmation</span>
              <span className="font-mono-tabular text-teal-300">Ref GS-1042</span>
            </div>
          </div>
        </div>

        {/* Clean full-width summary strip below hero split */}
        <div className="border-t border-slate-800 bg-slate-900/60">
          <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-white">4 Languages</p>
              <p className="text-xs text-slate-400 mt-1">Tamil · English · Tanglish · Hindi</p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-white">Zero Conflicts</p>
              <p className="text-xs text-slate-400 mt-1">Transactional slot verification</p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-white">Source Grounded</p>
              <p className="text-xs text-slate-400 mt-1">RAG answers from your policies</p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-white">Human Handover</p>
              <p className="text-xs text-slate-400 mt-1">Staff takeover inside Inbox</p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Section */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-14">
          <p className="text-sm font-medium text-teal-700">Platform Capabilities</p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
            One connected operating system for front-desk conversations and studio growth.
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Primary wide capability */}
          <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-8 flex flex-col md:flex-row gap-8 items-center">
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-500 font-mono-tabular">01</p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-slate-950">
                Ava Multilingual AI Receptionist
              </h3>
              <p className="mt-3 text-slate-600 leading-relaxed">
                Handle enquiries like &ldquo;Hi, naalaiku evening 5 mani haircut appointment book pannanum&rdquo; naturally. Ava identifies the date in your studio timezone, checks staff duration, asks for missing contact details, confirms explicitly, and records the booking reference.
              </p>
              <div className="mt-5 text-sm text-slate-500">
                Text &amp; Browser Voice · Tool Calling · Human Escalation
              </div>
            </div>
            <div className="w-full md:w-44 shrink-0 rounded-xl bg-slate-950 text-white p-5 flex flex-col justify-between gap-4">
              <div className="w-10 h-10 rounded-lg bg-teal-600 text-white font-display font-bold flex items-center justify-center text-sm">
                AV
              </div>
              <div>
                <p className="font-display text-base font-semibold">Ava</p>
                <p className="text-xs text-slate-400 mt-0.5">Tamil · English</p>
                <p className="text-xs text-slate-400">Tanglish · Hindi</p>
              </div>
            </div>
          </div>

          {/* Narrow capability */}
          <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 font-mono-tabular">02</p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950">
                Smart Lead Pipeline
              </h3>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Automatically capture enquiries from Ava and website forms. Score intent transparently with explainable heuristics, schedule follow-ups, and track conversions from New to Converted.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500">Explainable Priority · Follow-up Queue</p>
          </div>

          {/* Second row */}
          <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 font-mono-tabular">03</p>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950">
                Conflict-Free Appointments
              </h3>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Manage day, week, and list views with staff assignments, break windows, and holiday rules. Database overlap checks prevent double bookings automatically.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500">Calendar &amp; List · Internal Conflict Locks</p>
          </div>

          <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-8 flex flex-col md:flex-row gap-8 items-center">
            <div className="w-full md:w-56 shrink-0 rounded-xl bg-white border border-slate-200 p-5 space-y-2.5 text-xs">
              <p className="font-semibold text-slate-950">Indexed Sources</p>
              <div className="py-1.5 border-b border-slate-100 text-slate-600">Studio Policies · 2 chunks</div>
              <div className="py-1.5 border-b border-slate-100 text-slate-600">Glow Studio FAQ · 3 chunks</div>
              <div className="py-1.5 text-slate-600">Bridal Packages · 2 chunks</div>
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-500 font-mono-tabular">04</p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-slate-950">
                RAG Knowledge Base &amp; Content Studio
              </h3>
              <p className="mt-3 text-slate-600 leading-relaxed">
                Upload PDF, TXT, DOCX, or CSV policies and FAQs so Ava never invents prices or rules. Generate Tamil, English, or Tanglish Instagram captions, Reel scripts, and festive offers inside the AI Content Studio.
              </p>
              <div className="mt-5 text-sm text-slate-500">
                Document Citations · Saved Drafts · ROI Estimator
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-teal-700">How It Works</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              From studio setup to verified bookings in four steps.
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: '01',
                title: 'Configure Studio Profile',
                desc: 'Add services, prices, staff specialties, working hours, holidays, and break windows through guided onboarding.',
              },
              {
                num: '02',
                title: 'Ground Ava With Docs',
                desc: 'Upload FAQs, cancellation policies, and bridal packages so answers cite your exact studio information.',
              },
              {
                num: '03',
                title: 'Automate Enquiries',
                desc: 'Customers chat or speak in Tamil, English, Tanglish, or Hindi. Ava checks open slots and confirms bookings.',
              },
              {
                num: '04',
                title: 'Monitor & Take Over',
                desc: 'Track enquiries, leads, bookings, and estimated time savings from one live dashboard — step in anytime.',
              },
            ].map((step) => (
              <div key={step.num} className="pt-5 border-t border-slate-300">
                <p className="font-mono-tabular text-sm font-semibold text-teal-700">{step.num}</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-medium text-teal-700">Pricing</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
            Simple plans built for local businesses.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              name: 'For Single Studios',
              price: '₹1,499',
              cadence: '/month',
              summary: 'Essential AI receptionist and appointment booking for independent salons.',
              items: ['1 business location', '500 AI conversations/mo', 'Services, hours & FAQ RAG', 'Lead capture & calendar view'],
              featured: false,
            },
            {
              name: 'For Growing Salons',
              price: '₹2,499',
              cadence: '/month',
              summary: 'Full multilingual automation, voice AI adapter, content studio, and analytics.',
              items: ['Up to 5 staff accounts', '2,500 AI conversations/mo', 'Tamil, English, Tanglish & Hindi', 'Content Studio & ROI scenarios', 'Human handover inbox & workflows'],
              featured: true,
            },
            {
              name: 'For Multi-Branch Brands',
              price: '₹5,999',
              cadence: '/month',
              summary: 'Centralized operations across salons, clinics, or studios with custom integrations.',
              items: ['Up to 5 business workspaces', '10,000 AI conversations/mo', 'WhatsApp & Google Calendar setup', 'Priority onboarding support'],
              featured: false,
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-xl p-8 flex flex-col justify-between ${
                plan.featured
                  ? 'bg-slate-950 text-white border border-slate-800'
                  : 'bg-white text-slate-900 border border-slate-200'
              }`}
            >
              <div>
                <h3 className={`font-display text-lg font-semibold ${plan.featured ? 'text-white' : 'text-slate-950'}`}>
                  {plan.name}
                </h3>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-mono-tabular text-3xl font-bold">{plan.price}</span>
                  <span className={`text-sm ${plan.featured ? 'text-slate-400' : 'text-slate-500'}`}>
                    {plan.cadence}
                  </span>
                </div>
                <p className={`mt-3 text-sm leading-relaxed ${plan.featured ? 'text-slate-300' : 'text-slate-600'}`}>
                  {plan.summary}
                </p>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {plan.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${plan.featured ? 'text-teal-400' : 'text-teal-700'}`} />
                      <span className={plan.featured ? 'text-slate-200' : 'text-slate-700'}>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className={`mt-8 w-full py-2.5 px-4 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  plan.featured
                    ? 'bg-teal-600 hover:bg-teal-500 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                Get Started
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-20 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-teal-700">Contact</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              Talk with us about deploying Ava for your business.
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Optimized first for salons and beauty studios, and built for tuition centres, repair shops, clinics (appointment coordination), fitness studios, and retail teams.
            </p>
            <div className="mt-8 space-y-3 text-sm text-slate-700">
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-teal-700" />
                hello@apexscale.ai
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-teal-700" />
                +91 44 4852 9910
              </p>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 space-y-4"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Your Name</span>
                <input
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="Priya Narayanan"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Work Email</span>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="owner@studio.in"
                />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Business Name</span>
                <input
                  required
                  value={contactForm.businessName}
                  onChange={(e) => setContactForm((f) => ({ ...f, businessName: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="Glow Studio"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Phone (optional)</span>
                <input
                  value={contactForm.phone}
                  onChange={(e) => setContactForm((f) => ({ ...f, phone: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="+91 98401 55210"
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">How can we help?</span>
              <textarea
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder="Tell us about your services, daily enquiries, and language needs..."
              />
            </label>
            {contactMessage && (
              <p className={`text-sm ${contactState === 'error' ? 'text-red-700' : 'text-teal-700'}`}>
                {contactMessage}
              </p>
            )}
            <button
              type="submit"
              disabled={contactState === 'sending'}
              className="px-6 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {contactState === 'sending' ? 'Sending...' : 'Send Enquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-slate-950 text-slate-400">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <p className="font-display font-semibold text-white">ApexScale AI</p>
          <p>Never Miss a Customer. Automate Your Business. Grow Smarter.</p>
          <p className="text-xs text-slate-500">© 2026 ApexScale AI</p>
        </div>
      </footer>
    </div>
  );
}
