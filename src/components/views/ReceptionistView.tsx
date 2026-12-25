import { Mic, MicOff, RotateCcw, Send, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiRequest } from '../../lib/api';
import type {
  AppPage,
  Business,
  ChatMessage,
  SourceCitation,
  SupportedLanguage,
  ToolExecutionLog,
} from '../../types';

interface ReceptionistViewProps {
  business: Business;
  sarvamConfigured: boolean;
  onNavigate: (page: AppPage) => void;
}

const SAMPLE_PROMPTS: Array<{ lang: SupportedLanguage; label: string; text: string }> = [
  {
    lang: 'tanglish',
    label: 'Tanglish booking',
    text: 'Hi, naalaiku evening 5 mani haircut appointment book pannanum.',
  },
  {
    lang: 'ta',
    label: 'Tamil pricing',
    text: 'வணக்கம், Keratin treatment விலை என்ன? எவ்வளவு நேரம் ஆகும்?',
  },
  {
    lang: 'en',
    label: 'Policy check',
    text: 'What is your cancellation policy and do you have parking?',
  },
  {
    lang: 'en',
    label: 'Human handover',
    text: 'I need a custom bridal discount for 8 guests. Can I talk to your manager?',
  },
];

export function ReceptionistView({ business, sarvamConfigured, onNavigate }: ReceptionistViewProps) {
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      conversationId: 'local',
      senderRole: 'ai',
      content: business.aiGreeting,
      agentUsed: 'Receptionist Agent',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [langHint, setLangHint] = useState<SupportedLanguage | 'auto'>('auto');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [lastTools, setLastTools] = useState<ToolExecutionLog[]>([]);
  const [lastSources, setLastSources] = useState<SourceCitation[]>([]);
  const [escalated, setEscalated] = useState(false);
  const [bookingRef, setBookingRef] = useState<string | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  function resetChat() {
    setConversationId(undefined);
    setMessages([
      {
        id: 'welcome-' + Date.now(),
        conversationId: 'local',
        senderRole: 'ai',
        content: business.aiGreeting,
        agentUsed: 'Receptionist Agent',
        createdAt: new Date().toISOString(),
      },
    ]);
    setLastTools([]);
    setLastSources([]);
    setEscalated(false);
    setBookingRef(null);
    setError('');
  }

  async function sendMessage(text: string, channel: 'web_chat' | 'voice' = 'web_chat') {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError('');
    setInput('');
    setSending(true);

    const tempCustomer: ChatMessage = {
      id: 'tmp-' + Date.now(),
      conversationId: conversationId || 'local',
      senderRole: 'customer',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempCustomer]);

    try {
      const res = await apiRequest<{
        conversation: { id: string; status: string };
        customerMessage: ChatMessage;
        replyMessage: ChatMessage | null;
        pausedForHuman?: boolean;
        note?: string;
        toolCalls?: ToolExecutionLog[];
        sources?: SourceCitation[];
        escalated?: boolean;
        bookingCreated?: { bookingRef: string; serviceName: string };
      }>('/receptionist/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          channel,
          preferredLanguage: langHint === 'auto' ? undefined : langHint,
        }),
      });

      setConversationId(res.conversation.id);
      if (res.pausedForHuman) {
        setEscalated(true);
        setMessages((prev) => [
          ...prev,
          {
            id: 'pause-' + Date.now(),
            conversationId: res.conversation.id,
            senderRole: 'system',
            content: res.note || 'Paused for human staff assistance.',
            createdAt: new Date().toISOString(),
          },
        ]);
      } else if (res.replyMessage) {
        setMessages((prev) => [...prev, res.replyMessage!]);
        setLastTools(res.toolCalls || []);
        setLastSources(res.sources || []);
        if (res.escalated) setEscalated(true);
        if (res.bookingCreated) setBookingRef(res.bookingCreated.bookingRef);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Ava right now.');
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  async function toggleRecording() {
    setVoiceNote('');
    setError('');
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 300) {
          setError('Recording was empty. Please speak clearly and try again.');
          return;
        }
        try {
          setVoiceNote(
            sarvamConfigured
              ? 'Transcribing via Sarvam saaras:v4...'
              : 'Transcribing voice message...',
          );
          const fd = new FormData();
          fd.append('audio', blob, 'speech.webm');
          if (langHint === 'ta' || langHint === 'tanglish') fd.append('languageCode', 'ta-IN');
          else if (langHint === 'hi') fd.append('languageCode', 'hi-IN');
          const res = await apiRequest<{ transcript: string; provider?: string }>('/voice/transcribe', {
            method: 'POST',
            body: fd,
          });
          setVoiceNote(
            `Recognized (${res.provider === 'sarvam' ? 'Sarvam' : 'Gemini Audio'}): "${res.transcript}"`,
          );
          await sendMessage(res.transcript, 'voice');
        } catch (err) {
          setVoiceNote('');
          setError(err instanceof Error ? err.message : 'Speech transcription failed.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceNote('Recording... tap Stop when finished speaking.');
    } catch {
      setError('Microphone permission denied. Please allow microphone access to use voice.');
    }
  }

  async function playAudio(msg: ChatMessage) {
    setError('');
    if (speakingId === msg.id) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    try {
      setSpeakingId(msg.id);
      const res = await apiRequest<{ audioBase64: string; mimeType: string; provider?: string }>(
        '/voice/synthesize',
        {
          method: 'POST',
          body: JSON.stringify({
            text: msg.content,
            language: msg.language || 'en',
            speaker: business.aiVoice || 'simran_en_customer',
          }),
        },
      );
      const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      await audio.play();
    } catch (err) {
      setSpeakingId(null);
      setError(err instanceof Error ? err.message : 'Unable to play synthesized audio.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {business.name} · Tamil, English, Tanglish &amp; Hindi · AI Assistant
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            {business.aiReceptionistName} AI Receptionist
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            aria-label="Language hint"
            value={langHint}
            onChange={(e) => setLangHint(e.target.value as SupportedLanguage | 'auto')}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-700"
          >
            <option value="auto">Auto-detect language</option>
            <option value="en">English</option>
            <option value="tanglish">Tanglish</option>
            <option value="ta">Tamil (தமிழ்)</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
          <button
            type="button"
            onClick={resetChat}
            className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Chat
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Chat window */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[560px] max-h-[680px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-display font-semibold text-xs flex items-center justify-center shrink-0">
                {(business.aiReceptionistName || 'AV').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-950">{business.aiReceptionistName}</p>
                <p className="text-xs text-slate-500">
                  AI Receptionist ·{' '}
                  {sarvamConfigured
                    ? 'Voice live (Sarvam saaras:v4 & bulbul:v4-flash)'
                    : 'Voice live (Gemini Audio) · Add SARVAM_API_KEY for Sarvam'}
                </p>
              </div>
            </div>
            {escalated && (
              <button
                type="button"
                onClick={() => onNavigate('inbox')}
                className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1 cursor-pointer"
              >
                Escalated — Open Inbox
              </button>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto clean-scroll p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.senderRole === 'customer'
                    ? 'justify-end'
                    : m.senderRole === 'system'
                    ? 'justify-center'
                    : 'justify-start'
                }`}
              >
                {m.senderRole === 'system' ? (
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 max-w-md text-center">
                    {m.content}
                  </p>
                ) : (
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                      m.senderRole === 'customer'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-900'
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                    {m.senderRole === 'ai' && (
                      <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between gap-4 text-[11px] text-slate-500">
                        <span>{m.agentUsed || 'Receptionist Agent'}</span>
                        <button
                          type="button"
                          onClick={() => playAudio(m)}
                          className="inline-flex items-center gap-1 hover:text-teal-700 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {speakingId === m.id ? 'Playing...' : 'Listen'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-slate-100 text-slate-500 rounded-xl px-4 py-3 text-xs">
                  Checking services, knowledge base &amp; availability...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Sample prompt bar */}
          <div className="px-4 py-2 border-t border-slate-100 flex flex-wrap gap-1.5 bg-slate-50/70">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(p.text)}
                className="text-xs px-2.5 py-1 bg-white hover:bg-teal-50 hover:text-teal-800 border border-slate-200 rounded-md text-slate-600 transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          {voiceNote && (
            <p className="px-4 py-2 text-xs text-teal-800 bg-teal-50 border-t border-teal-100">{voiceNote}</p>
          )}
          {error && (
            <p className="px-4 py-2 text-xs text-red-700 bg-red-50 border-t border-red-200">{error}</p>
          )}

          {/* Composer */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleRecording}
              title={isRecording ? 'Stop recording' : 'Speak with microphone'}
              className={`p-2.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                isRecording
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type in English, Tamil, Tanglish, or Hindi..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>

        {/* Right inspection panel */}
        <div className="lg:col-span-4 space-y-5">
          {bookingRef && (
            <div className="bg-teal-50 border border-teal-200 rounded-xl p-5">
              <p className="text-xs font-medium text-teal-800">Appointment Saved</p>
              <p className="font-mono-tabular text-xl font-bold text-teal-950 mt-1">{bookingRef}</p>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="mt-2 text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
              >
                View in Appointments →
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-950 mb-3">
              Recent Agent Tool Actions
            </h2>
            {lastTools.length === 0 ? (
              <p className="text-xs text-slate-500">
                When Ava checks services, searches policies, verifies slots, or books appointments, each validated action appears here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {lastTools.map((t, i) => (
                  <div key={i} className="text-xs border border-slate-200 rounded-lg p-3 bg-slate-50">
                    <p className="font-mono-tabular font-semibold text-slate-900">{t.name}</p>
                    <p className={`mt-1 ${t.success ? 'text-teal-700' : 'text-red-700'}`}>
                      {t.resultSummary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-950 mb-3">
              Retrieved Knowledge Sources
            </h2>
            {lastSources.length === 0 ? (
              <p className="text-xs text-slate-500">
                Policy and FAQ citations appear here when Ava grounds answers in your Knowledge Base.
              </p>
            ) : (
              <div className="space-y-3">
                {lastSources.map((s, idx) => (
                  <div key={idx} className="text-xs border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0">
                    <p className="font-semibold text-slate-900">{s.title}</p>
                    <p className="text-slate-600 mt-1 line-clamp-3">{s.snippet}</p>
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
