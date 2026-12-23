import React, { useMemo, useState } from 'react';
import {
  ClipboardPlus,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PageId, Patient, PatientSummary, ProtocolConfig } from '../types';
import {
  calculateWeightChangePct,
  formatDateShort,
  formatWeightChange,
  getMeasurementFlagStatus,
} from '../utils/analysis';
import { FlagText, TrendText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface PatientsPageProps {
  summaries: PatientSummary[];
  selectedPatientId: string;
  onSelectPatient: (id: string) => void;
  config: ProtocolConfig;
  onSavePatient: (patient: Patient, isEdit: boolean) => string | null;
  onDeletePatient: (id: string) => void;
  onNavigate: (page: PageId) => void;
  onImportClick: () => void;
  onExportClick: () => void;
  onDownloadTemplate: () => void;
}

interface PatientFormState {
  id: string;
  name: string;
  age: string;
  baselineWeight: string;
  enrolledDate: string;
  notes: string;
  useCustomRange: boolean;
  rbcMin: string;
  rbcMax: string;
  wbcMin: string;
  wbcMax: string;
}

function emptyForm(config: ProtocolConfig): PatientFormState {
  return {
    id: '',
    name: '',
    age: '',
    baselineWeight: '',
    enrolledDate: new Date().toISOString().slice(0, 10),
    notes: '',
    useCustomRange: false,
    rbcMin: String(config.rbcMin),
    rbcMax: String(config.rbcMax),
    wbcMin: String(config.wbcMin),
    wbcMax: String(config.wbcMax),
  };
}

export const PatientsPage: React.FC<PatientsPageProps> = ({
  summaries,
  selectedPatientId,
  onSelectPatient,
  config,
  onSavePatient,
  onDeletePatient,
  onNavigate,
  onImportClick,
  onExportClick,
  onDownloadTemplate,
}) => {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PatientFormState>(() => emptyForm(config));
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter(
      (s) =>
        s.patient.id.toLowerCase().includes(q) ||
        s.patient.name.toLowerCase().includes(q)
    );
  }, [summaries, search]);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.patient.id === selectedPatientId) ?? filtered[0] ?? null,
    [summaries, filtered, selectedPatientId]
  );

  const openAddForm = () => {
    const suggestedNum = 101 + summaries.length;
    setEditingId(null);
    setForm({ ...emptyForm(config), id: `PT-${suggestedNum}` });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (patient: Patient) => {
    setEditingId(patient.id);
    const hasCustom = Boolean(
      patient.customLabRange &&
        (patient.customLabRange.rbcMin !== undefined ||
          patient.customLabRange.rbcMax !== undefined ||
          patient.customLabRange.wbcMin !== undefined ||
          patient.customLabRange.wbcMax !== undefined)
    );
    setForm({
      id: patient.id,
      name: patient.name,
      age: String(patient.age),
      baselineWeight: String(patient.baselineWeight),
      enrolledDate: patient.enrolledDate,
      notes: patient.notes ?? '',
      useCustomRange: hasCustom,
      rbcMin: String(patient.customLabRange?.rbcMin ?? config.rbcMin),
      rbcMax: String(patient.customLabRange?.rbcMax ?? config.rbcMax),
      wbcMin: String(patient.customLabRange?.wbcMin ?? config.wbcMin),
      wbcMax: String(patient.customLabRange?.wbcMax ?? config.wbcMax),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = form.id.trim().toUpperCase();
    const name = form.name.trim();
    const age = Number(form.age);
    const baselineWeight = Number(form.baselineWeight);

    if (!id) return setFormError('Patient ID is required.');
    if (!name) return setFormError('Patient name is required.');
    if (!Number.isFinite(age) || age <= 0 || age > 125)
      return setFormError('Enter a valid age between 1 and 125.');
    if (!Number.isFinite(baselineWeight) || baselineWeight <= 0 || baselineWeight > 350)
      return setFormError('Enter a valid baseline weight in kg.');
    if (!form.enrolledDate) return setFormError('Select an enrolment date.');

    let customLabRange: Patient['customLabRange'];
    if (form.useCustomRange) {
      const rbcMin = Number(form.rbcMin);
      const rbcMax = Number(form.rbcMax);
      const wbcMin = Number(form.wbcMin);
      const wbcMax = Number(form.wbcMax);
      if (
        !Number.isFinite(rbcMin) ||
        !Number.isFinite(rbcMax) ||
        rbcMin <= 0 ||
        rbcMax <= rbcMin
      ) {
        return setFormError('Custom RBC range requires valid min and max values (max > min).');
      }
      if (
        !Number.isFinite(wbcMin) ||
        !Number.isFinite(wbcMax) ||
        wbcMin <= 0 ||
        wbcMax <= wbcMin
      ) {
        return setFormError('Custom WBC range requires valid min and max values (max > min).');
      }
      customLabRange = { rbcMin, rbcMax, wbcMin, wbcMax };
    }

    const err = onSavePatient(
      {
        id,
        name,
        age: Math.round(age),
        baselineWeight: Number(baselineWeight.toFixed(1)),
        enrolledDate: form.enrolledDate,
        notes: form.notes.trim() || undefined,
        customLabRange,
      },
      editingId !== null
    );

    if (err) {
      setFormError(err);
      return;
    }

    onSelectPatient(id);
    setFormOpen(false);
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by patient ID or name..."
            className="w-full rounded-lg border border-[#1E3557] bg-[#0C182B] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-[#223C61] bg-[#0C182B] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#13243E] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
            Template
          </button>
          <button
            onClick={onImportClick}
            className="inline-flex items-center gap-2 rounded-lg border border-[#223C61] bg-[#0C182B] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#13243E] whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-cyan-300" />
            Import Excel
          </button>
          <button
            onClick={onExportClick}
            className="inline-flex items-center gap-2 rounded-lg border border-[#223C61] bg-[#0C182B] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#13243E] whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-teal-300" />
            Export Excel
          </button>
          <button
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-[#06131E] transition-colors hover:bg-teal-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Patient
          </button>
        </div>
      </div>

      {/* Inline Add/Edit Patient Panel */}
      {formOpen && (
        <section className="rounded-xl border border-teal-400/35 bg-[#0C182B] p-6">
          <div className="flex items-center justify-between border-b border-[#19304F] pb-4">
            <h2 className="text-base font-semibold text-slate-100">
              {editingId ? `Edit patient ${editingId}` : 'Register new patient'}
            </h2>
            <button
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-[#152843] hover:text-slate-100"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Patient ID
                </label>
                <input
                  type="text"
                  value={form.id}
                  disabled={editingId !== null}
                  onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))}
                  placeholder="PT-106"
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm text-slate-100 disabled:opacity-60"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Patient full name"
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Age (years)
                </label>
                <input
                  type="number"
                  min="1"
                  max="125"
                  value={form.age}
                  onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                  placeholder="52"
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Baseline Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={form.baselineWeight}
                  onChange={(e) => setForm((f) => ({ ...f, baselineWeight: e.target.value }))}
                  placeholder="70.0"
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Enrolment Date
                </label>
                <input
                  type="date"
                  value={form.enrolledDate}
                  onChange={(e) => setForm((f) => ({ ...f, enrolledDate: e.target.value }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm text-slate-100"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Monitoring Notes (optional)
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional administrative or lab sheet note"
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 text-sm text-slate-100"
                />
              </div>
            </div>

            {/* Optional per-patient laboratory reference range override */}
            <div className="border-t border-[#19304F] pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.useCustomRange}
                  onChange={(e) => setForm((f) => ({ ...f, useCustomRange: e.target.checked }))}
                  className="h-4 w-4 rounded border-[#2A4974] accent-teal-500"
                />
                <span>Use patient-specific RBC & WBC laboratory reference ranges</span>
              </label>

              {form.useCustomRange && (
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">RBC Min (×10⁶/µL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.rbcMin}
                      onChange={(e) => setForm((f) => ({ ...f, rbcMin: e.target.value }))}
                      className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">RBC Max (×10⁶/µL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.rbcMax}
                      onChange={(e) => setForm((f) => ({ ...f, rbcMax: e.target.value }))}
                      className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">WBC Min (×10³/µL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.wbcMin}
                      onChange={(e) => setForm((f) => ({ ...f, wbcMin: e.target.value }))}
                      className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">WBC Max (×10³/µL)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.wbcMax}
                      onChange={(e) => setForm((f) => ({ ...f, wbcMax: e.target.value }))}
                      className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                    />
                  </div>
                </div>
              )}
            </div>

            {formError && <p className="text-xs font-medium text-rose-300">{formError}</p>}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-[#244167] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#142742]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-500 px-5 py-2 text-xs font-semibold text-[#06131E] hover:bg-teal-400"
              >
                {editingId ? 'Save Changes' : 'Register Patient'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Split Layout: Patient Directory + Selected Patient Monitoring History */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] xl:col-span-6 overflow-hidden">
          <div className="border-b border-[#19304F] px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              Patient directory ({filtered.length})
            </h2>
            <span className="text-xs text-slate-400">Select a row to view history</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#19304F] text-xs text-slate-400">
                  <th className="py-3 pl-6 pr-3 font-medium">ID / Name</th>
                  <th className="px-3 py-3 font-medium text-right">Age</th>
                  <th className="px-3 py-3 font-medium text-right">Baseline (kg)</th>
                  <th className="px-3 py-3 font-medium text-right">Δ%</th>
                  <th className="pl-3 pr-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152842]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-400">
                      No matching patients found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => {
                    const isSelected = selectedSummary?.patient.id === s.patient.id;
                    return (
                      <tr
                        key={s.patient.id}
                        onClick={() => onSelectPatient(s.patient.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#132642]' : 'hover:bg-[#102036]'
                        }`}
                      >
                        <td className="py-3.5 pl-6 pr-3">
                          <div className="font-medium text-slate-100">{s.patient.name}</div>
                          <div className="font-mono text-xs text-cyan-300/90">
                            {s.patient.id}
                            {s.effectiveRanges.isCustom && (
                              <span className="ml-2 font-sans text-slate-400">· Custom range</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-300">
                          {s.patient.age}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-200">
                          {s.patient.baselineWeight.toFixed(1)}
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right font-mono tabular-nums ${
                            s.weightChangePct === null
                              ? 'text-slate-400'
                              : Math.abs(s.weightChangePct) >= config.weightLossWarnPct
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {s.weightChangePct !== null ? formatWeightChange(s.weightChangePct) : '—'}
                        </td>
                        <td
                          className="pl-3 pr-6 py-3.5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => openEditForm(s.patient)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-[#1A3357] hover:text-cyan-200"
                            title="Edit patient"
                            aria-label={`Edit ${s.patient.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(s.patient)}
                            className="ml-1 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                            title="Delete patient"
                            aria-label={`Delete ${s.patient.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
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

        {/* Selected Patient Monitoring History */}
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] xl:col-span-6 flex flex-col overflow-hidden">
          {selectedSummary ? (
            <>
              <div className="border-b border-[#19304F] p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="font-mono text-xs text-cyan-300">
                      {selectedSummary.patient.id} · Enrolled{' '}
                      {formatDateShort(selectedSummary.patient.enrolledDate)}
                    </div>
                    <h2 className="mt-1 text-xl font-semibold text-slate-50">
                      {selectedSummary.patient.name}
                    </h2>
                    <div className="mt-1 text-xs text-slate-400">
                      Age {selectedSummary.patient.age} · Baseline weight{' '}
                      <span className="font-mono text-slate-200">
                        {selectedSummary.patient.baselineWeight.toFixed(1)} kg
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        onSelectPatient(selectedSummary.patient.id);
                        onNavigate('entry');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-[#06131E] hover:bg-teal-400 whitespace-nowrap"
                    >
                      <ClipboardPlus className="h-3.5 w-3.5" />
                      Log Entry
                    </button>
                    <button
                      onClick={() => {
                        onSelectPatient(selectedSummary.patient.id);
                        onNavigate('reports');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#244167] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[#142742] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Report
                    </button>
                  </div>
                </div>

                {selectedSummary.patient.notes && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    {selectedSummary.patient.notes}
                  </p>
                )}

                <div className="mt-4 pt-4 border-t border-[#172A45] grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
                  <div>
                    <div className="text-slate-400">RBC range</div>
                    <div className="mt-1 font-mono text-slate-200 tabular-nums">
                      {selectedSummary.effectiveRanges.rbcMin.toFixed(1)}–
                      {selectedSummary.effectiveRanges.rbcMax.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">WBC range</div>
                    <div className="mt-1 font-mono text-slate-200 tabular-nums">
                      {selectedSummary.effectiveRanges.wbcMin.toFixed(1)}–
                      {selectedSummary.effectiveRanges.wbcMax.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">RBC trend</div>
                    <div className="mt-1">
                      <TrendText trend={selectedSummary.rbcTrend} />
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">WBC trend</div>
                    <div className="mt-1">
                      <TrendText trend={selectedSummary.wbcTrend} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#19304F] text-slate-400">
                      <th className="py-3 pl-6 pr-3 font-medium">Date</th>
                      <th className="px-3 py-3 font-medium text-right">Temp (°C)</th>
                      <th className="px-3 py-3 font-medium text-right">Weight (kg)</th>
                      <th className="px-3 py-3 font-medium text-right">RBC</th>
                      <th className="px-3 py-3 font-medium text-right">WBC</th>
                      <th className="pl-3 pr-6 py-3 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#152842]">
                    {selectedSummary.measurements.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                          No measurements recorded for this patient yet.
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
                            <td className="py-3 pl-6 pr-3 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                              {m.date}
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-mono tabular-nums ${
                                flags.tempFlag === 'protocol'
                                  ? 'text-rose-300 font-semibold'
                                  : flags.tempFlag === 'elevated'
                                  ? 'text-amber-300'
                                  : 'text-slate-200'
                              }`}
                            >
                              {m.temperature.toFixed(1)}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                              {m.weight.toFixed(1)}{' '}
                              <span
                                className={`text-[11px] ${
                                  flags.weightFlag === 'within'
                                    ? 'text-slate-400'
                                    : 'text-amber-300'
                                }`}
                              >
                                ({formatWeightChange(pct)})
                              </span>
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-mono tabular-nums ${
                                flags.rbcFlag !== 'within'
                                  ? 'text-rose-300 font-semibold'
                                  : 'text-slate-200'
                              }`}
                            >
                              {m.rbc.toFixed(2)}
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-mono tabular-nums ${
                                flags.wbcFlag !== 'within'
                                  ? 'text-rose-300 font-semibold'
                                  : 'text-slate-200'
                              }`}
                            >
                              {m.wbc.toFixed(2)}
                            </td>
                            <td className="pl-3 pr-6 py-3 text-right">
                              {flags.tempFlag === 'protocol' ||
                              flags.rbcFlag !== 'within' ||
                              flags.wbcFlag !== 'within' ? (
                                <FlagText tone="review" label="Review" compact />
                              ) : flags.tempFlag === 'elevated' ||
                                flags.weightFlag !== 'within' ? (
                                <FlagText tone="monitor" label="Monitor" compact />
                              ) : (
                                <FlagText tone="ok" label="In range" compact />
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-400">
              Select a patient to view monitoring history.
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete patient record?"
        description={
          deleteTarget
            ? `This will remove ${deleteTarget.name} (${deleteTarget.id}) and all associated health measurements from local storage. You can restore the fictional demo data anytime with Reset Sample Data.`
            : ''
        }
        confirmLabel="Delete Patient"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeletePatient(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
