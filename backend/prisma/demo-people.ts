/**
 * Who is in the demo: every account, its synthetic reports, who may read them and
 * its reminders. seed.ts turns this into database rows.
 *
 * Every person and every value is invented. The report files are made by
 * ai-service/scripts/generate_samples.py, and the names here must match them.
 */
import { Role } from '@prisma/client';

/** One password for every demo account. */
export const DEMO_PASSWORD = 'Demo@12345';

export const DEMO_LAB = 'CityCare Diagnostic Laboratory';

export interface DemoUser {
  name: string;
  email: string;
  role: Role;
  /** Health identity for a patient, practice details for a clinician. */
  extra: Record<string, unknown>;
}

export interface DemoReport {
  /** Path inside sample-data/. The last part is the name people see in the app. */
  file: string;
  /** The date printed on the report, and the day it counts as uploaded. */
  date: string;
  tags: string[];
}

export interface DemoAccess {
  /** The clinician's email. */
  doctor: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED' | 'EXPIRED';
  askedBy: 'PATIENT' | 'DOCTOR';
  purpose: string;
  /** The day it was given or asked for. Leave out for "just now". */
  from?: string;
  /** The day it ran out, was ended or was declined. */
  ended?: string;
  /** Reports the clinician opened the next day. */
  opened?: string[];
}

export interface DemoReminder {
  title: string;
  notes?: string;
  /** Counted from the day the demo data is created. Below zero is overdue. */
  dueInDays: number;
  done?: boolean;
}

/** A health check the person did earlier. The model scores it when the demo data is created. */
export interface DemoCheck {
  kind: string;
  date: string;
  answers: Record<string, number | null>;
}

export interface DemoPatient extends DemoUser {
  reports: DemoReport[];
  access: DemoAccess[];
  reminders: DemoReminder[];
  checks: DemoCheck[];
}

const MENON = 'doctor@healthbuddy.ai';
const RAO = 'dr.rao@healthbuddy.ai';
const SHEIKH = 'dr.sheikh@healthbuddy.ai';

export const DEMO_DOCTORS: DemoUser[] = [
  {
    name: 'Dr. A. Menon (Demo Doctor)',
    email: MENON,
    role: Role.DOCTOR,
    extra: {
      specialization: 'General Medicine',
      clinicName: 'Sunrise Clinic',
      registrationNumber: 'DEMO-MCI-104477',
      city: 'Pune',
    },
  },
  {
    name: 'Dr. Kavita Rao (Demo Doctor)',
    email: RAO,
    role: Role.DOCTOR,
    extra: {
      specialization: 'Diabetes and Thyroid',
      clinicName: 'Lakeside Clinic',
      registrationNumber: 'DEMO-MCI-104478',
      city: 'Pune',
    },
  },
  {
    name: 'Dr. Farhan Sheikh (Demo Doctor)',
    email: SHEIKH,
    role: Role.DOCTOR,
    extra: {
      specialization: 'Kidney Care',
      clinicName: 'Harbour Kidney Clinic',
      registrationNumber: 'DEMO-MCI-104479',
      city: 'Mumbai',
    },
  },
];

