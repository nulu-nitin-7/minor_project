/** Health checks: answers go in, a score and the reasons for it come out. */
import api from './apiClient';

/** A question that was skipped is missing or null. */
export type Answers = Record<string, number | null>;

export interface CheckQuestion {
  key: string;
  /** Short name for lists, such as "Creatinine". */
  name: string;
  ask: string;
  help: string;
  /** Fixed answers. Empty when the answer is a number between `low` and `high`. */
  options: { value: number; label: string }[];
  unit: string;
  low: number | null;
  high: number | null;
  step: number;
  /** Where the answer may already be known from: a lab value, or a fact in the profile. */
  lab: string | null;
  profile: string | null;
}

export interface HealthCheck {
  id: string;
  title: string;
  group: string;
  groupTitle: string;
  summary: string;
  intro: string;
  /** What the study knew about its people, to finish the sentence "This person ...". */
  truth: { had: string; hadNot: string };
  available: boolean;
  reason: string | null;
  sections: { title: string; questions: CheckQuestion[] }[];
  /** Real, anonymous people from the study. */
  samples: { hasCondition: boolean; answers: Answers }[];
  model: {
    algorithm: string;
    source: { title: string; link: string; licence: string };
    trainedOn: number;
  };
  /** How much each question moves the score on average, strongest first. */
  influence: { key: string; name: string; points: number }[];
}

export interface CheckResult {
  id: string;
  title: string;
  /** Pattern score from 0 to 100. Not a chance of being ill. */
  score: number;
  cutoff: number;
  above: boolean;
  headline: string;
  next: string;
  /** The average person in the study. Every score starts here. */
  average: number;
  /** What each answer added to the average or took from it, biggest first. */
  reasons: { key: string; name: string; answer: string; points: number }[];
  note: string;
  outside: string[];
  skipped: string[];
  support: 'none' | 'offer' | 'urgent';
}

export interface SavedCheck {
  id: string;
  kind: string;
  title: string;
  score: number;
  above: boolean;
  createdAt: string;
}

export interface CheckList {
  checks: HealthCheck[];
  /** Answers Health Buddy already has, by lab key or profile fact. */
  known: Record<string, { value: number; from: string; date: string | null }>;
  results: SavedCheck[];
}

export const checksApi = {
  list: () => api.get('/checks').then((r) => r.data.data as CheckList),

  run: (kind: string, answers: Answers, save: boolean) =>
    api
      .post(`/checks/${kind}`, { answers, save })
      .then((r) => r.data.data as { result: CheckResult; saved: SavedCheck | null }),

  result: (id: string) =>
    api
      .get(`/checks/results/${id}`)
      .then((r) => r.data.data as { result: CheckResult; answers: Answers; saved: SavedCheck }),

  remove: (id: string) => api.delete(`/checks/results/${id}`),
};
