import { supabase } from '../../lib/supabase/client';
import type { AttemptReview, ExamQuestion } from '../../types/app';

function requireClient() {
  if (!supabase) throw new Error('Supabase não configurado.');
  return supabase;
}

export async function startExam(examModelId: string, questionCount: number) {
  const client = requireClient();
  const { data, error } = await client.rpc('start_exam', {
    p_exam_model_id: examModelId,
    p_question_count: questionCount,
  });
  if (error) throw error;
  return data as { attempt_id: string; exam_model_id: string; question_count: number; duration_minutes: number; started_at: string; expires_at: string };
}

export async function startModelTwoExam(examModelId: string, questionCount: number) {
  const client = requireClient();
  const { data, error } = await client.rpc('start_model_two_exam', {
    p_exam_model_id: examModelId,
    p_question_count: questionCount,
  });
  if (error) throw error;
  return data as { attempt_id: string; exam_model_id: string; question_count: number; duration_minutes: number; started_at: string; expires_at: string };
}

export async function loadModelTwoAvailability(examModelId: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('get_model2_availability', {
    p_exam_model_id: examModelId,
  });
  if (error) throw error;
  return data as { has_completed_model1: boolean; available_count: number };
}

export async function startIntegratedFinalExam() {
  const client = requireClient();
  const { data, error } = await client.rpc('start_integrated_final_exam');
  if (error) throw error;
  return data as { attempt_id: string; exam_model_id: string; question_count: number; duration_minutes: number; started_at: string; expires_at: string };
}

export async function startAudazesExam() {
  const client = requireClient();
  const { data, error } = await client.rpc('start_audazes_exam');
  if (error) throw error;
  return data as {
    attempt_id: string;
    exam_model_id: string;
    question_count: number;
    duration_minutes: number;
    started_at: string;
    status: 'in_progress' | 'paused';
    current_position: number;
    paused_remaining_seconds: number | null;
    existing_attempt: boolean;
  };
}

export async function pauseAudazesExam(attemptId: string, currentPosition: number) {
  const client = requireClient();
  const { data, error } = await client.rpc('pause_audazes_exam', {
    p_attempt_id: attemptId,
    p_current_position: currentPosition,
  });
  if (error) throw error;
  return data as { status: 'paused' | 'completed' | 'expired'; remaining_seconds?: number; current_position?: number };
}

export async function resumeAudazesExam(attemptId: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('resume_audazes_exam', {
    p_attempt_id: attemptId,
  });
  if (error) throw error;
  return data as {
    status: 'in_progress';
    started_at: string;
    duration_minutes: number;
    remaining_seconds: number;
    current_position: number;
  };
}

export type FinalIntegratedRankRow = {
  position: number;
  user_id: string;
  display_name: string;
  correct_count: number;
  question_count: number;
  score_percent: number;
  elapsed_seconds: number;
};

export async function loadFinalIntegratedLeaderboard() {
  const client = requireClient();
  const { data, error } = await client.rpc('get_final_integrated_leaderboard');
  if (error) throw error;
  return (data ?? []) as FinalIntegratedRankRow[];
}

export async function loadExam(attemptId: string) {
  const client = requireClient();
  const { data: attempt, error: attemptError } = await client
    .from('exam_attempts')
    .select('id, exam_model_id, question_count, duration_minutes, started_at, status, current_position, paused_remaining_seconds, paused_at, attempt_answers(question_id, selected_option)')
    .eq('id', attemptId)
    .single();
  if (attemptError) throw attemptError;

  const { data: rows, error: questionsError } = await client
    .from('attempt_answers')
    .select('position, questions!inner(id, topic, statement, question_options(option_key, option_text))')
    .eq('attempt_id', attempt.id)
    .order('position', { ascending: true });
  if (questionsError) throw questionsError;

  const questions: ExamQuestion[] = (rows ?? []).map((row: any) => ({
    id: row.questions.id,
    topic: row.questions.topic,
    statement: row.questions.statement,
    options: (row.questions.question_options ?? [])
      .map((option: any) => ({ key: option.option_key, text: option.option_text }))
      .sort((a: any, b: any) => a.key.localeCompare(b.key)),
  }));

  const answers = Object.fromEntries(
    (attempt.attempt_answers ?? []).map((answer: any) => [answer.question_id, answer.selected_option]),
  ) as Record<string, string | null>;

  return { attempt, questions, answers };
}

export async function saveAnswer(attemptId: string, questionId: string, option: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('save_exam_answer', {
    p_attempt_id: attemptId,
    p_question_id: questionId,
    p_selected_option: option,
  });
  if (error) throw error;
  if (data === false) throw new Error('O tempo acabou. O simulado foi finalizado automaticamente.');
}

export async function finishExam(attemptId: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('finish_exam', { p_attempt_id: attemptId });
  if (error) throw error;
  return data;
}

export async function abandonExam(attemptId: string) {
  const client = requireClient();
  const { error } = await client.rpc('abandon_exam', { p_attempt_id: attemptId });
  if (error) throw error;
}

export async function loadReview(attemptId: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('get_attempt_review', { p_attempt_id: attemptId });
  if (error) throw error;
  return data as AttemptReview;
}

export async function loadExamLeaderboard(attemptId: string) {
  const client = requireClient();
  const { data, error } = await client.rpc('get_exam_leaderboard', { p_attempt_id: attemptId });
  if (error) throw error;
  return data ?? [];
}