export const DEMO_PATIENTS: DemoPatient[] = [
  {
    // The account behind "Patient demo" on the sign-in page.
    name: 'Ananya Sharma (Demo Patient)',
    email: 'patient@healthbuddy.ai',
    role: Role.PATIENT,
    extra: {
      dateOfBirth: new Date('1992-04-17T00:00:00.000Z'),
      sex: 'female',
      bloodType: 'O+',
      allergies: ['Penicillin'],
      chronicConditions: ['Hypothyroidism'],
      emergencyName: 'R. Sharma',
      emergencyPhone: '+91 98200 00000',
    },
    reports: [
      { file: 'sample-blood-report-abnormal.pdf', date: '2026-08-13', tags: ['comprehensive-panel', 'august-2026'] },
      { file: 'sample-lipid-profile-scan.png', date: '2026-08-20', tags: ['lipid-profile', 'scanned'] },
      { file: 'sample-blood-report-normal.pdf', date: '2026-09-02', tags: ['follow-up', 'september-2026'] },
    ],
    // Waiting for a decision, so the consent story can be shown from the first click.
    access: [
      {
        doctor: MENON,
        status: 'PENDING',
        askedBy: 'DOCTOR',
        purpose: 'Reviewing recent blood work ahead of a follow-up consultation.',
      },
    ],
    reminders: [
      { title: 'See Dr. Menon', notes: 'Take the September report.', dueInDays: 5 },
      { title: 'Repeat the cholesterol test', notes: 'Nothing to eat for 10 hours before.', dueInDays: 24 },
      { title: 'Collect the September report', dueInDays: -110, done: true },
    ],
    // Blood values from the September report.
    checks: [
      {
        kind: 'heart', date: '2026-09-05',
        answers: {
          age: 34, male: 0, chest_pain: 0, high_blood_pressure: 0, diabetes: 0, smoker: 0, family_history: 1, systolic: 118, pulse: 74,
          q_wave: 0, st_elevation: 0, t_inversion: 0, glucose: 88, triglycerides: 118, esr: null, wbc: 7.2,
        },
      },
      {
        kind: 'anxiety', date: '2026-11-28',
        answers: {
          dry_mouth: 1, breathing_difficulty: 0, trembling: 1, fear_of_panicking: 2, close_to_panic: 1, noticed_heartbeat: 2,
          scared_without_reason: 0,
        },
      },
    ],
  },
  {
    // Getting better: blood sugar coming under control.
    name: 'Rahul Deshmukh (Demo Patient)',
    email: 'rahul@healthbuddy.ai',
    role: Role.PATIENT,
    extra: {
      dateOfBirth: new Date('1979-03-08T00:00:00.000Z'),
      sex: 'male',
      bloodType: 'B+',
      allergies: [],
      chronicConditions: ['Type 2 diabetes'],
      emergencyName: 'S. Deshmukh',
      emergencyPhone: '+91 00000 00001',
    },
    reports: [
      { file: 'demo-people/Diabetes check Feb 2026.pdf', date: '2026-02-12', tags: ['diabetes'] },
      { file: 'demo-people/Diabetes check May 2026.pdf', date: '2026-05-14', tags: ['diabetes'] },
      { file: 'demo-people/Diabetes check Aug 2026.pdf', date: '2026-08-13', tags: ['diabetes'] },
      { file: 'demo-people/Full check-up Nov 2026.pdf', date: '2026-11-19', tags: ['diabetes', 'full-check-up'] },
    ],
    access: [
      {
        doctor: RAO, status: 'EXPIRED', askedBy: 'PATIENT', purpose: 'First diabetes visit.',
        from: '2026-02-13', ended: '2026-03-15', opened: ['Diabetes check Feb 2026.pdf'],
      },
      {
        doctor: RAO, status: 'APPROVED', askedBy: 'PATIENT', purpose: 'Diabetes follow-up.',
        from: '2026-11-20', opened: ['Full check-up Nov 2026.pdf', 'Diabetes check Aug 2026.pdf'],
      },
      {
        doctor: MENON, status: 'APPROVED', askedBy: 'DOCTOR', purpose: 'Yearly check-up.',
        from: '2026-11-23', opened: ['Full check-up Nov 2026.pdf'],
      },
    ],
    reminders: [
      { title: 'Eye check-up', notes: 'Yearly check because of diabetes.', dueInDays: 9 },
      { title: 'Repeat the HbA1c test', dueInDays: 52 },
      { title: 'Collect the November report', dueInDays: -37, done: true },
    ],
    // The first one is the reason for the blood test two days later.
    checks: [
      {
        kind: 'diabetes', date: '2026-02-10',
        answers: {
          age: 46, obesity: 1, urinates_often: 1, very_thirsty: 1, very_hungry: 1, sudden_weight_loss: 1, blurred_vision: 1, weakness: 1,
          partial_weakness: 0, thrush: 0, irritability: 0, muscle_stiffness: 0, hair_loss: 0,
        },
      },
      {
        kind: 'heart', date: '2026-11-21',
        answers: {
          age: 47, male: 1, chest_pain: 0, high_blood_pressure: 0, diabetes: 1, smoker: 0, family_history: 0, systolic: 128, pulse: 72,
          q_wave: 0, st_elevation: 0, t_inversion: 0, glucose: 108, triglycerides: 138, esr: null, wbc: 7.4,
        },
      },
    ],
  },
  {
    // Recovered: low haemoglobin back in range. One report is a phone photo.
    name: 'Priya Nair (Demo Patient)',
    email: 'priya@healthbuddy.ai',
    role: Role.PATIENT,
    extra: {
      dateOfBirth: new Date('1997-07-21T00:00:00.000Z'),
      sex: 'female',
      bloodType: 'A+',
      allergies: ['Sulfa drugs'],
      chronicConditions: ['Iron deficiency anaemia'],
      emergencyName: 'K. Nair',
      emergencyPhone: '+91 00000 00002',
    },
    reports: [
      { file: 'demo-people/Blood count Mar 2026.pdf', date: '2026-03-09', tags: ['blood-count'] },
      { file: 'demo-people/Blood count Apr 2026 (phone photo).jpg', date: '2026-04-20', tags: ['blood-count', 'photo'] },
      { file: 'demo-people/Blood count Jun 2026.pdf', date: '2026-06-15', tags: ['blood-count'] },
      { file: 'demo-people/Full check-up Sep 2026.pdf', date: '2026-09-21', tags: ['full-check-up'] },
    ],
    access: [
      {
        doctor: MENON, status: 'EXPIRED', askedBy: 'PATIENT', purpose: 'Feeling tired all the time.',
        from: '2026-03-10', ended: '2026-04-09', opened: ['Blood count Mar 2026.pdf'],
      },
      {
        doctor: SHEIKH, status: 'REJECTED', askedBy: 'DOCTOR', purpose: 'Looking at blood counts for a clinic survey.',
        from: '2026-06-17', ended: '2026-06-18',
      },
      {
        doctor: MENON, status: 'APPROVED', askedBy: 'PATIENT', purpose: 'Haemoglobin follow-up.',
        from: '2026-09-22', opened: ['Full check-up Sep 2026.pdf', 'Blood count Jun 2026.pdf'],
      },
    ],
    reminders: [{ title: 'Repeat the blood count', dueInDays: 30 }],
    // Before and after the low haemoglobin was treated.
    checks: [
      {
        kind: 'depression', date: '2026-03-08',
        answers: {
          no_positive_feeling: 1, no_initiative: 3, nothing_to_look_forward_to: 1, down_hearted: 2, no_enthusiasm: 2, not_worth_much: 1,
          life_meaningless: 0,
        },
      },
      {
        kind: 'depression', date: '2026-09-23',
        answers: {
          no_positive_feeling: 0, no_initiative: 1, nothing_to_look_forward_to: 0, down_hearted: 1, no_enthusiasm: 0, not_worth_much: 0,
          life_meaningless: 0,
        },
      },
    ],
  },
  {
    // Getting worse slowly: the trend a doctor should look at.
    name: 'Suresh Patil (Demo Patient)',
    email: 'suresh@healthbuddy.ai',
    role: Role.PATIENT,
    extra: {
      dateOfBirth: new Date('1958-01-30T00:00:00.000Z'),
      sex: 'male',
      bloodType: 'O-',
      allergies: ['Ibuprofen'],
      chronicConditions: ['High blood pressure'],
      emergencyName: 'V. Patil',
      emergencyPhone: '+91 00000 00003',
    },
    reports: [
      { file: 'demo-people/Kidney check Jul 2025.pdf', date: '2025-07-10', tags: ['kidney'] },
      { file: 'demo-people/Kidney check Dec 2025.pdf', date: '2025-12-11', tags: ['kidney'] },
      { file: 'demo-people/Kidney check May 2026.pdf', date: '2026-05-07', tags: ['kidney'] },
      { file: 'demo-people/Kidney check Nov 2026.pdf', date: '2026-11-12', tags: ['kidney'] },
    ],
    access: [
      {
        doctor: MENON, status: 'APPROVED', askedBy: 'PATIENT', purpose: 'The kidney result keeps going up.',
        from: '2026-11-13', opened: ['Kidney check Nov 2026.pdf', 'Kidney check May 2026.pdf'],
      },
      { doctor: SHEIKH, status: 'PENDING', askedBy: 'DOCTOR', purpose: 'Kidney review suggested by Dr. Menon.' },
    ],
    reminders: [
      { title: 'Repeat the creatinine test', dueInDays: -3 },
      { title: 'Visit the kidney clinic', notes: 'Bring all four reports.', dueInDays: 6 },
    ],
    // Blood values from the reports of the same month.
    checks: [
      {
        kind: 'kidney', date: '2026-05-10',
        answers: { sc: 1.6, hemo: 12.6, bgr: 110, al: 1, sg: 1.015, bp: 90, htn: 1, dm: 0, appet: 0, pe: 0 },
      },
      {
        kind: 'kidney', date: '2026-11-14',
        answers: { sc: 1.9, hemo: 11.9, bgr: 118, al: 2, sg: 1.01, bp: 90, htn: 1, dm: 0, appet: 0, pe: 1 },
      },
    ],
  },
  {
    // Settling: thyroid and cholesterol. One report is a scanned PDF.
    name: 'Meera Iyer (Demo Patient)',
    email: 'meera@healthbuddy.ai',
    role: Role.PATIENT,
    extra: {
      dateOfBirth: new Date('1972-10-02T00:00:00.000Z'),
      sex: 'female',
      bloodType: 'AB+',
      allergies: [],
      chronicConditions: ['Hypothyroidism'],
      emergencyName: 'A. Iyer',
      emergencyPhone: '+91 00000 00004',
    },
    reports: [
      { file: 'demo-people/Thyroid profile Jan 2026.pdf', date: '2026-01-22', tags: ['thyroid'] },
      { file: 'demo-people/Thyroid profile Apr 2026 (scanned).pdf', date: '2026-04-16', tags: ['thyroid', 'scanned'] },
      { file: 'demo-people/Thyroid profile Jul 2026.pdf', date: '2026-07-16', tags: ['thyroid'] },
    ],
    access: [
      {
        doctor: MENON, status: 'REVOKED', askedBy: 'PATIENT', purpose: 'Second opinion on the thyroid result.',
        from: '2026-04-17', ended: '2026-04-25', opened: ['Thyroid profile Apr 2026 (scanned).pdf'],
      },
      {
        doctor: RAO, status: 'APPROVED', askedBy: 'PATIENT', purpose: 'Thyroid follow-up.',
        from: '2026-07-17', opened: ['Thyroid profile Jul 2026.pdf'],
      },
    ],
    reminders: [{ title: 'Yearly thyroid test', dueInDays: 27 }],
    checks: [
      {
        kind: 'heart', date: '2026-07-18',
        answers: {
          age: 53, male: 0, chest_pain: 1, high_blood_pressure: 0, diabetes: 0, smoker: 0, family_history: 0, systolic: 124, pulse: 68,
          q_wave: 0, st_elevation: 0, t_inversion: 0, glucose: null, triglycerides: 138, esr: null, wbc: null,
        },
      },
    ],
  },
];
