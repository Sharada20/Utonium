import { supabase } from './supabase';
import type { StyleProfile, GeneratedNote, AppState } from '../types';

export const storage = {
  async saveStyleProfile(profile: StyleProfile) {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const { id, name, uploadKind, summary, hallmarks, promptHint, createdAt, lastUsedAt, sourceFileName } = profile;

    // We match the exact columns defined in the Supabase schema
    const { data, error } = await supabase
      .from('style_profiles')
      .upsert({
        id,
        user_id: session.user.id,
        name,
        upload_kind: uploadKind,
        summary,
        hallmarks,
        prompt_hint: promptHint,
        created_at: createdAt,
        last_used_at: lastUsedAt,
        source_file_name: sourceFileName
      });

    if (error) console.error('Error saving style profile:', error.message);
    return { data, error };
  },

  async saveGeneratedNote(note: GeneratedNote) {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const { id, title, sourceFileName, uploadKind, createdAt, styleProfileId, styleProfileName, overview, sections, revisionChecklist, rawText } = note;

    // Note: the schema doesn't have subject_id, template_id, timeline so we omit them here
    const { data, error } = await supabase
      .from('generated_notes')
      .upsert({
        id,
        user_id: session.user.id,
        title,
        source_file_name: sourceFileName,
        upload_kind: uploadKind,
        created_at: createdAt,
        style_profile_id: styleProfileId,
        style_profile_name: styleProfileName,
        overview,
        sections: sections as any, // jsonb
        revision_checklist: revisionChecklist as any, // jsonb
        raw_text: rawText
      });

    if (error) console.error('Error saving generated note:', error.message);
    return { data, error };
  },

  async deleteGeneratedNote(id: string) {
    if (!supabase) return;

    const { error } = await supabase
      .from('generated_notes')
      .delete()
      .eq('id', id);

    if (error) console.error('Error deleting note:', error.message);
    return { error };
  },

  async getUserData(userId: string) {
    if (!supabase) return null;
    const [profileRes, stylesRes, notesRes] = await Promise.all([
      supabase.from('user_profiles').select('*').eq('id', userId).single(),
      supabase.from('style_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('generated_notes').select('*').eq('user_id', userId).order('created_at', { ascending: false })
    ]);
    return { profile: profileRes.data, styles: stylesRes.data || [], notes: notesRes.data || [] };
  },

  async saveUserProfile(profile: import('../types').UserProfile) {
    if (!supabase) return;

    const { id, name, subjects, preferences } = profile;
    const { data, error } = await supabase
      .from('user_profiles')
      .upsert({
        id,
        name,
        subjects: subjects as any, // arrays
        preferences: preferences as any // jsonb
      });

    if (error) console.error('Error saving user profile:', error.message);
    return { data, error };
  }
};
