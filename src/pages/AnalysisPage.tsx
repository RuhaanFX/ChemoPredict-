import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
  FileText,
} from 'lucide-react';
import { AlertItem, PageId, PatientSummary, ProtocolConfig } from '../types';
import { DEFAULT_PROTOCOL_CONFIG } from '../data/sampleData';
import { formatDateShort, formatWeightChange } from '../utils/analysis';
import { FlagText, TrendText } from '../components/StatusText';

interface AnalysisPageProps {
  summaries: PatientSummary[];
  allAlerts: AlertItem[];
  acknowledgedAlertIds: string[];
  onToggleAcknowledge: (alertId: string) => void;
  config: ProtocolConfig;
  onUpdateConfig: (next: ProtocolConfig) => void;
  onSelectPatient: (id: string) => void;
  onNavigate: (page: PageId) => void;
}

export const AnalysisPage: React.FC<AnalysisPageProps> = ({
  summaries,
  allAlerts,
  acknowledgedAlertIds,
  onToggleAcknowledge,
  config,
  onUpdateConfig,
  onSelectPatient,
  onNavigate,
}) => {
  const [configOpen, setConfigOpen] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'active' | 'acknowledged' | 'all'>('active');
  const [patientFilter, setPatientFilter] = useState<string>('all');
  const [draft, setDraft] = useState<ProtocolConfig>(config);
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [configErr, setConfigErr] = useState<string | null>(null);

  const ackSet = useMemo(() => new Set(acknowledgedAlertIds), [acknowledgedAlertIds]);

  const filteredAlerts = useMemo(() => {
    return allAlerts.filter((a) => {
      if (patientFilter !== 'all' && a.patientId !== patientFilter) return false;
      const isAck = ackSet.has(a.id);
      if (statusFilter === 'active' && isAck) return false;
      if (statusFilter === 'acknowledged' && !isAck) return false;
      return true;
    });
  }, [allAlerts, ackSet, statusFilter, patientFilter]);

  const activeCount = useMemo(
    () => allAlerts.filter((a) => !ackSet.has(a.id)).length,
    [allAlerts, ackSet]
  );

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigMsg(null);
    setConfigErr(null);

    if (draft.rbcMin <= 0 || draft.rbcMax <= draft.rbcMin) {
      return setConfigErr('RBC reference range max must be greater than min.');
    }
    if (draft.wbcMin <= 0 || draft.wbcMax <= draft.wbcMin) {
      return setConfigErr('WBC reference range max must be greater than min.');
    }
    if (draft.feverSingleThreshold < 36 || draft.feverSingleThreshold > 42) {
      return setConfigErr('Single fever protocol threshold should be between 36.0 and 42.0 °C.');
    }
    if (draft.feverSustainedThreshold < 36 || draft.feverSustainedThreshold > draft.feverSingleThreshold) {
      return setConfigErr('Sustained temperature threshold must be at or below the single-reading threshold.');
    }
    if (draft.weightLossWarnPct <= 0 || draft.weightGainWarnPct <= 0) {
      return setConfigErr('Weight change warning percentages must be greater than 0.');
    }
    if (draft.trendMinDrops < 2 || draft.trendMinDrops > 10) {
      return setConfigErr('Consecutive trend readings must be between 2 and 10.');
    }

    onUpdateConfig({ ...draft });
    setConfigMsg('Protocol rules and laboratory reference ranges updated. All alerts recalculated.');
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_PROTOCOL_CONFIG });
    onUpdateConfig({ ...DEFAULT_PROTOCOL_CONFIG });
    setConfigMsg('Restored default sample protocol placeholders.');
    setConfigErr(null);
  };

  return (
    <div className="space-y-6">
      {/* Configurable Reference Ranges & Fever Protocol Panel */}
      <section className="rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
        <button
          onClick={() => setConfigOpen((o) => !o)}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-[#102036] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-teal-300" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-100">
                Configurable laboratory reference ranges & fever protocol
              </div>
              <div className="text-xs text-slate-400 truncate">
                {config.protocolLabel} · RBC {config.rbcMin.toFixed(1)}–{config.rbcMax.toFixed(1)} · WBC{' '}
                {config.wbcMin.toFixed(1)}–{config.wbcMax.toFixed(1)} · Fever ≥{' '}
                {config.feverSingleThreshold.toFixed(1)} °C
              </div>
            </div>
          </div>
          {configOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          )}
        </button>

        {configOpen && (
          <form
            onSubmit={handleSaveConfig}
            className="border-t border-[#19304F] p-6 space-y-5"
          >
            <p className="text-xs leading-relaxed text-slate-300">
              This prototype does not invent universal medical thresholds. Edit these fields to match the patient&apos;s laboratory report intervals and oncology team&apos;s documented fever protocol. Per-patient RBC/WBC overrides can also be set in Patient Management.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">RBC Min (×10⁶/µL)</label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.rbcMin}
                  onChange={(e) => setDraft((d) => ({ ...d, rbcMin: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">RBC Max (×10⁶/µL)</label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.rbcMax}
                  onChange={(e) => setDraft((d) => ({ ...d, rbcMax: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">WBC Min (×10³/µL)</label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.wbcMin}
                  onChange={(e) => setDraft((d) => ({ ...d, wbcMin: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">WBC Max (×10³/µL)</label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.wbcMax}
                  onChange={(e) => setDraft((d) => ({ ...d, wbcMax: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Single Fever Threshold (°C)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.feverSingleThreshold}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, feverSingleThreshold: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Repeated Elevation Rule (°C)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={draft.feverSustainedThreshold}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, feverSustainedThreshold: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Weight Loss Alert (%, vs baseline)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={draft.weightLossWarnPct}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, weightLossWarnPct: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Decreasing Trend Readings
                </label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={draft.trendMinDrops}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, trendMinDrops: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Protocol Label</label>
                <input
                  type="text"
                  value={draft.protocolLabel}
                  onChange={(e) => setDraft((d) => ({ ...d, protocolLabel: e.target.value }))}
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 text-sm text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Weight Gain Alert (%, vs baseline)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={draft.weightGainWarnPct}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, weightGainWarnPct: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-2 font-mono text-sm tabular-nums text-slate-100"
                />
              </div>
            </div>

            {configErr && <p className="text-xs font-medium text-rose-300">{configErr}</p>}
            {configMsg && <p className="text-xs font-medium text-emerald-300">{configMsg}</p>}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#244167] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#142742]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Protocol Defaults
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-[#06131E] hover:bg-teal-400"
              >
                Apply & Recalculate Alerts
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Patient Trend Comparison Matrix */}
      <section className="rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
        <div className="border-b border-[#19304F] px-6 py-4">
          <h2 className="text-base font-semibold text-slate-100">Patient trend comparison</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Weight change relative to baseline and recent {config.trendMinDrops}-reading trend direction for RBC and WBC.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#19304F] text-xs text-slate-400">
                <th className="py-3 pl-6 pr-3 font-medium">Patient</th>
                <th className="px-3 py-3 font-medium text-right">Weight Δ%</th>
                <th className="px-3 py-3 font-medium">RBC Trend</th>
                <th className="px-3 py-3 font-medium">WBC Trend</th>
                <th className="px-3 py-3 font-medium text-right">Latest Temp</th>
                <th className="pl-3 pr-6 py-3 font-medium text-right">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152842]">
              {summaries.map((s) => (
                <tr key={s.patient.id} className="hover:bg-[#102036]">
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="font-medium text-slate-100">{s.patient.name}</div>
                    <div className="font-mono text-xs text-slate-400">{s.patient.id}</div>
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-mono tabular-nums ${
                      s.weightChangePct === null
                        ? 'text-slate-400'
                        : s.weightChangePct <= -config.weightLossWarnPct ||
                          s.weightChangePct >= config.weightGainWarnPct
                        ? 'text-amber-300 font-medium'
                        : 'text-emerald-300'
                    }`}
                  >
                    {s.weightChangePct !== null ? formatWeightChange(s.weightChangePct) : '—'}
                  </td>
                  <td className="px-3 py-3.5">
                    <TrendText trend={s.rbcTrend} />
                  </td>
                  <td className="px-3 py-3.5">
                    <TrendText trend={s.wbcTrend} />
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-mono tabular-nums ${
                      !s.latest
                        ? 'text-slate-400'
                        : s.latest.temperature >= config.feverSingleThreshold
                        ? 'text-rose-300 font-semibold'
                        : s.latest.temperature >= config.feverSustainedThreshold
                        ? 'text-amber-300'
                        : 'text-slate-200'
                    }`}
                  >
                    {s.latest ? `${s.latest.temperature.toFixed(1)} °C` : '—'}
                  </td>
                  <td className="pl-3 pr-6 py-3.5 text-right">
                    <button
                      onClick={() => {
                        onSelectPatient(s.patient.id);
                        onNavigate('reports');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Alert Console */}
      <section className="rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#19304F] px-6 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Generated warning alerts ({filteredAlerts.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Non-diagnostic flags calculated from recorded readings and configured clinic rules.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              aria-label="Filter alerts by patient"
              className="rounded-lg border border-[#223C61] bg-[#08111F] px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="all">All patients</option>
              {summaries.map((s) => (
                <option key={s.patient.id} value={s.patient.id}>
                  {s.patient.id} — {s.patient.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg border border-[#19304F] bg-[#08111F] p-1">
              {(
                [
                  { id: 'active', label: `Active (${activeCount})` },
                  { id: 'acknowledged', label: 'Reviewed' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-[#173052] text-teal-200'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#152842]">
          {filteredAlerts.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-400">
              No alerts match the current filter.
            </div>
          ) : (
            filteredAlerts.map((alert) => {
              const isAck = ackSet.has(alert.id);
              return (
                <div
                  key={alert.id}
                  className={`px-6 py-5 transition-colors ${
                    isAck ? 'opacity-65 bg-[#0A1525]' : 'hover:bg-[#102036]'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <FlagText
                          tone={alert.severity === 'review' ? 'review' : 'monitor'}
                          label={alert.severity === 'review' ? 'Review needed' : 'Monitor trend'}
                        />
                        <span className="text-slate-500">·</span>
                        <span className="font-mono text-cyan-300">{alert.patientId}</span>
                        <span className="text-slate-200 font-medium">{alert.patientName}</span>
                        <span className="text-slate-500">·</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatDateShort(alert.date)}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">{alert.parameter}</span>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-100">{alert.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-300">{alert.message}</p>
                      <p className="text-xs leading-relaxed text-teal-200/90">
                        {alert.recommendation}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] text-slate-400">
                        <span>Observed: {alert.valueDisplay}</span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.referenceDisplay}</span>
                        {alert.previousValueDisplay && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Previous: {alert.previousValueDisplay}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onToggleAcknowledge(alert.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          isAck
                            ? 'border-[#254167] text-slate-300 hover:bg-[#152843]'
                            : 'border-teal-400/35 text-teal-200 hover:bg-teal-500/15'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isAck ? 'Reopen' : 'Mark Reviewed'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
