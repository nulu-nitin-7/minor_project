/** Small helpers for the health checks. */
import {
  AudioLines, Bean, Brain, CloudRain, Droplet, HeartPulse, Repeat, Ribbon, ScanLine, Stethoscope, Wind,
} from 'lucide-react';
import type { ElementType } from 'react';
import type { Answers, HealthCheck } from '../services/checksApi';
import { SCAN_TYPES } from '../services/recordsApi';
import { RECORD_TYPE_LABELS } from './format';

/** By check, or by kind of scan. */
export const CHECK_ICONS: Record<string, ElementType> = {
  heart: HeartPulse,
  diabetes: Droplet,
  kidney: Bean,
  depression: CloudRain,
  anxiety: Wind,
  ocd: Repeat,
  parkinsons: AudioLines,
  CHEST_XRAY: Stethoscope,
  THYROID_ULTRASOUND: ScanLine,
  BREAST_ULTRASOUND: Ribbon,
  BRAIN_MRI: Brain,
};

interface ScanModel {
  name: string;
  summary: string;
  answer: string;
  detail: string;
  /** Which pictures it was made for, if that is not every picture of this kind. */
  only?: string;
}

/** The model behind each kind of scan, and what it answers. */
export const SCAN_MODELS: Record<string, ScanModel> = {
  CHEST_XRAY: {
    name: 'EfficientNetB0',
    summary: 'Looks for pneumonia, an infection of the lungs, on a child’s X-ray.',
    answer: 'A score from 0 to 1',
    detail: 'From 0.50, the result says to show the X-ray to a doctor.',
    only: 'The model learned from X-rays of children, taken from the front. It does not work for adults.',
  },
  THYROID_ULTRASOUND: {
    name: 'FibonacciNet',
    summary: 'Looks for signs of a malignant lump in the thyroid gland.',
    answer: 'A score from 0 to 1',
    detail: 'Above 0.50, the result says to show the scan to a doctor.',
  },
  BREAST_ULTRASOUND: {
    name: 'TrigConv CNN',
    summary: 'Finds the closest match: malignant, benign or normal.',
    answer: 'The closest match',
    detail: 'Malignant, benign or normal, with a score for each.',
  },
  BRAIN_MRI: {
    name: 'TrigConv CNN',
    summary: 'Finds the closest match: a tumour or no tumour.',
    answer: 'The closest match',
    detail: 'Tumour or no tumour, with a score for each.',
  },
};

/** Links to every model, for the home page. The full list with all details comes from the server. */
export const MODEL_LINKS = [
  { to: '/checks/heart', label: 'Heart disease' },
  { to: '/checks/diabetes', label: 'Diabetes' },
  { to: '/checks/kidney', label: 'Kidney disease' },
  { to: '/checks/depression', label: 'Depression' },
  { to: '/checks/anxiety', label: 'Anxiety' },
  { to: '/checks/ocd', label: 'OCD' },
  { to: '/checks/parkinsons', label: 'Parkinson’s disease' },
  ...SCAN_TYPES.map((kind) => ({ to: `/scans?kind=${kind}`, label: RECORD_TYPE_LABELS[kind]! })),
];

export const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/**
 * A whole number from 1 to 99. Never 0 or 100, because no result is certain, and
 * rounding never moves a score across the cut-off.
 */
export function wholeScore(score: number, above: boolean, cutoff = 50): number {
  const rounded = Math.round(score);
  return above ? Math.min(99, Math.max(cutoff, rounded)) : Math.max(1, Math.min(cutoff - 1, rounded));
}

/** Reads a file with one answer per line: the question's key, a comma, the answer. Anything after that is for people. */
export function readAnswers(text: string, check: HealthCheck): Answers {
  const keys = new Set(check.sections.flatMap((s) => s.questions.map((q) => q.key)));
  const answers: Answers = {};
  const [, ...lines] = text.split(/\r?\n/).filter((line) => line.trim());
  for (const line of lines) {
    const [key = '', value = ''] = line.split(',').map((part) => part.trim());
    if (!keys.has(key) || Number.isNaN(Number(value))) {
      throw new Error(`This file does not belong to the check for ${check.title}. Choose another one.`);
    }
    if (value !== '') answers[key] = Number(value);
  }
  if (Object.keys(answers).length === 0) throw new Error('There are no answers in this file.');
  return answers;
}
