import { AlertItem, Measurement, Patient, PatientSummary, ProtocolConfig } from '../types';

export function getEffectiveRanges(patient: Patient, config: ProtocolConfig) {
  const custom = patient.customLabRange;
  const rbcMin = typeof custom?.rbcMin === 'number' ? custom.rbcMin : config.rbcMin;
  const rbcMax = typeof custom?.rbcMax === 'number' ? custom.rbcMax : config.rbcMax;
  const wbcMin = typeof custom?.wbcMin === 'number' ? custom.wbcMin : config.wbcMin;
  const wbcMax = typeof custom?.wbcMax === 'number' ? custom.wbcMax : config.wbcMax;
  const isCustom =
    typeof custom?.rbcMin === 'number' ||
    typeof custom?.rbcMax === 'number' ||
    typeof custom?.wbcMin === 'number' ||
    typeof custom?.wbcMax === 'number';

  return { rbcMin, rbcMax, wbcMin, wbcMax, isCustom };
}

export function calculateWeightChangePct(weight: number, baselineWeight: number): number {
  if (!baselineWeight || baselineWeight <= 0) return 0;
  return ((weight - baselineWeight) / baselineWeight) * 100;
}

export function formatWeightChange(pct: number): string {
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export function sortMeasurementsAsc(list: Measurement[]): Measurement[] {
  return [...list].sort((a, b) => {
    const dateDiff = a.date.localeCompare(b.date);
    if (dateDiff !== 0) return dateDiff;
    return a.id.localeCompare(b.id);
  });
}

export function detectTrend(
  values: number[],
  minDrops: number
): 'increasing' | 'decreasing' | 'stable' | 'insufficient' {
  const requiredPoints = Math.max(2, Math.floor(minDrops));
  if (values.length < requiredPoints) return 'insufficient';

  const recent = values.slice(-requiredPoints);
  let allDecreasing = true;
  let allIncreasing = true;
  for (let i = 1; i < recent.length; i++) {
    if (recent[i] >= recent[i - 1]) allDecreasing = false;
    if (recent[i] <= recent[i - 1]) allIncreasing = false;
  }

  if (allDecreasing) return 'decreasing';
  if (allIncreasing) return 'increasing';
  return 'stable';
}

export function evaluatePatientAlerts(
  patient: Patient,
  patientMeasurements: Measurement[],
  config: ProtocolConfig
): AlertItem[] {
  const sorted = sortMeasurementsAsc(patientMeasurements);
  const ranges = getEffectiveRanges(patient, config);
  const alerts: AlertItem[] = [];
  const minDrops = Math.max(2, Math.floor(config.trendMinDrops));

  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;
    const weightPct = calculateWeightChangePct(m.weight, patient.baselineWeight);

    // 1. Temperature rules (per configured oncology-team fever protocol)
    if (m.temperature >= config.feverSingleThreshold) {
      alerts.push({
        id: `${patient.id}-${m.id}-fever_single`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'Temperature',
        type: 'fever_single',
        severity: 'review',
        valueDisplay: `${m.temperature.toFixed(1)} °C`,
        referenceDisplay: `Protocol threshold: ≥ ${config.feverSingleThreshold.toFixed(1)} °C`,
        previousValueDisplay: prev ? `${prev.temperature.toFixed(1)} °C` : undefined,
        title: 'Elevated temperature per protocol',
        message: `Recorded body temperature of ${m.temperature.toFixed(1)} °C meets or exceeds the configured single-reading review threshold (${config.feverSingleThreshold.toFixed(1)} °C).`,
        recommendation:
          'Contact the oncology healthcare team promptly for guidance according to the active fever protocol. This alert does not diagnose a cause.',
      });
    } else if (
      m.temperature >= config.feverSustainedThreshold &&
      prev &&
      prev.temperature >= config.feverSustainedThreshold
    ) {
      alerts.push({
        id: `${patient.id}-${m.id}-fever_sustained`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'Temperature',
        type: 'fever_sustained',
        severity: 'review',
        valueDisplay: `${m.temperature.toFixed(1)} °C`,
        referenceDisplay: `Consecutive ≥ ${config.feverSustainedThreshold.toFixed(1)} °C`,
        previousValueDisplay: `${prev.temperature.toFixed(1)} °C`,
        title: 'Repeated elevated temperature',
        message: `Two consecutive readings (${prev.temperature.toFixed(1)} °C on ${prev.date}, then ${m.temperature.toFixed(1)} °C on ${m.date}) reached the configured sustained threshold (${config.feverSustainedThreshold.toFixed(1)} °C).`,
        recommendation:
          'Notify the oncology care team to review temperature readings per clinic protocol.',
      });
    }

    // 2. Weight change from baseline
    if (weightPct <= -Math.abs(config.weightLossWarnPct)) {
      alerts.push({
        id: `${patient.id}-${m.id}-weight_loss`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'Weight',
        type: 'weight_loss',
        severity: 'monitor',
        valueDisplay: `${m.weight.toFixed(1)} kg (${formatWeightChange(weightPct)})`,
        referenceDisplay: `Baseline ${patient.baselineWeight.toFixed(1)} kg · limit −${config.weightLossWarnPct.toFixed(1)}%`,
        previousValueDisplay: prev ? `${prev.weight.toFixed(1)} kg` : undefined,
        title: 'Weight decrease from baseline',
        message: `Body weight is ${Math.abs(weightPct).toFixed(1)}% below baseline (${patient.baselineWeight.toFixed(1)} kg to ${m.weight.toFixed(1)} kg), exceeding the configured ${config.weightLossWarnPct.toFixed(1)}% review limit.`,
        recommendation:
          'Share this trend with the oncology healthcare team at the next review or earlier if accompanied by other concerns.',
      });
    } else if (weightPct >= Math.abs(config.weightGainWarnPct)) {
      alerts.push({
        id: `${patient.id}-${m.id}-weight_gain`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'Weight',
        type: 'weight_gain',
        severity: 'monitor',
        valueDisplay: `${m.weight.toFixed(1)} kg (${formatWeightChange(weightPct)})`,
        referenceDisplay: `Baseline ${patient.baselineWeight.toFixed(1)} kg · limit +${config.weightGainWarnPct.toFixed(1)}%`,
        previousValueDisplay: prev ? `${prev.weight.toFixed(1)} kg` : undefined,
        title: 'Weight increase from baseline',
        message: `Body weight is ${weightPct.toFixed(1)}% above baseline (${patient.baselineWeight.toFixed(1)} kg to ${m.weight.toFixed(1)} kg), exceeding the configured ${config.weightGainWarnPct.toFixed(1)}% review limit.`,
        recommendation:
          'Flag for healthcare team review to verify measurement consistency and clinical relevance.',
      });
    }

    // 3. RBC outside configured reference range
    if (m.rbc < ranges.rbcMin || m.rbc > ranges.rbcMax) {
      const direction = m.rbc < ranges.rbcMin ? 'below' : 'above';
      alerts.push({
        id: `${patient.id}-${m.id}-rbc_out_of_range`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'RBC',
        type: 'rbc_out_of_range',
        severity: 'review',
        valueDisplay: `${m.rbc.toFixed(2)} ×10⁶/µL`,
        referenceDisplay: `Configured range: ${ranges.rbcMin.toFixed(2)}–${ranges.rbcMax.toFixed(2)}`,
        previousValueDisplay: prev ? `${prev.rbc.toFixed(2)} ×10⁶/µL` : undefined,
        title: `RBC ${direction} configured range`,
        message: `Red blood cell reading (${m.rbc.toFixed(2)} ×10⁶/µL) falls ${direction} the configured laboratory reference range (${ranges.rbcMin.toFixed(2)}–${ranges.rbcMax.toFixed(2)} ×10⁶/µL).`,
        recommendation:
          'Requires professional medical review with the ordering laboratory report. This application does not interpret or diagnose blood count conditions.',
      });
    }

    // 4. WBC outside configured reference range
    if (m.wbc < ranges.wbcMin || m.wbc > ranges.wbcMax) {
      const direction = m.wbc < ranges.wbcMin ? 'below' : 'above';
      alerts.push({
        id: `${patient.id}-${m.id}-wbc_out_of_range`,
        patientId: patient.id,
        patientName: patient.name,
        measurementId: m.id,
        date: m.date,
        parameter: 'WBC',
        type: 'wbc_out_of_range',
        severity: 'review',
        valueDisplay: `${m.wbc.toFixed(2)} ×10³/µL`,
        referenceDisplay: `Configured range: ${ranges.wbcMin.toFixed(2)}–${ranges.wbcMax.toFixed(2)}`,
        previousValueDisplay: prev ? `${prev.wbc.toFixed(2)} ×10³/µL` : undefined,
        title: `WBC ${direction} configured range`,
        message: `White blood cell reading (${m.wbc.toFixed(2)} ×10³/µL) falls ${direction} the configured laboratory reference range (${ranges.wbcMin.toFixed(2)}–${ranges.wbcMax.toFixed(2)} ×10³/µL).`,
        recommendation:
          'Submit for clinician review alongside full laboratory results. Contact the oncology team promptly if fever protocol thresholds are also met.',
      });
    }

    // 5. Decreasing RBC trend across consecutive readings
    if (i >= minDrops - 1) {
      const windowSlice = sorted.slice(i - minDrops + 1, i + 1);
      const rbcValues = windowSlice.map((x) => x.rbc);
      if (detectTrend(rbcValues, minDrops) === 'decreasing') {
        const startVal = rbcValues[0];
        const endVal = rbcValues[rbcValues.length - 1];
        alerts.push({
          id: `${patient.id}-${m.id}-rbc_decreasing_trend`,
          patientId: patient.id,
          patientName: patient.name,
          measurementId: m.id,
          date: m.date,
          parameter: 'RBC',
          type: 'rbc_decreasing_trend',
          severity: 'monitor',
          valueDisplay: `${startVal.toFixed(2)} → ${endVal.toFixed(2)}`,
          referenceDisplay: `${minDrops} consecutive decreases`,
          previousValueDisplay: prev ? `${prev.rbc.toFixed(2)} ×10⁶/µL` : undefined,
          title: 'Decreasing RBC trend observed',
          message: `RBC count decreased across ${minDrops} consecutive recorded dates (${windowSlice[0].date} to ${m.date}), moving from ${startVal.toFixed(2)} to ${endVal.toFixed(2)} ×10⁶/µL.`,
          recommendation:
            'Bring this downward trend to the attention of the oncology healthcare team for professional assessment.',
        });
      }

      // 6. Decreasing WBC trend across consecutive readings
      const wbcValues = windowSlice.map((x) => x.wbc);
      if (detectTrend(wbcValues, minDrops) === 'decreasing') {
        const startVal = wbcValues[0];
        const endVal = wbcValues[wbcValues.length - 1];
        alerts.push({
          id: `${patient.id}-${m.id}-wbc_decreasing_trend`,
          patientId: patient.id,
          patientName: patient.name,
          measurementId: m.id,
          date: m.date,
          parameter: 'WBC',
          type: 'wbc_decreasing_trend',
          severity: 'monitor',
          valueDisplay: `${startVal.toFixed(2)} → ${endVal.toFixed(2)}`,
          referenceDisplay: `${minDrops} consecutive decreases`,
          previousValueDisplay: prev ? `${prev.wbc.toFixed(2)} ×10³/µL` : undefined,
          title: 'Decreasing WBC trend observed',
          message: `WBC count decreased across ${minDrops} consecutive recorded dates (${windowSlice[0].date} to ${m.date}), moving from ${startVal.toFixed(2)} to ${endVal.toFixed(2)} ×10³/µL.`,
          recommendation:
            'Flag for clinician review during routine monitoring and pair with temperature tracking per clinic protocol.',
        });
      }
    }
  }

  return alerts.sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date);
    if (dateDiff !== 0) return dateDiff;
    if (a.severity !== b.severity) return a.severity === 'review' ? -1 : 1;
    return a.parameter.localeCompare(b.parameter);
  });
}

