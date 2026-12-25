import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ProviderStatus } from './types.ts';

export interface ProviderSummary {
  provider: 'supabase' | 'gemini' | 'sarvam' | 'google_calendar' | 'whatsapp' | 'email';
  name: string;
  status: ProviderStatus;
  mode: 'live' | 'demo' | 'disconnected';
  description: string;
  requiredEnv: string[];
  details: string;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key);
}

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY?.trim());
}

export function isGoogleCalendarConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.EMAIL_PROVIDER_API_KEY?.trim());
}

let supabaseInstance: SupabaseClient | null = null;
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseInstance) {
    const url = process.env.SUPABASE_URL!.trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)!.trim();
    supabaseInstance = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseInstance;
}

export function getProviderStatuses(): ProviderSummary[] {
  const supaUrl = process.env.SUPABASE_URL?.trim() || 'https://mrpzuivhcjypaljcchxk.supabase.co';
  return [
    {
      provider: 'gemini',
      name: 'Google Gemini AI',
      status: isGeminiConfigured() ? 'connected' : 'disconnected',
      mode: isGeminiConfigured() ? 'live' : 'disconnected',
      description: 'Central AI orchestrator, Ava receptionist tool calling, content studio, and semantic embeddings.',
      requiredEnv: ['GEMINI_API_KEY'],
      details: isGeminiConfigured()
        ? 'Connected on server via GEMINI_API_KEY using gemini-helium.'
        : 'Add GEMINI_API_KEY in Settings > Secrets to enable live Gemini AI orchestration.',
    },
    {
      provider: 'supabase',
      name: 'Supabase PostgreSQL',
      status: 'demo_mode',
      mode: 'demo',
      description: `PostgreSQL schema with pgvector & Row Level Security (${supaUrl}).`,
      requiredEnv: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
      details: isSupabaseConfigured()
        ? `Credentials detected for ${supaUrl}. Active workspace runtime currently persists to local server storage (.data/apexscale-db.json). SQL migrations are ready in /supabase/migrations/001_initial_schema.sql.`
        : `Target URL configured (${supaUrl}). Running on persistent local server storage until SUPABASE_SERVICE_ROLE_KEY is added. SQL migrations are ready in /supabase/migrations.`,
    },
    {
      provider: 'sarvam',
      name: 'Sarvam Voice AI',
      status: isSarvamConfigured() ? 'connected' : 'disconnected',
      mode: isSarvamConfigured() ? 'live' : 'disconnected',
      description: 'Tamil, English, Tanglish & Hindi STT (saaras:v4) and TTS (bulbul:v4-flash).',
      requiredEnv: ['SARVAM_API_KEY'],
      details: isSarvamConfigured()
        ? 'Connected to Sarvam AI API (saaras:v4 & bulbul:v4-flash).'
        : 'Not connected. Configure SARVAM_API_KEY for Sarvam speech models. Browser microphone speech recognition can still be used locally.',
    },
    {
      provider: 'google_calendar',
      name: 'Google Calendar',
      status: isGoogleCalendarConfigured() ? 'connected' : 'disconnected',
      mode: isGoogleCalendarConfigured() ? 'live' : 'disconnected',
      description: 'Two-way appointment synchronization with staff calendars.',
      requiredEnv: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      details: isGoogleCalendarConfigured()
        ? 'OAuth credentials detected. Ready for calendar sync.'
        : 'Disconnected. All appointments are safely stored and conflict-checked in the internal database.',
    },
    {
      provider: 'whatsapp',
      name: 'WhatsApp Business Cloud',
      status: isWhatsAppConfigured() ? 'connected' : 'disconnected',
      mode: isWhatsAppConfigured() ? 'live' : 'disconnected',
      description: 'Receive customer messages and send template booking confirmations.',
      requiredEnv: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_VERIFY_TOKEN'],
      details: isWhatsAppConfigured()
        ? 'WhatsApp Cloud API credentials configured.'
        : 'Disconnected. Outbound WhatsApp messages are not sent; bookings confirm inside the dashboard.',
    },
    {
      provider: 'email',
      name: 'Email Notifications',
      status: isEmailConfigured() ? 'connected' : 'disconnected',
      mode: isEmailConfigured() ? 'live' : 'disconnected',
      description: 'Automated booking receipts, owner alerts, and follow-up reminders.',
      requiredEnv: ['EMAIL_PROVIDER_API_KEY', 'EMAIL_FROM_ADDRESS'],
      details: isEmailConfigured()
        ? 'Email delivery provider configured.'
        : 'Disconnected. Notifications appear in the in-app dashboard notification feed.',
    },
  ];
}

// Sarvam STT adapter (explicit model saaras:v4)
export async function transcribeWithSarvam(
  audioBuffer: Buffer,
  mimeType: string,
  languageCode = 'unknown',
  mode: 'transcribe' | 'codemix' | 'translate' = 'transcribe',
): Promise<{ transcript: string; languageCode: string }> {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('SARVAM_API_KEY is not configured. Please add it in Settings > Secrets to enable Sarvam saaras:v4 transcription.');
  }

  const form = new FormData();
  const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('wav') ? 'wav' : 'webm';
  const blob = new Blob([new Uint8Array(audioBuffer)], { type: mimeType || 'audio/webm' });
  form.append('file', blob, `audio.${ext}`);
  form.append('model', 'saaras:v4');
  form.append('mode', mode);
  if (languageCode && languageCode !== 'unknown') {
    form.append('language_code', languageCode);
  }

  const res = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': apiKey },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam STT failed (${res.status}): ${errText.slice(0, 200) || res.statusText}`);
  }

  const data = (await res.json()) as { transcript?: string; language_code?: string };
  return {
    transcript: (data.transcript || '').trim(),
    languageCode: data.language_code || languageCode,
  };
}

// Sarvam TTS adapter (explicit model bulbul:v4-flash)
export async function synthesizeWithSarvam(
  text: string,
  languageCode = 'en-IN',
  speaker = 'simran_en_customer',
): Promise<{ audioBase64: string; mimeType: string }> {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('SARVAM_API_KEY is not configured. Please add it in Settings > Secrets to enable Sarvam bulbul:v4-flash speech output.');
  }

  // bulbul:v4-flash uses persona IDs (e.g. simran_en_customer); omit legacy bare speaker names like "meera"
  const safeSpeaker = speaker && speaker.includes('_') ? speaker : 'simran_en_customer';

  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': apiKey,
    },
    body: JSON.stringify({
      text: text.slice(0, 2400),
      language_code: languageCode,
      speaker: safeSpeaker,
      model: 'bulbul:v4-flash',
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam TTS failed (${res.status}): ${errText.slice(0, 200) || res.statusText}`);
  }

  const data = (await res.json()) as { audios?: string[] };
  const audioBase64 = data.audios?.[0];
  if (!audioBase64) {
    throw new Error('Sarvam TTS returned no audio payload.');
  }
  return { audioBase64, mimeType: 'audio/wav' };
}

export function mapLanguageToSarvamCode(lang: string): string {
  switch (lang) {
    case 'ta':
      return 'ta-IN';
    case 'hi':
      return 'hi-IN';
    case 'tanglish':
      return 'ta-IN';
    default:
      return 'en-IN';
  }
}
