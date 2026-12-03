export type Profile = {
  user_id: string;
  display_name: string;
  study_start_date: string;
  study_end_date: string;
  exam_date: string;
  daily_goal_minutes: number;
  weekly_goal_minutes: number;
  study_days: number[];
  theme: "light" | "dark";
  notifications_enabled: boolean;
};

export type ProgressRow = {
  topic_key: string;
  status: "not_started" | "in_progress" | "completed" | "review";
  notes: string;
  difficulty: number | null;
  last_review_at: string | null;
  completed_at: string | null;
};

export type ActivityRow = {
  id: string;
  topic_key: string;
  planned_date: string;
  planned_minutes: number;
  status: "pending" | "completed";
  sort_order: number;
  note: string;
  completed_at: string | null;
};

export type SessionRow = {
  id: string;
  topic_key: string;
  started_at: string;
  resumed_at: string | null;
  ended_at: string | null;
  elapsed_seconds: number;
  state: "running" | "paused" | "completed";
};

export type QuestionRow = {
  id: string;
  studied_on: string;
  topic_key: string;
  source: string;
  question_count: number;
  correct_count: number;
  incorrect_count: number;
  notes: string;
};
