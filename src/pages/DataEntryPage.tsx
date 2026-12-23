import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Save, Trash2, ArrowRight } from 'lucide-react';
import { Measurement, PageId, PatientSummary, ProtocolConfig } from '../types';
import {
  calculateWeightChangePct,
  formatDateShort,
  formatWeightChange,
  getMeasurementFlagStatus,
} from '../utils/analysis';
import { FlagText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface DataEntryPageProps {
  summaries: PatientSummary[];
  selectedPatientId: string;
  onSelectPatient: (id: string) => void;
  config: ProtocolConfig;
  onSaveMeasurement: (measurement: Measurement, isEdit: boolean) => void;
  onDeleteMeasurement: (id: string) => void;
  onNavigate: (page: PageId) => void;
}

export const DataEntryPage: React.FC<DataEntryPageProps> = ({
  summaries,
  selectedPatientId,
  onSelectPatient,
  config,
  onSaveMeasurement,
  onDeleteMeasurement,
  onNavigate,
}) => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [temperature, setTemperature] = useState('');
  const [weight, setWeight] = useState('');
  const [rbc, setRbc] = useState('');
  const [wbc, setWbc] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Measurement | null>(null);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.patient.id === selectedPatientId) ?? summaries[0] ?? null,
    [summaries, selectedPatientId]
  );

  useEffect(() => {
    setEditingId(null);
    setErrors({});
  }, [selectedPatientId]);

  // Live preview calculations against baseline, previous record, and configured protocol
  const preview = useMemo(() => {
    if (!selectedSummary) return null;
    const tempVal = Number(temperature);
    const weightVal = Number(weight);
    const rbcVal = Number(rbc);
    const wbcVal = Number(wbc);

    const hasTemp = temperature.trim() !== '' && Number.isFinite(tempVal);
    const hasWeight = weight.trim() !== '' && Number.isFinite(weightVal) && weightVal > 0;
    const hasRbc = rbc.trim() !== '' && Number.isFinite(rbcVal) && rbcVal > 0;
    const hasWbc = wbc.trim() !== '' && Number.isFinite(wbcVal) && wbcVal > 0;

    const weightPct = hasWeight
      ? calculateWeightChangePct(weightVal, selectedSummary.patient.baselineWeight)
      : null;

    const ranges = selectedSummary.effectiveRanges;
    const prev = selectedSummary.latest;

    return {
      hasTemp,
      hasWeight,
      hasRbc,
      hasWbc,
      tempVal,
      weightVal,
      rbcVal,
      wbcVal,
      weightPct,
      tempStatus: !hasTemp
        ? null
        : tempVal >= config.feverSingleThreshold
        ? 'review'
        : tempVal >= config.feverSustainedThreshold
        ? 'monitor'
        : 'ok',
      weightStatus:
        weightPct === null
          ? null
          : weightPct <= -config.weightLossWarnPct || weightPct >= config.weightGainWarnPct
          ? 'monitor'
          : 'ok',
      rbcStatus: !hasRbc
        ? null
        : rbcVal < ranges.rbcMin
        ? 'low'
        : rbcVal > ranges.rbcMax
        ? 'high'
        : 'ok',
      wbcStatus: !hasWbc
        ? null
        : wbcVal < ranges.wbcMin
        ? 'low'
        : wbcVal > ranges.wbcMax
        ? 'high'
        : 'ok',
      prev,
      ranges,
    };
  }, [selectedSummary, temperature, weight, rbc, wbc, config]);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!selectedSummary) nextErrors.patient = 'Select a registered patient.';
    if (!date) nextErrors.date = 'Recording date is required.';

    const tempVal = Number(temperature);
    if (temperature.trim() === '' || !Number.isFinite(tempVal)) {
      nextErrors.temperature = 'Enter a numeric body temperature (°C).';
    } else if (tempVal < 30 || tempVal > 45) {
      nextErrors.temperature = 'Temperature must be between 30.0 and 45.0 °C.';
    }

    const weightVal = Number(weight);
    if (weight.trim() === '' || !Number.isFinite(weightVal)) {
      nextErrors.weight = 'Enter a numeric body weight (kg).';
    } else if (weightVal <= 10 || weightVal > 350) {
      nextErrors.weight = 'Weight must be between 10.0 and 350.0 kg.';
    }

    const rbcVal = Number(rbc);
    if (rbc.trim() === '' || !Number.isFinite(rbcVal)) {
      nextErrors.rbc = 'Enter a numeric RBC count (×10⁶/µL).';
    } else if (rbcVal <= 0 || rbcVal > 15) {
      nextErrors.rbc = 'RBC count must be between 0.1 and 15.0 ×10⁶/µL.';
    }

    const wbcVal = Number(wbc);
    if (wbc.trim() === '' || !Number.isFinite(wbcVal)) {
      nextErrors.wbc = 'Enter a numeric WBC count (×10³/µL).';
    } else if (wbcVal <= 0 || wbcVal > 200) {
      nextErrors.wbc = 'WBC count must be between 0.1 and 200.0 ×10³/µL.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const resetForm = () => {
    setTemperature('');
    setWeight('');
    setRbc('');
    setWbc('');
    setEditingId(null);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);
    if (!validate() || !selectedSummary) return;

    const record: Measurement = {
      id: editingId ?? `M-${selectedSummary.patient.id}-${Date.now()}`,
      patientId: selectedSummary.patient.id,
      date,
      temperature: Number(Number(temperature).toFixed(1)),
      weight: Number(Number(weight).toFixed(1)),
      rbc: Number(Number(rbc).toFixed(2)),
      wbc: Number(Number(wbc).toFixed(2)),
    };

    onSaveMeasurement(record, editingId !== null);
    setSavedNotice(
      editingId
        ? `Updated measurement for ${selectedSummary.patient.name} on ${date}.`
        : `Saved measurement for ${selectedSummary.patient.name} on ${date}. Analysis and alerts recalculated.`
    );
    resetForm();
  };

  const handleEditRow = (m: Measurement) => {
    setEditingId(m.id);
    setDate(m.date);
    setTemperature(String(m.temperature));
    setWeight(String(m.weight));
    setRbc(String(m.rbc));
    setWbc(String(m.wbc));
    setErrors({});
    setSavedNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (summaries.length === 0) {
    return (
      <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-10 text-center">
        <h2 className="text-base font-semibold text-slate-100">Add a patient first</h2>
        <p className="mt-2 text-sm text-slate-400">
          You need at least one registered patient before logging health measurements.
        </p>
        <button
          onClick={() => onNavigate('patients')}
          className="mt-4 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-[#06131E] hover:bg-teal-400"
        >
          Open Patient Management
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Card */}
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] p-6 xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#19304F] pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                {editingId ? 'Edit recorded measurement' : 'Record health measurements'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Enter the four monitored parameters along with their recording date.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="entry-patient" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Patient
                </label>
                <select
                  id="entry-patient"
                  value={selectedSummary?.patient.id ?? ''}
                  onChange={(e) => onSelectPatient(e.target.value)}
                  disabled={editingId !== null}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2.5 text-sm text-slate-100 disabled:opacity-60"
                >
                  {summaries.map((s) => (
                    <option key={s.patient.id} value={s.patient.id}>
                      {s.patient.id} — {s.patient.name} (Baseline {s.patient.baselineWeight.toFixed(1)} kg)
                    </option>
                  ))}
                </select>
                {errors.patient && <p className="mt-1 text-xs text-rose-300">{errors.patient}</p>}
              </div>

              <div>
                <label htmlFor="entry-date" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Recording Date
                </label>
                <input
                  id="entry-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2.5 font-mono text-sm text-slate-100"
                />
                {errors.date && <p className="mt-1 text-xs text-rose-300">{errors.date}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="entry-temp" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Body Temperature (°C)
                </label>
                <input
                  id="entry-temp"
                  type="number"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  placeholder="e.g. 36.8"
                  className={`w-full rounded-lg border bg-[#08111F] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 ${
                    errors.temperature ? 'border-rose-400/70' : 'border-[#223C61]'
                  }`}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Protocol review threshold: ≥ {config.feverSingleThreshold.toFixed(1)} °C
                </p>
                {errors.temperature && (
                  <p className="mt-1 text-xs text-rose-300">{errors.temperature}</p>
                )}
              </div>

              <div>
                <label htmlFor="entry-weight" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Body Weight (kg)
                </label>
                <input
                  id="entry-weight"
                  type="number"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder={
                    selectedSummary ? `Baseline ${selectedSummary.patient.baselineWeight.toFixed(1)}` : 'e.g. 68.5'
                  }
                  className={`w-full rounded-lg border bg-[#08111F] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 ${
                    errors.weight ? 'border-rose-400/70' : 'border-[#223C61]'
                  }`}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  % change calculated automatically from baseline
                </p>
                {errors.weight && <p className="mt-1 text-xs text-rose-300">{errors.weight}</p>}
              </div>

              <div>
                <label htmlFor="entry-rbc" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Red Blood Cell Count (RBC, ×10⁶/µL)
                </label>
                <input
                  id="entry-rbc"
                  type="number"
                  step="0.01"
                  value={rbc}
                  onChange={(e) => setRbc(e.target.value)}
                  placeholder="e.g. 4.50"
                  className={`w-full rounded-lg border bg-[#08111F] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 ${
                    errors.rbc ? 'border-rose-400/70' : 'border-[#223C61]'
                  }`}
                />
                {selectedSummary && (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Range: {selectedSummary.effectiveRanges.rbcMin.toFixed(2)}–
                    {selectedSummary.effectiveRanges.rbcMax.toFixed(2)}
                    {selectedSummary.effectiveRanges.isCustom ? ' (custom)' : ''}
                  </p>
                )}
                {errors.rbc && <p className="mt-1 text-xs text-rose-300">{errors.rbc}</p>}
              </div>

              <div>
                <label htmlFor="entry-wbc" className="block text-xs font-medium text-slate-300 mb-1.5">
                  White Blood Cell Count (WBC, ×10³/µL)
                </label>
                <input
                  id="entry-wbc"
                  type="number"
                  step="0.01"
                  value={wbc}
                  onChange={(e) => setWbc(e.target.value)}
                  placeholder="e.g. 6.20"
                  className={`w-full rounded-lg border bg-[#08111F] px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 ${
                    errors.wbc ? 'border-rose-400/70' : 'border-[#223C61]'
                  }`}
                />
                {selectedSummary && (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Range: {selectedSummary.effectiveRanges.wbcMin.toFixed(2)}–
                    {selectedSummary.effectiveRanges.wbcMax.toFixed(2)}
                    {selectedSummary.effectiveRanges.isCustom ? ' (custom)' : ''}
                  </p>
                )}
                {errors.wbc && <p className="mt-1 text-xs text-rose-300">{errors.wbc}</p>}
              </div>
            </div>

            {savedNotice && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {savedNotice}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('analysis')}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-100 hover:underline whitespace-nowrap"
                >
                  View Analysis <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-[#244167] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#142742]"
              >
                Clear
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-5 py-2 text-xs font-semibold text-[#06131E] transition-colors hover:bg-teal-400"
              >
                <Save className="h-4 w-4" />
                {editingId ? 'Update Measurement' : 'Save Measurement'}
              </button>
            </div>
          </form>
        </section>

        {/* Live Comparison Preview */}
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] p-6 xl:col-span-5 flex flex-col">
          <div className="border-b border-[#19304F] pb-4">
            <h2 className="text-base font-semibold text-slate-100">Live protocol check</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Preview compares entered values against baseline and configured ranges before saving.
            </p>
          </div>

          {selectedSummary && preview && (
            <div className="divide-y divide-[#172A45] flex-1">
              <div className="flex items-center justify-between py-4">
                <div>
                  <div className="text-xs text-slate-400">Temperature</div>
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-100">
                    {preview.hasTemp ? `${preview.tempVal.toFixed(1)} °C` : 'Waiting for input'}
                  </div>
                  {preview.prev && (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Previous: {preview.prev.temperature.toFixed(1)} °C ({preview.prev.date})
                    </div>
                  )}
                </div>
                {preview.tempStatus === 'review' && (
                  <FlagText tone="review" label="Meets fever threshold" compact />
                )}
                {preview.tempStatus === 'monitor' && (
                  <FlagText tone="monitor" label="Elevated vs sustained rule" compact />
                )}
                {preview.tempStatus === 'ok' && (
                  <FlagText tone="ok" label="Below threshold" compact />
                )}
              </div>

              <div className="flex items-center justify-between py-4">
                <div>
                  <div className="text-xs text-slate-400">Weight change from baseline</div>
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-100">
                    {preview.weightPct !== null
                      ? `${preview.weightVal.toFixed(1)} kg (${formatWeightChange(preview.weightPct)})`
                      : 'Waiting for input'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Baseline: {selectedSummary.patient.baselineWeight.toFixed(1)} kg
                  </div>
                </div>
                {preview.weightStatus === 'monitor' && (
                  <FlagText tone="monitor" label="Exceeds % limit" compact />
                )}
                {preview.weightStatus === 'ok' && (
                  <FlagText tone="ok" label="Within % limit" compact />
                )}
              </div>

              <div className="flex items-center justify-between py-4">
                <div>
                  <div className="text-xs text-slate-400">RBC Count</div>
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-100">
                    {preview.hasRbc ? `${preview.rbcVal.toFixed(2)} ×10⁶/µL` : 'Waiting for input'}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Configured: {preview.ranges.rbcMin.toFixed(2)}–{preview.ranges.rbcMax.toFixed(2)}
                  </div>
                </div>
                {preview.rbcStatus === 'low' && (
                  <FlagText tone="review" label="Below range" compact />
                )}
                {preview.rbcStatus === 'high' && (
                  <FlagText tone="review" label="Above range" compact />
                )}
                {preview.rbcStatus === 'ok' && <FlagText tone="ok" label="In range" compact />}
              </div>

              <div className="flex items-center justify-between py-4">
                <div>
                  <div className="text-xs text-slate-400">WBC Count</div>
                  <div className="mt-1 font-mono text-sm tabular-nums text-slate-100">
                    {preview.hasWbc ? `${preview.wbcVal.toFixed(2)} ×10³/µL` : 'Waiting for input'}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Configured: {preview.ranges.wbcMin.toFixed(2)}–{preview.ranges.wbcMax.toFixed(2)}
                  </div>
                </div>
                {preview.wbcStatus === 'low' && (
                  <FlagText tone="review" label="Below range" compact />
                )}
                {preview.wbcStatus === 'high' && (
                  <FlagText tone="review" label="Above range" compact />
                )}
                {preview.wbcStatus === 'ok' && <FlagText tone="ok" label="In range" compact />}
              </div>
            </div>
          )}

          <p className="mt-3 border-t border-[#19304F] pt-3 text-[11px] leading-relaxed text-slate-400">
            Reference ranges and fever thresholds are configurable on the Analysis & Alerts page. Out-of-range values require review by the oncology healthcare team.
          </p>
        </section>
      </div>

      {/* Selected Patient Recorded Entries Table */}
      {selectedSummary && (
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
          <div className="border-b border-[#19304F] px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              Recorded history for {selectedSummary.patient.name} ({selectedSummary.measurements.length})
            </h2>
            <span className="font-mono text-xs text-slate-400">
              {selectedSummary.patient.id}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#19304F] text-xs text-slate-400">
                  <th className="py-3 pl-6 pr-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Temp (°C)</th>
                  <th className="px-3 py-3 font-medium text-right">Weight (kg)</th>
                  <th className="px-3 py-3 font-medium text-right">Weight Δ%</th>
                  <th className="px-3 py-3 font-medium text-right">RBC</th>
                  <th className="px-3 py-3 font-medium text-right">WBC</th>
                  <th className="pl-3 pr-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152842]">
                {selectedSummary.measurements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                      No measurements recorded yet.
                    </td>
                  </tr>
                ) : (
                  [...selectedSummary.measurements].reverse().map((m) => {
                    const pct = calculateWeightChangePct(
                      m.weight,
                      selectedSummary.patient.baselineWeight
                    );
                    const flags = getMeasurementFlagStatus(m, selectedSummary.patient, config);
                    return (
                      <tr key={m.id} className="hover:bg-[#102036]">
                        <td className="py-3 pl-6 pr-3 font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                          {formatDateShort(m.date)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono text-xs tabular-nums ${
                            flags.tempFlag === 'protocol'
                              ? 'text-rose-300 font-semibold'
                              : flags.tempFlag === 'elevated'
                              ? 'text-amber-300'
                              : 'text-slate-200'
                          }`}
                        >
                          {m.temperature.toFixed(1)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-200">
                          {m.weight.toFixed(1)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono text-xs tabular-nums ${
                            flags.weightFlag === 'within' ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {formatWeightChange(pct)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono text-xs tabular-nums ${
                            flags.rbcFlag !== 'within'
                              ? 'text-rose-300 font-semibold'
                              : 'text-slate-200'
                          }`}
                        >
                          {m.rbc.toFixed(2)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono text-xs tabular-nums ${
                            flags.wbcFlag !== 'within'
                              ? 'text-rose-300 font-semibold'
                              : 'text-slate-200'
                          }`}
                        >
                          {m.wbc.toFixed(2)}
                        </td>
                        <td className="pl-3 pr-6 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => handleEditRow(m)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-[#1A3357] hover:text-cyan-200"
                            title="Edit measurement"
                            aria-label="Edit measurement"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(m)}
                            className="ml-1 rounded-md p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                            title="Delete measurement"
                            aria-label="Delete measurement"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete measurement entry?"
        description={
          deleteTarget
            ? `Remove the reading recorded on ${deleteTarget.date} (${deleteTarget.temperature.toFixed(1)} °C, ${deleteTarget.weight.toFixed(1)} kg)? Alerts and charts will update immediately.`
            : ''
        }
        confirmLabel="Delete Entry"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteMeasurement(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