export function buildPatientSummaries(
  patients: Patient[],
  measurements: Measurement[],
  config: ProtocolConfig,
  acknowledgedAlertIds: string[]
): PatientSummary[] {
  const ackSet = new Set(acknowledgedAlertIds);

  return patients.map((patient) => {
    const pMeasurements = sortMeasurementsAsc(
      measurements.filter((m) => m.patientId === patient.id)
    );
    const latest = pMeasurements.length > 0 ? pMeasurements[pMeasurements.length - 1] : null;
    const previous = pMeasurements.length > 1 ? pMeasurements[pMeasurements.length - 2] : null;
    const weightChangePct = latest
      ? calculateWeightChangePct(latest.weight, patient.baselineWeight)
      : null;
    const weightDeltaFromPrevKg =
      latest && previous ? latest.weight - previous.weight : null;

    const allAlerts = evaluatePatientAlerts(patient, pMeasurements, config);
    const activeAlerts = allAlerts.filter((a) => !ackSet.has(a.id));

    return {
      patient,
      measurements: pMeasurements,
      latest,
      previous,
      weightChangePct,
      weightDeltaFromPrevKg,
      effectiveRanges: getEffectiveRanges(patient, config),
      rbcTrend: detectTrend(
        pMeasurements.map((m) => m.rbc),
        config.trendMinDrops
      ),
      wbcTrend: detectTrend(
        pMeasurements.map((m) => m.wbc),
        config.trendMinDrops
      ),
      activeAlerts,
      allAlerts,
    };
  });
}

