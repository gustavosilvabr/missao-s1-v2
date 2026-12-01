export type Subject = {
  id: string;
  slug: string;
  title: string;
  description: string;
  sort_order: number;
  track: 'CESD' | 'AAP' | 'CFC';
};

export type ExamModel = {
  id: string;
  subject_id: string;
  model_number: number;
  title: string;
  version: number;
  minutes_per_question: number;
  status: 'draft' | 'published' | 'archived';
};

export type ExamQuestion = {
  id: string;
  topic: string;
  statement: string;
  options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
};

export type PresenceMember = {
  user_id: string;
  display_name: string;
  subject_slug?: string;
  online_at: string;
};

export type AttemptReview = {
  attempt_id: string;
  status: string;
  correct_count: number;
  question_count: number;
  score_percent: number;
  elapsed_seconds: number;
  questions: {
    question_id: string;
    position: number;
    topic: string;
    statement: string;
    options: { key: string; text: string }[];
    selected_option: string | null;
    correct_option: string;
      is_correct: boolean;
    is_unanswered?: boolean;
    explanation: string;
    source_document: string;
    source_page: number;
  }[];
};
