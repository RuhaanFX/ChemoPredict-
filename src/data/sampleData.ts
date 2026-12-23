import { AppState, Measurement, Patient, ProtocolConfig } from '../types';

export const DEFAULT_PROTOCOL_CONFIG: ProtocolConfig = {
  protocolLabel: 'Sample Oncology Clinic Protocol (Editable)',
  labSourceNote:
    'Placeholder reference intervals entered for educational demonstration. Replace with the patient laboratory report intervals and oncology team rules before real-world use.',
  rbcMin: 4.2,
  rbcMax: 5.9,
  wbcMin: 4.0,
  wbcMax: 11.0,
  feverSingleThreshold: 38.0,
  feverSustainedThreshold: 37.5,
  weightLossWarnPct: 5.0,
  weightGainWarnPct: 5.0,
  trendMinDrops: 3,
};

export const SAMPLE_PATIENTS: Patient[] = [
  {
    id: 'PT-101',
    name: 'Elena Vasquez',
    age: 54,
    baselineWeight: 68.0,
    enrolledDate: '2026-10-12',
    notes: 'Scheduled bi-weekly lab panel monitoring. Fictional sample record.',
  },
  {
    id: 'PT-102',
    name: 'Marcus Osei',
    age: 62,
    baselineWeight: 82.5,
    enrolledDate: '2026-10-18',
    notes: 'Routine outpatient monitoring log. Fictional sample record.',
  },
  {
    id: 'PT-103',
    name: 'Priya Nair',
    age: 47,
    baselineWeight: 59.0,
    enrolledDate: '2026-10-25',
    notes: 'Custom RBC reference range set from sample lab sheet.',
    customLabRange: {
      rbcMin: 3.9,
      rbcMax: 5.2,
    },
  },
  {
    id: 'PT-104',
    name: 'Daniel Kowalski',
    age: 68,
    baselineWeight: 76.0,
    enrolledDate: '2026-11-02',
    notes: 'Weekly weight and temperature review. Fictional sample record.',
  },
  {
    id: 'PT-105',
    name: 'Hannah Sato',
    age: 39,
    baselineWeight: 61.5,
    enrolledDate: '2026-11-08',
    notes: 'Baseline parameters steady during demonstration period.',
  },
];

