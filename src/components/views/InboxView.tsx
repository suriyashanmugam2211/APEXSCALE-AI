import { Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatDateTimeIST } from '../../lib/api';
import type { ChatMessage, Conversation, ConversationStatus } from '../../types';

const STATUS_LABELS: Record<ConversationStatus, string> = {
  ai_active: 'AI Active',
  human_required: 'Needs Human',
  human_active: 'Staff Handling',
  resolved: 'Resolved',
};

export function InboxView() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function loadList() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ conversations: Conversation[] }>(
        `/inbox/conversations?status=${encodeURIComponent(filter)}`,
      );
      setConversations(res.conversations);
      if (res.conversations.length === 0) {
        setSelectedId(null);
        setSelectedConv(null);
        setMessages([]);
      } else if (!res.conversations.some((c) => c.id === selectedId)) {
        setSelectedId(res.conversations[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inbox.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest<{ conversation: Conversation; messages: ChatMessage[] }>(
      `/inbox/conversations/${selectedId}`,
    )
      .then((res) => {
        setSelectedConv(res.conversation);
        setMessages(res.messages);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load conversation.');
      });
  }, [selectedId]);

  async function handleReply(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !reply.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await apiRequest<{ message: ChatMessage; conversation: Conversation }>(
        `/inbox/conversations/${selectedId}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ content: reply }),
        },
      );
      setMessages((prev) => [...prev, res.message]);
      setSelectedConv(res.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, status: res.conversation.status, lastMessage: res.message.content } : c)),
      );
      setReply('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(status: ConversationStatus) {
    if (!selectedId) return;
    setError('');
    try {
      const res = await apiRequest<{ conversation: Conversation }>(
        `/inbox/conversations/${selectedId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
      );
      setSelectedConv(res.conversation);
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, status: res.conversation.status } : c)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update conversation status.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Full transcripts preserved across AI &amp; human takeover</p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            Customer Inbox
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'human_required', 'ai_active', 'human_active', 'resolved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                filter === s ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-950'
              }`}
            >
              {s === 'all' ? 'All' : STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5 min-h-[540px]">
        {/* Thread list */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading conversations...</div>
          ) : conversations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No conversations in this view.</div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-y-auto clean-scroll flex-1">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedId === c.id ? 'bg-teal-50/50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-950 truncate">{c.customerName}</span>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        c.status === 'human_required' ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      {STATUS_LABELS[c.status]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{c.lastMessage || c.summary}</p>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {c.detectedLanguage.toUpperCase()} · {c.channel.replace('_', ' ')} · {formatDateTimeIST(c.lastMessageAt)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Thread transcript & staff reply */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          {!selectedConv ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-8">
              Select a conversation to view history or respond as staff.
            </div>
          ) : (
            <>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-950">
                    {selectedConv.customerName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedConv.customerPhone || 'Guest'} · {STATUS_LABELS[selectedConv.status]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedConv.status !== 'human_active' && (
                    <button
                      type="button"
                      onClick={() => changeStatus('human_active')}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Take Over
                    </button>
                  )}
                  {selectedConv.status !== 'ai_active' && (
                    <button
                      type="button"
                      onClick={() => changeStatus('ai_active')}
                      className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer"
                    >
                      Resume AI
                    </button>
                  )}
                  {selectedConv.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => changeStatus('resolved')}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto clean-scroll p-5 space-y-4 max-h-[420px]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.senderRole === 'customer' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                        m.senderRole === 'customer'
                          ? 'bg-slate-100 text-slate-900'
                          : m.senderRole === 'staff'
                          ? 'bg-slate-900 text-white'
                          : 'bg-teal-50 border border-teal-200 text-slate-900'
                      }`}
                    >
                      <p className="text-[11px] opacity-70 mb-1">
                        {m.senderRole === 'customer'
                          ? 'Customer'
                          : m.senderRole === 'staff'
                          ? 'Human Staff'
                          : `Ava AI${m.agentUsed ? ` · ${m.agentUsed}` : ''}`}
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      {m.toolCalls && m.toolCalls.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-300/60 text-[11px] text-slate-600">
                          Actions: {m.toolCalls.map((t) => t.resultSummary).join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleReply} className="p-4 border-t border-slate-200 flex gap-2">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a staff reply (automatically pauses AI auto-response)..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
