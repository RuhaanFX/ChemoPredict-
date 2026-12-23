import * as XLSX from 'xlsx';
import { AppState, Measurement, Patient, ProtocolConfig } from '../types';
import { calculateWeightChangePct } from './analysis';

function normalizeDate(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return null;
    const yyyy = String(parsed.y).padStart(4, '0');
    const mm = String(parsed.m).padStart(2, '0');
    const dd = String(parsed.d).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dateObj = new Date(raw);
  if (Number.isNaN(dateObj.getTime())) return null;
  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function exportFullWorkbook(state: AppState, filename = 'CHEMOPREDICT_Records.xlsx') {
  const wb = XLSX.utils.book_new();

  const patientRows = state.patients.map((p) => ({
    'Patient ID': p.id,
    Name: p.name,
    Age: p.age,
    'Baseline Weight (kg)': p.baselineWeight,
    'Enrolled Date': p.enrolledDate,
    'Custom RBC Min': p.customLabRange?.rbcMin ?? '',
    'Custom RBC Max': p.customLabRange?.rbcMax ?? '',
    'Custom WBC Min': p.customLabRange?.wbcMin ?? '',
    'Custom WBC Max': p.customLabRange?.wbcMax ?? '',
    Notes: p.notes ?? '',
  }));

  const patientMap = new Map(state.patients.map((p) => [p.id, p]));
  const measurementRows = [...state.measurements]
    .sort((a, b) => a.patientId.localeCompare(b.patientId) || a.date.localeCompare(b.date))
    .map((m) => {
      const patient = patientMap.get(m.patientId);
      const pct = patient ? calculateWeightChangePct(m.weight, patient.baselineWeight) : 0;
      return {
        'Record ID': m.id,
        'Patient ID': m.patientId,
        'Patient Name': patient?.name ?? '',
        Date: m.date,
        'Temperature (C)': m.temperature,
        'Weight (kg)': m.weight,
        'Weight Change (%)': Number(pct.toFixed(2)),
        'RBC (x10^6/uL)': m.rbc,
        'WBC (x10^3/uL)': m.wbc,
      };
    });

  const configRows = [
    { Setting: 'Protocol Label', Value: state.config.protocolLabel },
    { Setting: 'Lab Source Note', Value: state.config.labSourceNote },
    { Setting: 'RBC Min (x10^6/uL)', Value: state.config.rbcMin },
    { Setting: 'RBC Max (x10^6/uL)', Value: state.config.rbcMax },
    { Setting: 'WBC Min (x10^3/uL)', Value: state.config.wbcMin },
    { Setting: 'WBC Max (x10^3/uL)', Value: state.config.wbcMax },
    { Setting: 'Fever Single Threshold (C)', Value: state.config.feverSingleThreshold },
    { Setting: 'Fever Sustained Threshold (C)', Value: state.config.feverSustainedThreshold },
    { Setting: 'Weight Loss Warning (%)', Value: state.config.weightLossWarnPct },
    { Setting: 'Weight Gain Warning (%)', Value: state.config.weightGainWarnPct },
    { Setting: 'Decreasing Trend Consecutive Count', Value: state.config.trendMinDrops },
  ];

  const patientsSheet = XLSX.utils.json_to_sheet(patientRows);
  const measurementsSheet = XLSX.utils.json_to_sheet(measurementRows);
  const configSheet = XLSX.utils.json_to_sheet(configRows);

  patientsSheet['!cols'] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 8 },
    { wch: 20 },
    { wch: 14 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 40 },
  ];
  measurementsSheet['!cols'] = [
    { wch: 14 },
    { wch: 12 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 13 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
  ];
  configSheet['!cols'] = [{ wch: 36 }, { wch: 64 }];

  XLSX.utils.book_append_sheet(wb, patientsSheet, 'Patients');
  XLSX.utils.book_append_sheet(wb, measurementsSheet, 'Measurements');
  XLSX.utils.book_append_sheet(wb, configSheet, 'Protocol_Config');

  XLSX.writeFile(wb, filename);
}

export function exportPatientWorkbook(
  patient: Patient,
  measurements: Measurement[],
  config: ProtocolConfig
) {
  const wb = XLSX.utils.book_new();
  const sorted = [...measurements].sort((a, b) => a.date.localeCompare(b.date));

  const patientRows = [
    {
      'Patient ID': patient.id,
      Name: patient.name,
      Age: patient.age,
      'Baseline Weight (kg)': patient.baselineWeight,
      'Enrolled Date': patient.enrolledDate,
      'RBC Reference Range': `${patient.customLabRange?.rbcMin ?? config.rbcMin} - ${patient.customLabRange?.rbcMax ?? config.rbcMax}`,
      'WBC Reference Range': `${patient.customLabRange?.wbcMin ?? config.wbcMin} - ${patient.customLabRange?.wbcMax ?? config.wbcMax}`,
      Notes: patient.notes ?? '',
    },
  ];

  const measurementRows = sorted.map((m) => ({
    'Record ID': m.id,
    'Patient ID': m.patientId,
    Date: m.date,
    'Temperature (C)': m.temperature,
    'Weight (kg)': m.weight,
    'Weight Change (%)': Number(calculateWeightChangePct(m.weight, patient.baselineWeight).toFixed(2)),
    'RBC (x10^6/uL)': m.rbc,
    'WBC (x10^3/uL)': m.wbc,
  }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(patientRows), 'Patient');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(measurementRows), 'Measurements');

  const safeId = patient.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `CHEMOPREDICT_${safeId}_Report.xlsx`);
}

