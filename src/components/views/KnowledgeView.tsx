import { FileText, Search, Trash2, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { apiRequest, formatDateTimeIST } from '../../lib/api';
import type { KnowledgeDocument, SourceCitation } from '../../types';

export function KnowledgeView() {
  const [docs, setDocs] = useState<KnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState<'faq' | 'policy' | 'service_info'>('faq');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SourceCitation[] | null>(null);

  async function loadDocs() {
    setLoading(true);
    try {
      const res = await apiRequest<{ documents: KnowledgeDocument[] }>('/knowledge');
      setDocs(res.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load knowledge base.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocs();
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/knowledge', {
        method: 'POST',
        body: JSON.stringify({ title, docType, content }),
      });
      setTitle('');
      setContent('');
      setSuccess('Document indexed and ready for Ava retrieval.');
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save document.');
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', file.name);
      await apiRequest('/knowledge/upload', { method: 'POST', body: fd });
      setSuccess(`Uploaded and indexed "${file.name}".`);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  }

  async function handleDelete(id: string) {
    setError('');
    try {
      await apiRequest(`/knowledge/${id}`, { method: 'DELETE' });
      setDocs((prev) => prev.filter((d) => d.id !== id));
      setSuccess('Document deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setError('');
    try {
      const res = await apiRequest<{ results: SourceCitation[] }>('/knowledge/search', {
        method: 'POST',
        body: JSON.stringify({ query: searchQuery }),
      });
      setSearchHits(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Scoped per business · Chunked for grounded RAG retrieval</p>
          <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight mt-1">
            Business Knowledge Base
          </h1>
        </div>
        <label className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
          <Upload className="w-4 h-4" />
          Upload PDF / TXT / DOCX / CSV
          <input
            type="file"
            accept=".pdf,.txt,.docx,.csv,.md"
            className="hidden"
            onChange={handleFileUpload}
          />
        </label>
      </div>

      {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
      {success && <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-4 py-3">{success}</p>}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Manual entry & search test */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-950">Add FAQ or Policy</h2>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Title</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Bridal Advance Deposit Policy"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Type</span>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as 'faq' | 'policy' | 'service_info')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="faq">FAQ</option>
                <option value="policy">Policy</option>
                <option value="service_info">Service Guide</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Content</span>
              <textarea
                required
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste verified details Ava should cite..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Indexing...' : 'Save & Index'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-950">Test Retrieval Search</h2>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask a test question..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-slate-900 text-white rounded-lg text-sm cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
            {searchHits && (
              <div className="space-y-2.5 pt-2">
                {searchHits.length === 0 ? (
                  <p className="text-xs text-slate-500">No matching chunks found (Ava will escalate instead of guessing).</p>
                ) : (
                  searchHits.map((h, i) => (
                    <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{h.title}</span>
                        <span className="font-mono-tabular text-teal-700">{h.score}</span>
                      </div>
                      <p className="text-slate-600 mt-1">{h.snippet}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Indexed Documents */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Indexed Documents ({docs.length})
            </h2>
          </div>
          {loading ? (
            <div className="p-8 text-sm text-slate-500">Loading documents...</div>
          ) : docs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No knowledge documents yet. Add an FAQ or upload a policy file to ground Ava.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {docs.map((d) => (
                <div key={d.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-950 truncate">{d.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {d.docType.toUpperCase()} · {d.chunkCount} chunk{d.chunkCount === 1 ? '' : 's'} · {d.status} · {formatDateTimeIST(d.updatedAt)}
                      </p>
                      <p className="text-xs text-slate-600 mt-2 line-clamp-2">{d.rawContent}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete document"
                    onClick={() => handleDelete(d.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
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
  );
}