export const SAMPLE_MEASUREMENTS: Measurement[] = [
  // PT-101: Elevated temperature on latest reading + decreasing WBC trend
  { id: 'M-101-1', patientId: 'PT-101', date: '2026-10-20', temperature: 36.7, weight: 67.8, rbc: 4.6, wbc: 6.8 },
  { id: 'M-101-2', patientId: 'PT-101', date: '2026-10-30', temperature: 36.8, weight: 67.4, rbc: 4.5, wbc: 6.1 },
  { id: 'M-101-3', patientId: 'PT-101', date: '2026-11-10', temperature: 37.0, weight: 67.0, rbc: 4.4, wbc: 5.2 },
  { id: 'M-101-4', patientId: 'PT-101', date: '2026-11-21', temperature: 37.3, weight: 66.6, rbc: 4.3, wbc: 4.5 },
  { id: 'M-101-5', patientId: 'PT-101', date: '2026-12-03', temperature: 37.6, weight: 66.2, rbc: 4.2, wbc: 3.9 },
  { id: 'M-101-6', patientId: 'PT-101', date: '2026-12-16', temperature: 38.2, weight: 65.9, rbc: 4.1, wbc: 3.4 },

  // PT-102: Notable weight loss > 5% from baseline (82.5 -> 77.6 = -5.9%)
  { id: 'M-102-1', patientId: 'PT-102', date: '2026-10-24', temperature: 36.6, weight: 82.1, rbc: 4.9, wbc: 7.4 },
  { id: 'M-102-2', patientId: 'PT-102', date: '2026-11-04', temperature: 36.7, weight: 81.2, rbc: 4.8, wbc: 7.0 },
  { id: 'M-102-3', patientId: 'PT-102', date: '2026-11-15', temperature: 36.9, weight: 80.1, rbc: 4.7, wbc: 6.5 },
  { id: 'M-102-4', patientId: 'PT-102', date: '2026-11-26', temperature: 36.8, weight: 79.0, rbc: 4.6, wbc: 6.2 },
  { id: 'M-102-5', patientId: 'PT-102', date: '2026-12-07', temperature: 36.7, weight: 78.2, rbc: 4.5, wbc: 6.0 },
  { id: 'M-102-6', patientId: 'PT-102', date: '2026-12-18', temperature: 36.9, weight: 77.6, rbc: 4.4, wbc: 5.9 },

  // PT-103: Decreasing RBC trend (custom min 3.9), latest below custom range
  { id: 'M-103-1', patientId: 'PT-103', date: '2026-10-29', temperature: 36.5, weight: 58.9, rbc: 4.5, wbc: 6.2 },
  { id: 'M-103-2', patientId: 'PT-103', date: '2026-11-09', temperature: 36.6, weight: 58.6, rbc: 4.3, wbc: 5.8 },
  { id: 'M-103-3', patientId: 'PT-103', date: '2026-11-20', temperature: 36.7, weight: 58.2, rbc: 4.1, wbc: 5.6 },
  { id: 'M-103-4', patientId: 'PT-103', date: '2026-12-01', temperature: 36.6, weight: 57.9, rbc: 3.9, wbc: 5.3 },
  { id: 'M-103-5', patientId: 'PT-103', date: '2026-12-14', temperature: 36.8, weight: 57.8, rbc: 3.7, wbc: 5.1 },

  // PT-104: Repeated mild elevated temperature (meets sustained protocol rule 37.5°C x2) + weight stable
  { id: 'M-104-1', patientId: 'PT-104', date: '2026-11-05', temperature: 36.7, weight: 75.8, rbc: 4.7, wbc: 7.2 },
  { id: 'M-104-2', patientId: 'PT-104', date: '2026-11-16', temperature: 36.8, weight: 75.4, rbc: 4.6, wbc: 6.9 },
  { id: 'M-104-3', patientId: 'PT-104', date: '2026-11-27', temperature: 37.1, weight: 75.0, rbc: 4.5, wbc: 6.4 },
  { id: 'M-104-4', patientId: 'PT-104', date: '2026-12-08', temperature: 37.6, weight: 74.9, rbc: 4.4, wbc: 5.9 },
  { id: 'M-104-5', patientId: 'PT-104', date: '2026-12-19', temperature: 37.7, weight: 74.7, rbc: 4.5, wbc: 6.1 },

  // PT-105: All values comfortably inside configured reference ranges
  { id: 'M-105-1', patientId: 'PT-105', date: '2026-11-12', temperature: 36.6, weight: 61.5, rbc: 4.7, wbc: 6.9 },
  { id: 'M-105-2', patientId: 'PT-105', date: '2026-11-22', temperature: 36.5, weight: 61.2, rbc: 4.6, wbc: 6.6 },
  { id: 'M-105-3', patientId: 'PT-105', date: '2026-12-03', temperature: 36.7, weight: 61.4, rbc: 4.7, wbc: 6.8 },
  { id: 'M-105-4', patientId: 'PT-105', date: '2026-12-15', temperature: 36.6, weight: 61.1, rbc: 4.8, wbc: 7.0 },
];

export function createInitialSampleState(): AppState {
  return {
    patients: SAMPLE_PATIENTS.map((p) => ({
      ...p,
      customLabRange: p.customLabRange ? { ...p.customLabRange } : undefined,
    })),
    measurements: SAMPLE_MEASUREMENTS.map((m) => ({ ...m })),
    config: { ...DEFAULT_PROTOCOL_CONFIG },
    acknowledgedAlertIds: [],
  };
}
