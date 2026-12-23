export type PageId = 'dashboard' | 'patients' | 'entry' | 'analysis' | 'reports';

export interface CustomLabRange {
  rbcMin?: number;
  rbcMax?: number;
  wbcMin?: number;
  wbcMax?: number;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  baselineWeight: number;
  enrolledDate: string; // YYYY-MM-DD
  notes?: string;
  customLabRange?: CustomLabRange;
}

export interface Measurement {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  temperature: number; // °C
  weight: number; // kg
  rbc: number; // x10^6 / uL
  wbc: number; // x10^3 / uL
}

export interface ProtocolConfig {
  protocolLabel: string;
  labSourceNote: string;
  rbcMin: number;
  rbcMax: number;
  wbcMin: number;
  wbcMax: number;
  feverSingleThreshold: number; // °C - immediate review threshold per clinic protocol
  feverSustainedThreshold: number; // °C - repeated elevation threshold per clinic protocol
  weightLossWarnPct: number; // % below baseline (positive number, e.g., 5 means -5%)
  weightGainWarnPct: number; // % above baseline (positive number, e.g., 5 means +5%)
  trendMinDrops: number; // consecutive decreasing readings to flag a trend
}

export type AlertSeverity = 'review' | 'monitor';
export type AlertParameter = 'Temperature' | 'Weight' | 'RBC' | 'WBC';
export type AlertType =
  | 'fever_single'
  | 'fever_sustained'
  | 'weight_loss'
  | 'weight_gain'
  | 'rbc_out_of_range'
  | 'wbc_out_of_range'
  | 'rbc_decreasing_trend'
  | 'wbc_decreasing_trend';

export interface AlertItem {
  id: string;
  patientId: string;
  patientName: string;
  measurementId: string;
  date: string;
  parameter: AlertParameter;
  type: AlertType;
  severity: AlertSeverity;
  valueDisplay: string;
  referenceDisplay: string;
  previousValueDisplay?: string;
  title: string;
  message: string;
  recommendation: string;
}

export interface PatientSummary {
  patient: Patient;
  measurements: Measurement[]; // sorted ascending by date
  latest: Measurement | null;
  previous: Measurement | null;
  weightChangePct: number | null;
  weightDeltaFromPrevKg: number | null;
  effectiveRanges: {
    rbcMin: number;
    rbcMax: number;
    wbcMin: number;
    wbcMax: number;
    isCustom: boolean;
  };
  rbcTrend: 'increasing' | 'decreasing' | 'stable' | 'insufficient';
  wbcTrend: 'increasing' | 'decreasing' | 'stable' | 'insufficient';
  activeAlerts: AlertItem[];
  allAlerts: AlertItem[];
}

export interface AppState {
  patients: Patient[];
  measurements: Measurement[];
  config: ProtocolConfig;
  acknowledgedAlertIds: string[];
}