export function downloadImportTemplate() {
  const wb = XLSX.utils.book_new();

  const patientTemplate = [
    {
      'Patient ID': 'PT-201',
      Name: 'Sample Patient',
      Age: 52,
      'Baseline Weight (kg)': 70.0,
      'Enrolled Date': '2026-12-01',
      'Custom RBC Min': '',
      'Custom RBC Max': '',
      'Custom WBC Min': '',
      'Custom WBC Max': '',
      Notes: 'Optional notes',
    },
  ];

  const measurementTemplate = [
    {
      'Record ID': 'M-201-1',
      'Patient ID': 'PT-201',
      Date: '2026-12-10',
      'Temperature (C)': 36.7,
      'Weight (kg)': 69.5,
      'RBC (x10^6/uL)': 4.6,
      'WBC (x10^3/uL)': 6.4,
    },
  ];

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(patientTemplate), 'Patients');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(measurementTemplate),
    'Measurements'
  );
  XLSX.writeFile(wb, 'CHEMOPREDICT_Import_Template.xlsx');
}

export interface ImportResult {
  patients: Patient[];
  measurements: Measurement[];
  importedPatientsCount: number;
  importedMeasurementsCount: number;
  skippedRowsCount: number;
  warnings: string[];
}

export async function parseExcelWorkbook(file: File): Promise<ImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const warnings: string[] = [];
  let skippedRowsCount = 0;
  const patients: Patient[] = [];
  const measurements: Measurement[] = [];

  const patientsSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('patient'));
  if (patientsSheetName) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[patientsSheetName]);
    for (const row of rawRows) {
      const id = String(row['Patient ID'] ?? row['id'] ?? row['ID'] ?? '').trim();
      const name = String(row['Name'] ?? row['Patient Name'] ?? row['name'] ?? '').trim();
      const age = toFiniteNumber(row['Age'] ?? row['age']);
      const baselineWeight = toFiniteNumber(
        row['Baseline Weight (kg)'] ?? row['Baseline Weight'] ?? row['baselineWeight']
      );
      const enrolledDate =
        normalizeDate(row['Enrolled Date'] ?? row['enrolledDate']) ??
        new Date().toISOString().slice(0, 10);

      if (!id || !name || age === null || age <= 0 || baselineWeight === null || baselineWeight <= 0) {
        skippedRowsCount++;
        continue;
      }

      const rbcMin = toFiniteNumber(row['Custom RBC Min']);
      const rbcMax = toFiniteNumber(row['Custom RBC Max']);
      const wbcMin = toFiniteNumber(row['Custom WBC Min']);
      const wbcMax = toFiniteNumber(row['Custom WBC Max']);
      const hasCustom =
        rbcMin !== null || rbcMax !== null || wbcMin !== null || wbcMax !== null;

      patients.push({
        id,
        name,
        age: Math.round(age),
        baselineWeight: Number(baselineWeight.toFixed(1)),
        enrolledDate,
        notes: row['Notes'] ? String(row['Notes']).trim() : undefined,
        customLabRange: hasCustom
          ? {
              rbcMin: rbcMin ?? undefined,
              rbcMax: rbcMax ?? undefined,
              wbcMin: wbcMin ?? undefined,
              wbcMax: wbcMax ?? undefined,
            }
          : undefined,
      });
    }
  } else {
    warnings.push('No "Patients" sheet found in the uploaded workbook.');
  }

  const measurementsSheetName = wb.SheetNames.find(
    (n) => n.toLowerCase().includes('measurement') || n.toLowerCase().includes('record')
  );
  if (measurementsSheetName) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[measurementsSheetName]
    );
    rawRows.forEach((row, index) => {
      const patientId = String(row['Patient ID'] ?? row['patientId'] ?? '').trim();
      const date = normalizeDate(row['Date'] ?? row['date']);
      const temperature = toFiniteNumber(
        row['Temperature (C)'] ?? row['Temperature'] ?? row['temperature']
      );
      const weight = toFiniteNumber(row['Weight (kg)'] ?? row['Weight'] ?? row['weight']);
      const rbc = toFiniteNumber(row['RBC (x10^6/uL)'] ?? row['RBC'] ?? row['rbc']);
      const wbc = toFiniteNumber(row['WBC (x10^3/uL)'] ?? row['WBC'] ?? row['wbc']);

      if (
        !patientId ||
        !date ||
        temperature === null ||
        temperature < 30 ||
        temperature > 45 ||
        weight === null ||
        weight <= 0 ||
        rbc === null ||
        rbc <= 0 ||
        wbc === null ||
        wbc <= 0
      ) {
        skippedRowsCount++;
        return;
      }

      const id =
        String(row['Record ID'] ?? row['id'] ?? '').trim() ||
        `IMP-${patientId}-${date}-${index + 1}`;

      measurements.push({
        id,
        patientId,
        date,
        temperature: Number(temperature.toFixed(1)),
        weight: Number(weight.toFixed(1)),
        rbc: Number(rbc.toFixed(2)),
        wbc: Number(wbc.toFixed(2)),
      });
    });
  } else {
    warnings.push('No "Measurements" sheet found in the uploaded workbook.');
  }

  return {
    patients,
    measurements,
    importedPatientsCount: patients.length,
    importedMeasurementsCount: measurements.length,
    skippedRowsCount,
    warnings,
  };
}
