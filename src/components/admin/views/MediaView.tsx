import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, FileAudio, Loader2, LockKeyhole, Play, RefreshCw, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { getSupabase } from '../../../lib/supabaseClient';

type RecordingStatus = 'pending' | 'approved' | 'rejected';
type OfficialRecording = {
  id: string;
  bucket_id: string;
  storage_path: string;
  status: RecordingStatus;
  mime_type: string;
  size_bytes: number;
  title: string | null;
  description: string | null;
  uploaded_by: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const OFFICIAL_BUCKET = 'bakenye-official-recordings-private-v1';

export default function MediaView() {
  const [records, setRecords] = useState<OfficialRecording[]>([]);
  const [statusFilter, setStatusFilter] = useState<RecordingStatus>('pending');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    const client = getSupabase();
    setLoading(true);
    setError(null);
    if (!client) {
      setRecords([]);
      setError('Supabase is not configured. Official recording metadata cannot be loaded.');
      setLoading(false);
      return;
    }

    try {
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError || !authData.user) throw new Error('Sign in with an administrator account to access official recordings.');

      const { data: profile, error: profileError } = await client
        .from('profiles')
        .select('role, status')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (profile?.status !== 'active' || !['admin', 'super_admin'].includes(profile?.role)) {
        throw new Error('Only active administrators can review official recordings.');
      }

      const { data, error: queryError } = await client
        .from('media_assets')
        .select('id, bucket_id, storage_path, status, mime_type, size_bytes, title, description, uploaded_by, reviewed_by, reviewed_at, created_at')
        .eq('asset_kind', 'official_recording')
        .order('created_at', { ascending: false });

      if (queryError) throw queryError;
      setRecords((data || []) as OfficialRecording[]);
    } catch (err: any) {
      setError(err?.message || 'Could not load official recording records.');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadRecords(); }, [loadRecords]);

  async function preview(record: OfficialRecording) {
    const client = getSupabase();
    if (!client) return;
    setBusyId(record.id);
    setError(null);
    setNotice(null);
    try {
      if (record.bucket_id !== OFFICIAL_BUCKET) {
        throw new Error('This record references an unexpected storage bucket. Preview was blocked.');
      }
      const { data, error: signedUrlError } = await client.storage
        .from(OFFICIAL_BUCKET)
        .createSignedUrl(record.storage_path, 60);
      if (signedUrlError) throw signedUrlError;
      if (!data?.signedUrl) throw new Error('Storage did not return a preview URL.');
      setPreviewId(record.id);
      setPreviewUrl(data.signedUrl);
    } catch (err: any) {
      setError(err?.message || 'Private preview could not be created.');
      setPreviewId(null);
      setPreviewUrl(null);
    } finally {
      setBusyId(null);
    }
  }

  async function moderate(record: OfficialRecording, nextStatus: 'approved' | 'rejected') {
    const client = getSupabase();
    if (!client) return;
    setBusyId(record.id);
    setError(null);
    setNotice(null);
    try {
      const { data, error: updateError } = await client
        .from('media_assets')
        .update({ status: nextStatus })
        .eq('id', record.id)
        .eq('asset_kind', 'official_recording')
        .select('id, status, reviewed_by, reviewed_at')
        .single();
      if (updateError) throw updateError;
      if (!data || data.status !== nextStatus || !data.reviewed_by || !data.reviewed_at) {
        throw new Error('The review update did not return the expected audit record.');
      }
      setRecords(current => current.map(item => item.id === record.id
        ? { ...item, status: data.status, reviewed_by: data.reviewed_by, reviewed_at: data.reviewed_at }
        : item));
      setNotice(nextStatus === 'approved'
        ? 'Approved. The recording remains private; no public release occurred.'
        : 'Rejected. The recording remains private and has not been deleted.');
      if (previewId === record.id) {
        setPreviewId(null);
        setPreviewUrl(null);
      }
    } catch (err: any) {
      setError(err?.message || 'The moderation update failed. No success was assumed.');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRecord(record: OfficialRecording) {
    if (!window.confirm('Permanently delete this private recording and its moderation record? This cannot be undone.')) return;
    const client = getSupabase();
    if (!client) return;
    setBusyId(record.id);
    setError(null);
    setNotice(null);
    try {
      if (record.bucket_id !== OFFICIAL_BUCKET) {
        throw new Error('Unexpected storage bucket. Deletion was blocked.');
      }
      const { error: storageError } = await client.storage.from(OFFICIAL_BUCKET).remove([record.storage_path]);
      if (storageError) throw storageError;

      const { error: rowError } = await client
        .from('media_assets')
        .delete()
        .eq('id', record.id)
        .eq('asset_kind', 'official_recording');
      if (rowError) {
        throw new Error('The storage object was deleted, but its metadata row could not be deleted. Refresh and investigate this record.');
      }

      setRecords(current => current.filter(item => item.id !== record.id));
      if (previewId === record.id) {
        setPreviewId(null);
        setPreviewUrl(null);
      }
      setNotice('Recording and metadata record deleted.');
    } catch (err: any) {
      setError(err?.message || 'Deletion failed. Verify storage and metadata before retrying.');
    } finally {
      setBusyId(null);
    }
  }

  const visibleRecords = records.filter(record => record.status === statusFilter);
  const pendingCount = records.filter(record => record.status === 'pending').length;

  function formatSize(bytes: number) {
    if (!bytes) return 'Unknown size';
    return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
  }

  return (
    <section className="space-y-6 text-left">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <FileAudio className="h-5 w-5 text-indigo-500" /> Official Recording Review
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review administrator-created recordings stored in the dedicated private archive.
          </p>
        </div>
        <button onClick={() => void loadRecords()} disabled={loading} className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
        <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="text-sm">
          <p className="font-bold">Private archive — approval is not publication</p>
          <p className="mt-1 text-xs leading-relaxed">Approved recordings remain private. Preview links expire after 60 seconds. This panel does not publish recordings or generate permanent public URLs.</p>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"><ShieldAlert className="mr-2 inline h-4 w-4" />{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</div>}

      <div className="flex flex-wrap gap-2">
        {(['pending', 'approved', 'rejected'] as RecordingStatus[]).map(status => (
          <button key={status} onClick={() => { setStatusFilter(status); setPreviewId(null); setPreviewUrl(null); }}
            className={`rounded-xl px-4 py-2 text-xs font-bold capitalize ${statusFilter === status ? 'bg-indigo-600 text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
            {status} {status === 'pending' ? `(${pendingCount})` : `(${records.filter(item => item.status === status).length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading private recording metadata…</div>
      ) : visibleRecords.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center dark:border-slate-700">
          <FileAudio className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">No {statusFilter} official recordings</p>
          <p className="mt-1 text-xs text-slate-500">Only durable records in the official recordings workflow appear here.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {visibleRecords.map(record => (
            <article key={record.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-sm font-bold text-slate-900 dark:text-white">{record.title || 'Untitled official recording'}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${record.status === 'pending' ? 'bg-amber-100 text-amber-800' : record.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{record.status}</span>
                  </div>
                  {record.description && <p className="mt-2 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{record.description}</p>}
                  <p className="mt-2 text-[11px] text-slate-500">{formatSize(Number(record.size_bytes))} · {record.mime_type} · Uploaded {new Date(record.created_at).toLocaleString()}</p>
                  {record.reviewed_at && <p className="mt-1 text-[11px] text-slate-500">Reviewed {new Date(record.reviewed_at).toLocaleString()} · reviewer {record.reviewed_by}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button onClick={() => void preview(record)} disabled={busyId === record.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700">
                    {busyId === record.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} Preview
                  </button>
                  {record.status === 'pending' && <>
                    <button onClick={() => void moderate(record, 'approved')} disabled={busyId === record.id} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> Approve</button>
                    <button onClick={() => void moderate(record, 'rejected')} disabled={busyId === record.id} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"><XCircle className="h-4 w-4" /> Reject</button>
                  </>}
                  <button onClick={() => void deleteRecord(record)} disabled={busyId === record.id} aria-label="Delete recording" className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"><Trash2 className="h-4 w-4" /> Delete</button>
                </div>
              </div>
              {previewId === record.id && previewUrl && (
                <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Temporary private preview</p>
                    <button onClick={() => { setPreviewId(null); setPreviewUrl(null); }} className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white">Close</button>
                  </div>
                  <audio controls preload="none" src={previewUrl} className="w-full" />
                  <p className="mt-2 text-[10px] text-slate-500">This signed link expires after 60 seconds. Generate another preview if it expires.</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <div className="flex items-start gap-2 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500 dark:border-slate-700">
        <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
        Moderation changes are persisted in media_assets. Reviewer identity and timestamp are written by the database trigger. Rejection does not silently delete the source recording.
      </div>
    </section>
  );
}
