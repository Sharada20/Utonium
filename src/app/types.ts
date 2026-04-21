export type UploadKind = 'handwritten' | 'document';
export type TimelineUrgency = 'immediate' | 'short' | 'long' | 'none';

export interface Subject {
  id: string;
  name: string;
  createdAt: string;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  structureHint: string;
}

export interface StyleProfile {
  id: string;
  name: string;
  subjectId: string;
  uploadKind: UploadKind;
  summary: string;
  hallmarks: string[];
  promptHint: string;
  createdAt: string;
  lastUsedAt: string;
  sourceFileName: string;
}

export interface NoteSection {
  heading: string;
  body: string;
  bullets?: string[];
}

export interface GeneratedNote {
  id: string;
  title: string;
  sourceFileName: string;
  uploadKind: UploadKind;
  subjectId: string;
  templateId: string;
  timeline: TimelineUrgency;
  createdAt: string;
  styleProfileId: string;
  styleProfileName: string;
  overview: string;
  sections: NoteSection[];
  revisionChecklist: string[];
  rawText: string;
  recommendedVideo?: {
    id: string;
    title: string;
  };
}

export interface AppState {
  subjects: Subject[];
  selectedSubjectId: string | null;
  styleProfiles: StyleProfile[];
  notes: GeneratedNote[];
  selectedNoteId: string | null;
  selectedStyleProfileId: string | null;
}

export interface FilePayload {
  name: string;
  mimeType: string;
  data: string;
}

export interface UserProfile {
  id: string;
  name: string;
  subjects: string[];
  preferences?: {
    educationLevel: 'School' | 'College UG' | 'College PG' | 'Working Professional' | string;
    gradeOrYear: string;
    learningStyle: 'Visual' | 'Textual' | string;
    detailPreference: 'Detailed explanations' | 'Balanced' | 'Concise' | string;
    structurePreference: 'Linear' | 'Layered' | 'Free-flow' | string;
  };
}
