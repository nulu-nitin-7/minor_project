/** The made-up report shown on the entry pages. Never real patient data. */
export interface SampleRow {
  test: string;
  value: string;
  unit: string;
  range: string;
  status: 'in' | 'high' | 'low';
  /** Where the value sits on the bar, and where the reference band starts and ends (0 to 1). */
  at: number;
  band: [number, number];
  plain: string;
}

export const SAMPLE_ROWS: SampleRow[] = [
  {
    test: 'Hemoglobin', value: '13.6', unit: 'g/dL', range: '12.0 to 15.0', status: 'in',
    at: 0.52, band: [0.22, 0.78],
    plain: 'The protein that carries oxygen in your blood. This value is inside the range.',
  },
  {
    test: 'HbA1c', value: '6.1', unit: '%', range: '4.0 to 5.6', status: 'high',
    at: 0.86, band: [0.2, 0.7],
    plain: 'Average blood sugar over about three months. This value is a little above the range.',
  },
  {
    test: 'LDL', value: '92', unit: 'mg/dL', range: 'below 100', status: 'in',
    at: 0.62, band: [0, 0.7],
    plain: 'One type of cholesterol. This value is inside the range.',
  },
  {
    test: 'TSH', value: '2.1', unit: 'mIU/L', range: '0.4 to 4.0', status: 'in',
    at: 0.5, band: [0.2, 0.8],
    plain: 'A hormone that tells the thyroid how hard to work. This value is inside the range.',
  },
];

export const STATUS_TEXT: Record<SampleRow['status'], string> = {
  in: 'In range',
  high: 'Above range',
  low: 'Below range',
};