export function getMeasurementFlagStatus(
  m: Measurement,
  patient: Patient,
  config: ProtocolConfig
): {
  tempFlag: 'protocol' | 'elevated' | 'within';
  weightFlag: 'loss' | 'gain' | 'within';
  rbcFlag: 'low' | 'high' | 'within';
  wbcFlag: 'low' | 'high' | 'within';
  hasAnyFlag: boolean;
} {
  const ranges = getEffectiveRanges(patient, config);
  const pct = calculateWeightChangePct(m.weight, patient.baselineWeight);

  const tempFlag =
    m.temperature >= config.feverSingleThreshold
      ? 'protocol'
      : m.temperature >= config.feverSustainedThreshold
      ? 'elevated'
      : 'within';

  const weightFlag =
    pct <= -Math.abs(config.weightLossWarnPct)
      ? 'loss'
      : pct >= Math.abs(config.weightGainWarnPct)
      ? 'gain'
      : 'within';

  const rbcFlag = m.rbc < ranges.rbcMin ? 'low' : m.rbc > ranges.rbcMax ? 'high' : 'within';
  const wbcFlag = m.wbc < ranges.wbcMin ? 'low' : m.wbc > ranges.wbcMax ? 'high' : 'within';

  const hasAnyFlag =
    tempFlag !== 'within' || weightFlag !== 'within' || rbcFlag !== 'within' || wbcFlag !== 'within';

  return { tempFlag, weightFlag, rbcFlag, wbcFlag, hasAnyFlag };
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateAxis(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
