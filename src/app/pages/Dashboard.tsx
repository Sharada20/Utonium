import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, FileImage, FileText, FolderClock, Sparkles, Upload, WandSparkles, X } from 'lucide-react';
import Masonry, { ResponsiveMasonry } from 'react-responsive-masonry';
import type { AppState, FilePayload, GeneratedNote, UploadKind, TimelineUrgency } from '../types';
import { generateStyledNotes } from '../services/generation';
import { storage } from '../services/storage';
import { supabase } from '../services/supabase';
import { TEMPLATES } from '../constants';
import { CalendarWidget } from '../components/CalendarWidget';

const STORAGE_KEY = 'utonium-state-v2';

const initialState: AppState = {
  subjects: [{ id: 'general', name: 'General', createdAt: new Date().toISOString() }],
  selectedSubjectId: 'general',
  styleProfiles: [],
  notes: [],
  selectedNoteId: null,
  selectedStyleProfileId: null,
};

const steps = [
  'Uploading your notes',
  'Reading structure and layout rhythm',
  'Learning style patterns for reuse',
  'Generating a fresh revision draft',
];

function readFileAsPayload(file: File): Promise<FilePayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        data: base64,
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date));
}

export default function App() {
  const [state, setState] = useState<AppState>(initialState);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    async function loadUserWorkspace() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setLoadingData(false);
        return;
      }
      
      const dbData = await storage.getUserData(session.user.id);
      if (dbData) {
        setState((current) => {
          const subjectsList = dbData.profile?.subjects?.map((s: string) => ({ id: `subj-${s.toLowerCase().replace(/[^a-z0-9]/g, '')}`, name: s, createdAt: new Date().toISOString() })) || initialState.subjects;
          
          return {
            ...current,
            subjects: subjectsList,
            selectedSubjectId: subjectsList[0]?.id || 'general',
            styleProfiles: dbData.styles.map((p: any) => ({
              id: p.id,
              name: p.name,
              subjectId: p.subject_id || 'general',
              uploadKind: p.upload_kind,
              summary: p.summary,
              hallmarks: p.hallmarks,
              promptHint: p.prompt_hint,
              createdAt: p.created_at,
              lastUsedAt: p.last_used_at,
              sourceFileName: p.source_file_name
            })),
            notes: dbData.notes.map((n: any) => ({
              id: n.id,
              title: n.title,
              sourceFileName: n.source_file_name,
              uploadKind: n.upload_kind,
              subjectId: n.subject_id || 'general',
              templateId: n.template_id || 'standard',
              timeline: n.timeline || 'none',
              createdAt: n.created_at,
              styleProfileId: n.style_profile_id,
              styleProfileName: n.style_profile_name,
              overview: n.overview,
              sections: n.sections || [],
              revisionChecklist: n.revision_checklist || [],
              rawText: n.raw_text,
              recommendedVideo: undefined
            }))
          };
        });
      }
      setLoadingData(false);
    }
    loadUserWorkspace();
  }, []);
  const [uploadKind, setUploadKind] = useState<UploadKind>('document');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('standard');
  const [selectedTimeline, setSelectedTimeline] = useState<TimelineUrgency>('none');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('new');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [phase, setPhase] = useState<'idle' | 'processing' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [providerLabel, setProviderLabel] = useState<'gemini' | 'fallback' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<'create' | 'view'>('create');
  const [newSubjectName, setNewSubjectName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors and keep the session usable.
    }
  }, [state]);

  useEffect(() => {
    if (phase !== 'processing') return;

    const progressTimer = window.setInterval(() => {
      setProgress((current) => (current >= 92 ? current : current + 4));
    }, 260);

    const stepTimer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % steps.length);
    }, 900);

    return () => {
      window.clearInterval(progressTimer);
      window.clearInterval(stepTimer);
    };
  }, [phase]);

  const selectedNote = useMemo(
    () => state.notes.find((note) => note.id === state.selectedNoteId) ?? state.notes[0] ?? null,
    [state.notes, state.selectedNoteId]
  );

  const subjectNotes = useMemo(
    () => state.notes.filter((note) => note.subjectId === state.selectedSubjectId),
    [state.notes, state.selectedSubjectId]
  );

  const reusableProfiles = useMemo(
    () => state.styleProfiles.filter((profile) => profile.uploadKind === uploadKind && profile.subjectId === state.selectedSubjectId),
    [state.styleProfiles, uploadKind, state.selectedSubjectId]
  );

  async function handleGenerate() {
    if (!selectedFile) {
      setError('Choose a PDF or image before generating notes.');
      return;
    }

    setError(null);
    setProviderLabel(null);
    setPhase('processing');
    setProgress(8);
    setActiveStep(0);

    try {
      const payload = await readFileAsPayload(selectedFile);
      const existingProfile =
        selectedProfileId === 'new'
          ? null
          : state.styleProfiles.find((profile) => profile.id === selectedProfileId) ?? null;

      const selectedSubject = state.subjects.find((s) => s.id === state.selectedSubjectId) ?? state.subjects[0];
      const selectedTemplate = TEMPLATES.find((t) => t.id === selectedTemplateId) ?? TEMPLATES[0];

      const result = await generateStyledNotes(
        payload,
        uploadKind,
        selectedSubject.id,
        selectedSubject.name,
        selectedTemplate,
        selectedTimeline,
        existingProfile
      );

      setProgress(100);
      setProviderLabel(result.provider);
      setPhase('done');
      setViewMode('view');
      setState((current) => {
        const profileExists = current.styleProfiles.some((profile) => profile.id === result.profile.id);

        if (!profileExists) {
          storage.saveStyleProfile(result.profile).catch(console.error);
        }
        storage.saveGeneratedNote(result.note).catch(console.error);

        const styleProfiles = profileExists
          ? current.styleProfiles.map((profile) => (profile.id === result.profile.id ? result.profile : profile))
          : [result.profile, ...current.styleProfiles];
        const notes = [result.note, ...current.notes];
        return {
          ...current,
          styleProfiles,
          notes,
          selectedNoteId: result.note.id,
          selectedStyleProfileId: result.profile.id,
        };
      });
    } catch {
      setPhase('idle');
      setProgress(0);
      setError('Something went wrong while processing the upload.');
    }
  }

  function handleProfileSelect(profileId: string) {
    setSelectedProfileId(profileId);
    setState((current) => ({
      ...current,
      selectedStyleProfileId: profileId === 'new' ? null : profileId,
    }));
  }

  function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;

    const newSubject = {
      id: `subj-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmed,
      createdAt: new Date().toISOString(),
    };

    setState((s) => ({
      ...s,
      subjects: [...s.subjects, newSubject],
      selectedSubjectId: newSubject.id,
    }));
    setNewSubjectName('');
  }

  function handleDeleteNote(noteId: string) {
    setState((current) => ({
      ...current,
      notes: current.notes.filter((n) => n.id !== noteId),
      selectedNoteId: current.selectedNoteId === noteId ? null : current.selectedNoteId,
    }));
    if (viewMode === 'view' && state.selectedNoteId === noteId) {
      setViewMode('create');
    }

    storage.deleteGeneratedNote(noteId).catch(console.error);
  }

  if (loadingData) {
    return <div className="flex h-screen w-full items-center justify-center p-8 text-slate-500">Connecting to secure workspace...</div>;
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden py-5 lg:flex-row lg:pr-6">
      <aside
          className={`shrink-0 flex flex-col overflow-hidden border-y border-r border-white/70 bg-white/88 shadow-[0_20px_70px_rgba(15,23,42,0.08)] backdrop-blur transition-all duration-300 lg:rounded-r-[28px] dark:border-slate-800 dark:bg-slate-900/60 ${sidebarOpen ? 'w-full lg:w-[340px]' : 'w-0 border-r-0 opacity-0'
            }`}
        >
          <div className="h-full w-[340px] flex-col p-4 overflow-y-auto overflow-x-hidden">
            <div className="mb-6 flex shrink-0 flex-col gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Utonium</p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-slate-100">Your Notes</h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="rounded-2xl bg-sky-100 px-3 py-2 text-sm font-semibold text-sky-800 dark:bg-sky-500/10 dark:text-sky-400">{subjectNotes.length}</div>
                  <button onClick={() => setSidebarOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700" title="Collapse notes">
                    <ChevronLeft size={16} />
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Subject Space</label>
                <select
                  value={state.selectedSubjectId || ''}
                  onChange={(e) => setState((s) => ({ ...s, selectedSubjectId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                >
                  {state.subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name}
                    </option>
                  ))}
                </select>
                <form onSubmit={handleAddSubject} className="mt-1 flex gap-2">
                  <input
                    type="text"
                    placeholder="New subject..."
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                  />
                  <button type="submit" className="rounded-lg bg-sky-100 px-3 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-200">Add</button>
                </form>
              </div>
              <div className="mt-2">
                <CalendarWidget />
              </div>
            </div>

            <div className="flex-1 space-y-3 pb-4">
              <button
                type="button"
                onClick={() => setViewMode('create')}
                className={`w-full rounded-full border border-sky-300 py-2.5 text-sm font-semibold transition ${viewMode === 'create' ? 'bg-sky-500 text-white shadow-md shadow-sky-500/25' : 'bg-white text-sky-600 hover:bg-sky-50'
                  }`}
              >
                + Create New Note
              </button>
              {subjectNotes.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
                  Your generated notes for this subject will appear here.
                </div>
              ) : (
                subjectNotes.map((note) => (
                  <div key={note.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        setState((current) => ({ ...current, selectedNoteId: note.id }));
                        setViewMode('view');
                      }}
                      className={`w-full rounded-3xl border px-4 py-4 text-left transition ${selectedNote?.id === note.id && viewMode === 'view'
                        ? 'border-sky-300 bg-sky-50 shadow-[0_10px_30px_rgba(14,165,233,0.12)]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="line-clamp-2 pr-6 text-sm font-semibold text-slate-900">{note.title}</p>
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          {note.uploadKind}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">{note.styleProfileName}</p>
                      <p className="mt-3 text-xs text-slate-400">{formatDate(note.createdAt)}</p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteNote(note.id);
                      }}
                      className="absolute right-3 top-3 hidden rounded-full bg-red-100 p-1.5 text-red-600 transition hover:bg-red-200 group-hover:block"
                      title="Delete note"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        <main className="relative flex-1 h-full px-4 md:px-5 overflow-hidden">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="absolute left-0 top-10 flex h-10 w-7 items-center justify-center rounded-r-xl border border-l-0 border-slate-200 bg-white text-slate-600 shadow-md transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 z-[100]"
              title="Show notes sidebar"
            >
              <ChevronRight size={16} />
            </button>
          )}
          <div className="h-full rounded-[32px] border border-white/70 bg-white/78 p-4 shadow-[0_24px_90px_rgba(15,23,42,0.08)] backdrop-blur dark:border-slate-800 dark:bg-[#121212] md:p-6 overflow-y-auto">
            {viewMode === 'create' ? (
              <>

                <section className="mb-6">
                  <div className="w-full rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.05)] dark:border-slate-800 dark:bg-[#151515]">
                    <div className="flex max-md:flex-col items-center justify-between gap-5">
                      <div className="flex items-center gap-4">
                        <div className="rounded-[20px] bg-amber-100 p-3.5 text-amber-700 dark:bg-amber-500/10 dark:text-amber-500">
                          <Upload size={20} />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-slate-950 dark:text-slate-100 tracking-tight">Generate a new note</h2>
                          <p className="mt-0.5 text-[15px] font-medium text-slate-500 dark:text-slate-400">One upload, one analysis pass, one saved result in your sidebar.</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <CircleMetric label="Saved" value={state.styleProfiles.length} />
                        <CircleMetric label="Notes" value={state.notes.length} />
                        <CircleMetric label="Ready" value={Math.max(state.styleProfiles.length, 1)} />
                      </div>
                    </div>

                    <div className="mt-8 flex flex-col gap-6">
                        <div className="space-y-2.5">
                          <label className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-200">1. Note type</label>
                          <div className="flex gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-1.5 dark:border-slate-800 dark:bg-slate-900/40">
                            <button
                              type="button"
                              onClick={() => { setUploadKind('handwritten'); setSelectedProfileId('new'); }}
                              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${uploadKind === 'handwritten' ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-800' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'}`}
                            >
                              <FileImage size={16} /> Handwritten
                            </button>
                            <button
                              type="button"
                              onClick={() => { setUploadKind('document'); setSelectedProfileId('new'); }}
                              className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${uploadKind === 'document' ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-800' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'}`}
                            >
                              <FileText size={16} /> Document
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <label className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-200">2. Upload file</label>
                          <div
                            onClick={() => inputRef.current?.click()}
                            className="group flex h-36 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-slate-300 bg-slate-50/50 transition-all hover:border-[var(--primary)] hover:bg-[var(--primary)]/5 hover:shadow-inner dark:border-slate-700 dark:bg-slate-900/40"
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm transition-transform group-hover:scale-110 dark:bg-slate-800">
                               <Upload size={20} className="text-slate-400 group-hover:text-[var(--primary)] dark:text-slate-500" />
                            </div>
                            <div className="text-center">
                              <span className="block text-sm font-semibold text-slate-600 dark:text-slate-300">
                                {selectedFile ? selectedFile.name : 'Click or drop PDF, PNG, JPG file here'}
                              </span>
                              <span className="mt-1 block text-xs text-slate-400">Max size 25MB</span>
                            </div>
                          </div>
                          <input
                            ref={inputRef}
                            type="file"
                            accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                            className="hidden"
                            onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                          />
                        </div>

                      <div className="grid gap-4 md:grid-cols-3">
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-900 dark:text-slate-200">3. Style Source</label>
                          <select
                            value={selectedProfileId}
                            onChange={(e) => handleProfileSelect(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <option value="new">Fresh Style Analysis</option>
                            {reusableProfiles.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-900 dark:text-slate-200">4. Template</label>
                          <select
                            value={selectedTemplateId}
                            onChange={(e) => setSelectedTemplateId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {TEMPLATES.map((t) => (
                              <option key={t.id} value={t.id}>{t.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-900 dark:text-slate-200">5. Urgency</label>
                          <select
                            value={selectedTimeline}
                            onChange={(e) => setSelectedTimeline(e.target.value as TimelineUrgency)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <option value="none">Standard</option>
                            <option value="immediate">Urgent</option>
                            <option value="short">Short Term</option>
                            <option value="long">Long Term</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={handleGenerate}
                          disabled={phase === 'processing'}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 md:flex-none"
                        >
                          <WandSparkles size={16} />
                          Analyze and generate
                        </button>
                        {providerLabel && phase === 'done' ? (
                          <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                            <CheckCircle2 size={14} />
                            {providerLabel === 'gemini' ? 'Generated with Gemini' : 'Fallback mode used'}
                          </span>
                        ) : null}
                        {error ? <p className="text-sm font-medium text-rose-600 shrink-0">{error}</p> : null}
                      </div>
                    </div>
                  </div>
                </section>
              </>
            ) : (
              <section className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.05)] dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">Generated output</p>
                    <h2 className="mt-2 text-2xl font-semibold text-slate-950 dark:text-slate-100">{selectedNote?.title ?? 'No note generated yet'}</h2>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                      {selectedNote?.overview ??
                        'Once a file is processed, the final revision sheet appears here while the same note is added to the sidebar.'}
                    </p>
                  </div>
                  {selectedNote ? (
                    <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                      <p className="font-semibold text-slate-900 dark:text-slate-200">{selectedNote.styleProfileName}</p>
                      <p className="mt-1">Source: {selectedNote.sourceFileName}</p>
                    </div>
                  ) : null}
                </div>

                {selectedNote ? <GeneratedNoteView note={selectedNote} /> : <EmptyState />}
              </section>
            )}
          </div>
        </main>
        
        {phase === 'processing' && (
          <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/40 backdrop-blur-md">
            <div className="flex flex-col items-center gap-5 text-white">
              <div className="h-16 w-16 animate-spin rounded-full border-4 border-white/20 border-t-white" />
              <div className="text-center">
                <p className="text-xl font-semibold mb-1">{steps[activeStep]}</p>
                <p className="opacity-70 text-sm">Please wait. Pipeline running ({progress}%).</p>
              </div>
            </div>
          </div>
        )}

    </div>
  );
}

function CircleMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5" title={label}>
      <div className="flex h-[48px] w-[48px] items-center justify-center rounded-full border border-slate-200 bg-slate-50 shadow-sm transition hover:scale-105 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700">
        <span className="text-[17px] font-bold text-slate-800 dark:text-slate-200">{value}</span>
      </div>
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">{label}</span>
    </div>
  );
}

function TypeCard({
  active,
  icon,
  title,
  description,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[26px] border px-4 py-4 text-left transition ${active ? 'border-sky-300 bg-sky-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
        }`}
    >
      <div className={`inline-flex rounded-2xl p-3 ${active ? 'bg-sky-100 text-sky-700' : 'bg-slate-100 text-slate-600'}`}>{icon}</div>
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
    </button>
  );
}

function GeneratedNoteView({ note }: { note: GeneratedNote }) {
  return (
    <div className="mt-6 flex flex-col gap-6">
      <div>
        <ResponsiveMasonry columnsCountBreakPoints={{ 350: 1, 750: 2, 900: 2 }}>
          <Masonry gutter="1.5rem">
            {note.sections.map((section) => (
              <article key={section.heading} className="rounded-[24px] border border-slate-200 bg-slate-50 p-5 shadow-sm transition-all hover:shadow-md">
                <h3 className="text-lg font-bold text-slate-950">{section.heading}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-slate-700">{section.body}</p>
                {section.bullets?.length ? (
                  <ul className="mt-4 space-y-2.5">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-3 text-[14px] text-slate-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                        <span className="leading-snug">{bullet}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))}
            
            <div className="rounded-[24px] border border-[var(--primary)]/20 bg-[var(--sidebar-accent)] p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.28em] text-[var(--sidebar-foreground)] opacity-80">Revision checklist</p>
              <div className="mt-4 space-y-3">
                {note.revisionChecklist.map((item) => (
                  <div key={item} className="flex gap-3 text-sm font-medium text-[var(--sidebar-foreground)]">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </Masonry>
        </ResponsiveMasonry>
      </div>

      <div className="rounded-[24px] border border-slate-200 bg-slate-950 p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">Plain text sheet</p>
        <pre className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-100">{note.rawText}</pre>
      </div>

      {note.recommendedVideo && (
        <div className="mt-4 overflow-hidden rounded-[24px] border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-bold text-slate-900">Recommended Video: {note.recommendedVideo.title}</h3>
            <p className="text-xs text-slate-500">Based on your learning style</p>
          </div>
          <div className="relative aspect-video w-full bg-slate-100">
            <iframe
              className="absolute inset-0 h-full w-full border-0"
              src={`https://www.youtube.com/embed/${note.recommendedVideo.id}?rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title={note.recommendedVideo.title}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mt-6 rounded-[26px] border border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center">
      <p className="text-lg font-semibold text-slate-900">The workspace is intentionally quiet.</p>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
        Pick the upload type, add a PDF or image, and let the app analyze the style before generating a clean revision note.
      </p>
    </div>
  );
}
