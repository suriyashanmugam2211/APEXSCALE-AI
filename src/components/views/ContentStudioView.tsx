import { Check, Copy, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatDateTimeIST } from '../../lib/api';
import type { ContentDraft } from '../../types';

export function ContentStudioView() {
  const [drafts, setDrafts] = useState<ContentDraft[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [brief, setBrief] = useState({
    contentType: 'Instagram Caption',
    service: 'Bridal Consultation & Trial',
    targetAudience: 'Brides-to-be in Chennai',
    objective: 'Drive weekend appointment bookings',
    language: 'Tanglish',
    platform: 'Instagram',
    tone: 'Warm & Festive',
    specialOffer: 'Complimentary hair spa consultation with bridal trial',
  });

  const [editor, setEditor] = useState<{
    title: string;
    body: string;
    hashtags: string;
    callToAction: string;
  } | null>(null);

  async function loadDrafts() {
    const res = await apiRequest<{ drafts: ContentDraft[] }>('/content');
    setDrafts(res.drafts);
  }

  useEffect(() => {
    void loadDrafts();
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setError('');
    try {
      const res = await apiRequest<{
        generated: { title: string; body: string; hashtags: string[]; callToAction: string };
      }>('/content/generate', {
        method: 'POST',
        body: JSON.stringify(brief),
      });
      setEditor({
        title: res.generated.title,
        body: res.generated.body,
        hashtags: res.generated.hashtags.join(' '),
        callToAction: res.generated.callToAction,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveDraft() {
    if (!editor) return;
    setError('');
    setSavedMsg('');
    try {
      await apiRequest('/content/drafts', {
        method: 'POST',
        body: JSON.stringify({
          title: editor.title,
          contentType: brief.contentType,
          platform: brief.platform,
          language: brief.language,
          tone: brief.tone,
          body: editor.body,
          hashtags: editor.hashtags
            .split(/\s+/)
            .filter((h) => h.startsWith('#')),
          callToAction: editor.callToAction,
          status: 'ready',
        }),
      });
      setSavedMsg('Draft saved to library.');
      await loadDrafts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft.');
    }
  }

  async function handleDelete(id: string) {
    setError('');
    try {
      await apiRequest(`/content/drafts/${id}`, { method: 'DELETE' });
      setDrafts((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete draft.');
    }
  }

  function copyText(text: string, id: string) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500">Drafts are saved internally · Never auto-published without authorized integration</p>
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
          AI Content Studio
        </h1>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
      {savedMsg && <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-4 py-3">{savedMsg}</p>}

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-950">Campaign Brief</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="font-medium text-slate-700">Format</span>
              <select
                value={brief.contentType}
                onChange={(e) => setBrief({ ...brief, contentType: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option>Instagram Caption</option>
                <option>Reel Script</option>
                <option>Promotional Offer</option>
                <option>Festival Campaign</option>
                <option>Weekly Content Calendar</option>
                <option>Service Description</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-700">Language</span>
              <select
                value={brief.language}
                onChange={(e) => setBrief({ ...brief, language: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option>Tanglish</option>
                <option>Tamil</option>
                <option>English</option>
                <option>Hindi</option>
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Service / Product</span>
            <input
              required
              value={brief.service}
              onChange={(e) => setBrief({ ...brief, service: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Target Audience</span>
            <input
              required
              value={brief.targetAudience}
              onChange={(e) => setBrief({ ...brief, targetAudience: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Objective</span>
            <input
              required
              value={brief.objective}
              onChange={(e) => setBrief({ ...brief, objective: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="font-medium text-slate-700">Platform</span>
              <input
                value={brief.platform}
                onChange={(e) => setBrief({ ...brief, platform: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-700">Tone</span>
              <input
                value={brief.tone}
                onChange={(e) => setBrief({ ...brief, tone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Special Offer (optional)</span>
            <input
              value={brief.specialOffer}
              onChange={(e) => setBrief({ ...brief, specialOffer: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {generating ? 'Generating Draft...' : 'Generate Content'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {editor && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-950">Draft Editor</h2>
                <button
                  type="button"
                  onClick={() => copyText(`${editor.body}\n\n${editor.callToAction}\n${editor.hashtags}`, 'editor')}
                  className="text-xs font-medium text-slate-700 hover:text-teal-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'editor' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'editor' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <input
                value={editor.title}
                onChange={(e) => setEditor({ ...editor, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
              />
              <textarea
                rows={7}
                value={editor.body}
                onChange={(e) => setEditor({ ...editor, body: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed"
              />
              <input
                value={editor.callToAction}
                onChange={(e) => setEditor({ ...editor, callToAction: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Call to action"
              />
              <input
                value={editor.hashtags}
                onChange={(e) => setEditor({ ...editor, hashtags: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-tabular"
                placeholder="#Hashtags"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                >
                  Save Draft
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-950">
                Saved Drafts ({drafts.length})
              </h2>
            </div>
            {drafts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No saved drafts yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {drafts.map((d) => (
                  <div key={d.id} className="p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-950">{d.title}</p>
                        <p className="text-xs text-slate-500">
                          {d.contentType} · {d.platform} · {d.language} · {formatDateTimeIST(d.updatedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(`${d.body}\n\n${d.callToAction}\n${d.hashtags.join(' ')}`, d.id)
                          }
                          className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                          title="Copy draft"
                        >
                          {copiedId === d.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete draft"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{d.body}</p>
                    {d.hashtags.length > 0 && (
                      <p className="text-xs text-teal-700 font-mono-tabular">{d.hashtags.join(' ')}</p>
                    )}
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
