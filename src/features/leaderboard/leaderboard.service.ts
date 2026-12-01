import { supabase } from '../../lib/supabase/client';

export async function loadSubjectLeaderboard(subjectSlug: string) {
  if (!supabase) throw new Error('Supabase não configurado.');
  const { data, error } = await supabase.rpc('get_subject_leaderboard', { p_subject_slug: subjectSlug });
  if (error) throw error;
  return data ?? [];
}
