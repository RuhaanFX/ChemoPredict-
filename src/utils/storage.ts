import { AppState } from '../types';
import { createInitialSampleState, DEFAULT_PROTOCOL_CONFIG } from '../data/sampleData';

const STORAGE_KEY = 'chemopredict_state_v1';

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSampleState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !Array.isArray(parsed.patients) ||
      !Array.isArray(parsed.measurements) ||
      !parsed.config
    ) {
      return createInitialSampleState();
    }
    return {
      patients: parsed.patients,
      measurements: parsed.measurements,
      config: { ...DEFAULT_PROTOCOL_CONFIG, ...parsed.config },
      acknowledgedAlertIds: Array.isArray(parsed.acknowledgedAlertIds)
        ? parsed.acknowledgedAlertIds
        : [],
    };
  } catch {
    return createInitialSampleState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}
