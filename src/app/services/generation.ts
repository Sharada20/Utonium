import type { FilePayload, GeneratedNote, NoteSection, StyleProfile, UploadKind, Template, TimelineUrgency } from '../types';
import { TIMELINE_HINTS } from '../constants';

interface GenerationResult {
  profile: StyleProfile;
  note: GeneratedNote;
  provider: 'gemini' | 'fallback';
}

interface GeminiTextPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function stripCodeFence(text: string) {
  return text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '').trim();
}

function titleFromName(name: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base
    .split(/\s+/)
    .slice(0, 6)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function safeArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : [];
}

function normalizeSections(value: unknown): NoteSection[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): NoteSection | null => {
      if (!item || typeof item !== 'object') return null;
      const section = item as Record<string, unknown>;
      const heading = typeof section.heading === 'string' ? section.heading : '';
      const body = typeof section.body === 'string' ? section.body : '';
      const bullets = safeArray(section.bullets);
      if (!heading || !body) return null;
      return { heading, body, bullets };
    })
    .filter((item): item is NoteSection => Boolean(item));
}

function extractGeminiText(payload: any) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((part: any) => (typeof part?.text === 'string' ? part.text : '')).join('\n');
}

async function callGemini(parts: GeminiTextPart[]) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing VITE_GEMINI_API_KEY');
  }

  const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini request failed with ${response.status}`);
  }

  return response.json();
}

async function analyzeStyleWithGemini(file: FilePayload, uploadKind: UploadKind) {
  const result = await callGemini([
    {
      text: [
        'Analyze the writing style of the uploaded study notes.',
        'Return strict JSON with keys: name, summary, hallmarks, promptHint.',
        'name should be short and human friendly.',
        'summary should be 1 sentence.',
        'hallmarks should be an array of 3 short strings.',
        'promptHint should explain how to mimic the style when generating revision notes.',
        `The notes are ${uploadKind}.`,
      ].join(' '),
    },
    {
      inlineData: {
        mimeType: file.mimeType,
        data: file.data,
      },
    },
  ]);

  const parsed = JSON.parse(stripCodeFence(extractGeminiText(result)));
  return {
    name:
      typeof parsed.name === 'string' && parsed.name.trim().length > 0
        ? parsed.name.trim()
        : `${uploadKind === 'handwritten' ? 'Handwritten' : 'Document'} Style`,
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim()
        : 'Clear revision style with consistent emphasis and exam-focused structure.',
    hallmarks: safeArray(parsed.hallmarks).slice(0, 4),
    promptHint:
      typeof parsed.promptHint === 'string' && parsed.promptHint.trim().length > 0
        ? parsed.promptHint.trim()
        : 'Preserve the original cadence, use compact headings, and keep the notes revision friendly.',
  };
}

async function generateNoteWithGemini(file: FilePayload, uploadKind: UploadKind, profile: StyleProfile, subjectName: string, template: Template, timeline: TimelineUrgency) {
  const timelineHint = TIMELINE_HINTS[timeline];
  let prefsText = '';
  try {
    const userStr = localStorage.getItem('utonium-user-v2');
    if (userStr) {
      const u = JSON.parse(userStr);
      if (u.preferences) {
        prefsText = `USER LEARNING PREFERENCES:\n- Detail: ${u.preferences.detailPreference}\n- Structure: ${u.preferences.structurePreference}\n- Learning Style: ${u.preferences.learningStyle}\n- Education Level: ${u.preferences.educationLevel}. Adapt output complexity accordingly.`;
      }
    }
  } catch {}

  const result = await callGemini([
    {
      text: [
        `Create revision notes for the subject/domain: "${subjectName}".`,
        'Create revision notes from the uploaded source.',
        'Respect this style profile:',
        `Name: ${profile.name}.`,
        `Summary: ${profile.summary}.`,
        `Hallmarks: ${profile.hallmarks.join(', ')}.`,
        `Prompt hint: ${profile.promptHint}.`,
        `The source is ${uploadKind}.`,
        `LAYOUT TEMPLATE: ${template.name}. ${template.structureHint}.`,
        `TIMELINE & URGENCY: ${timelineHint}. Adapt the depth and focus of your output accordingly.`,
        prefsText,
        'Return strict JSON with keys: title, overview, sections, revisionChecklist, rawText, recommendedVideo.',
        'sections must be an array of objects with heading, body, bullets.',
        'revisionChecklist must be an array of 4 short checklist items.',
        'rawText must be a clean plain text study sheet compiled from the sections.',
        'recommendedVideo must be an object with keys "id" (a realistic YouTube video ID) and "title" (the title of the video relevant to this topic).',
      ].filter(Boolean).join('\n'),
    },
    {
      inlineData: {
        mimeType: file.mimeType,
        data: file.data,
      },
    },
  ]);

  const parsed = JSON.parse(stripCodeFence(extractGeminiText(result)));
  return {
    title:
      typeof parsed.title === 'string' && parsed.title.trim().length > 0
        ? parsed.title.trim()
        : titleFromName(file.name),
    overview:
      typeof parsed.overview === 'string' && parsed.overview.trim().length > 0
        ? parsed.overview.trim()
        : 'A focused revision sheet generated from the uploaded source.',
    sections: normalizeSections(parsed.sections),
    revisionChecklist: safeArray(parsed.revisionChecklist).slice(0, 5),
    rawText:
      typeof parsed.rawText === 'string' && parsed.rawText.trim().length > 0
        ? parsed.rawText.trim()
        : '',
    recommendedVideo: parsed.recommendedVideo && typeof parsed.recommendedVideo.id === 'string' ? {
      id: parsed.recommendedVideo.id,
      title: parsed.recommendedVideo.title || 'Recommended Video'
    } : undefined
  };
}

function buildFallbackProfile(file: FilePayload, uploadKind: UploadKind, subjectId: string): StyleProfile {
  const createdAt = nowIso();
  const rootName = titleFromName(file.name);
  return {
    id: makeId('style'),
    name: `${rootName} Style`,
    subjectId,
    uploadKind,
    summary:
      uploadKind === 'handwritten'
        ? 'Looks like a personal study style with compact headings, quick cues, and memory-friendly emphasis.'
        : 'Looks like a document-first style with clean hierarchy, readable chunks, and organized revision flow.',
    hallmarks:
      uploadKind === 'handwritten'
        ? ['Short cue phrases', 'Fast scan layout', 'Important terms highlighted']
        : ['Clear sections', 'Exam-focused summaries', 'Orderly explanations'],
    promptHint:
      uploadKind === 'handwritten'
        ? 'Write like a smart handwritten revision sheet: crisp labels, visual rhythm, and quick recall cues.'
        : 'Write like a polished class document: tidy headings, succinct paragraphs, and practical bullet points.',
    createdAt,
    lastUsedAt: createdAt,
    sourceFileName: file.name,
  };
}

function buildFallbackSections(file: FilePayload, uploadKind: UploadKind, profile: StyleProfile): NoteSection[] {
  return [
    {
      heading: 'Core Idea',
      body: `These generated notes are based on ${file.name} and shaped using the saved profile "${profile.name}". The structure is tuned for quick revision and easier retention.`,
      bullets: [
        uploadKind === 'handwritten' ? 'Keep the language compact and memorable.' : 'Preserve clean document-style flow.',
        'Pull out the most testable or review-worthy ideas first.',
        'Use the summary blocks for last-minute revision.',
      ],
    },
    {
      heading: 'Pattern Analysis',
      body: profile.summary,
      bullets: profile.hallmarks,
    },
    {
      heading: 'Revision Notes',
      body: 'Break the topic into small chunks, keep each section self-contained, and surface definitions, processes, and likely exam prompts clearly.',
      bullets: [
        'Definition or key concept',
        'Why it matters',
        'How to recall it quickly',
      ],
    },
  ];
}

function buildFallbackNote(file: FilePayload, uploadKind: UploadKind, profile: StyleProfile, subjectId: string, templateId: string, timeline: TimelineUrgency): GeneratedNote {
  const createdAt = nowIso();
  const sections = buildFallbackSections(file, uploadKind, profile);
  const rawText = sections
    .map((section) => {
      const bullets = section.bullets?.map((bullet) => `- ${bullet}`).join('\n') ?? '';
      return `${section.heading}\n${section.body}${bullets ? `\n${bullets}` : ''}`;
    })
    .join('\n\n');

  return {
    id: makeId('note'),
    title: titleFromName(file.name),
    sourceFileName: file.name,
    uploadKind,
    subjectId,
    templateId,
    timeline,
    createdAt,
    styleProfileId: profile.id,
    styleProfileName: profile.name,
    overview: 'A revision-friendly summary generated with the saved Utonium style profile.',
    sections,
    revisionChecklist: [
      'Review the heading flow once',
      'Revise the bullet cues aloud',
      'Mark the weak areas for another pass',
      'Reuse this style for the next upload if it fits',
    ],
    rawText,
  };
}

export async function generateStyledNotes(
  file: FilePayload,
  uploadKind: UploadKind,
  subjectId: string,
  subjectName: string,
  template: Template,
  timeline: TimelineUrgency,
  existingProfile?: StyleProfile | null
): Promise<GenerationResult> {
  await sleep(600);

  try {
    const analyzedStyle = existingProfile
      ? {
        name: existingProfile.name,
        summary: existingProfile.summary,
        hallmarks: existingProfile.hallmarks,
        promptHint: existingProfile.promptHint,
      }
      : await analyzeStyleWithGemini(file, uploadKind);

    const createdAt = nowIso();
    const profile: StyleProfile = existingProfile
      ? { ...existingProfile, lastUsedAt: createdAt }
      : {
        id: makeId('style'),
        name: analyzedStyle.name,
        subjectId,
        uploadKind,
        summary: analyzedStyle.summary,
        hallmarks: analyzedStyle.hallmarks,
        promptHint: analyzedStyle.promptHint,
        createdAt,
        lastUsedAt: createdAt,
        sourceFileName: file.name,
      };

    const generated = await generateNoteWithGemini(file, uploadKind, profile, subjectName, template, timeline);
    const note: GeneratedNote = {
      id: makeId('note'),
      title: generated.title,
      sourceFileName: file.name,
      uploadKind,
      subjectId,
      templateId: template.id,
      timeline,
      createdAt,
      styleProfileId: profile.id,
      styleProfileName: profile.name,
      overview: generated.overview,
      sections: generated.sections.length > 0 ? generated.sections : buildFallbackSections(file, uploadKind, profile),
      revisionChecklist:
        generated.revisionChecklist.length > 0
          ? generated.revisionChecklist
          : ['Review the note once', 'Highlight weak spots', 'Revise the bullet cues', 'Reuse the saved style next time'],
      rawText: generated.rawText || generated.sections.map((section) => section.body).join('\n\n'),
      recommendedVideo: generated.recommendedVideo,
    };

    return {
      profile,
      note,
      provider: 'gemini',
    };
  } catch {
    const profile = existingProfile
      ? { ...existingProfile, lastUsedAt: nowIso() }
      : buildFallbackProfile(file, uploadKind, subjectId);

    return {
      profile,
      note: buildFallbackNote(file, uploadKind, profile, subjectId, template.id, timeline),
      provider: 'fallback',
    };
  }
}
