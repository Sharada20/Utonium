import type { Template, TimelineUrgency } from './types';

export const TEMPLATES: Template[] = [
  {
    id: 'standard',
    name: 'Standard Revision',
    description: 'Clean hierarchical notes with key headings and structured bullet points.',
    structureHint: 'Use standard hierarchical formatting with distinct sections. Provide a concise explanation followed by a few key bullet points per section.',
  },
  {
    id: 'cornell',
    name: 'Cornell Notes',
    description: 'Divided into cues, notes, and a concluding summary for structured review.',
    structureHint: 'Format using the Cornell system principles: start each section with a brief "Cue" or "Question", follow with detailed "Notes", and end the entire document with a comprehensive "Summary".',
  },
  {
    id: 'flashcards',
    name: 'Q&A Flashcards',
    description: 'Question and answer format, perfect for testing your recall and spaced repetition.',
    structureHint: 'Format entirely as Q&A pairs suitable for flashcards. The heading should be the Question, and the body should be the short, punchy Answer.',
  },
  {
    id: 'outline',
    name: 'Deep Outline',
    description: 'Heavily nested bullet points to map out relationships between topics.',
    structureHint: 'Format as a deeply nested outline. Minimize paragraphs and maximize hierarchical bullet points to show how sub-topics relate to core concepts.',
  },
];

export const TIMELINE_HINTS: Record<TimelineUrgency, string> = {
  immediate: 'URGENT (Exam tomorrow): Strip away all fluff. Focus ONLY on rapid recall cues, maximum essentials, and high-yield testable facts.',
  short: 'SHORT-TERM (Exam next week): Provide solid, practical summaries. Focus on ensuring the core concepts are clearly understood without getting bogged down in edge cases.',
  long: 'LONG-TERM (Exam far away): Provide deeper context, foundational explanations, and comprehensive details to build a strong base of knowledge.',
  none: 'STANDARD (No rush): Create balanced revision notes that cover the topic thoroughly.',
};
