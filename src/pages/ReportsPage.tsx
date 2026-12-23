import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PatientSummary, ProtocolConfig } from '../types';
import {
  calculateWeightChangePct,
  formatDateAxis,
  formatDateShort,
  formatWeightChange,
  getMeasurementFlagStatus,
} from '../utils/analysis';
import { exportPatientWorkbook } from '../utils/excel';
import { FlagText } from '../components/StatusText';

interface ReportsPageProps {
  summaries: PatientSummary[];
  selectedPatientId: string;
  onSelectPatient: (id: string) => void;
  config: ProtocolConfig;
  acknowledgedAlertIds: string[];
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  summaries,
  selectedPatientId,
  onSelectPatient,
  config,
  acknowledgedAlertIds,
}) => {
  const [rangeFilter, setRangeFilter] = useState<'all' | '30' | '60'>('all');
  const ackSet = useMemo(() => new Set(acknowledgedAlertIds), [acknowledgedAlertIds]);

  const summary = useMemo(
    () => summaries.find((s) => s.patient.id === selectedPatientId) ?? summaries[0] ?? null,
    [summaries, selectedPatientId]
  );

  const filteredMeasurements = useMemo(() => {
    if (!summary) return [];
    if (rangeFilter === 'all' || summary.measurements.length === 0) return summary.measurements;
    const days = Number(rangeFilter);
    const latestDateStr = summary.measurements[summary.measurements.length - 1].date;
    const latestMs = new Date(latestDateStr).getTime();
    return summary.measurements.filter((m) => {
      const ms = new Date(m.date).getTime();
      return latestMs - ms <= days * 24 * 60 * 60 * 1000;
    });
  }, [summary, rangeFilter]);

  const chartData = useMemo(
    () =>
      filteredMeasurements.map((m) => ({
        date: m.date,
        axisDate: formatDateAxis(m.date),
        weight: m.weight,
        rbc: m.rbc,
        wbc: m.wbc,
        temperature: m.temperature,
      })),
    [filteredMeasurements]
  );

  const filteredAlerts = useMemo(() => {
    if (!summary) return [];
    const allowedIds = new Set(filteredMeasurements.map((m) => m.id));
    return summary.allAlerts.filter((a) => allowedIds.has(a.measurementId));
  }, [summary, filteredMeasurements]);

  if (!summary) {
    return (
      <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-10 text-center text-sm text-slate-400">
        No patient records available to generate a report.
      </div>
    );
  }

  const generatedAt = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Screen-only Controls Toolbar */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={summary.patient.id}
            onChange={(e) => onSelectPatient(e.target.value)}
            aria-label="Select patient for report"
            className="rounded-lg border border-[#223C61] bg-[#0C182B] px-3 py-2 text-sm text-slate-100"
          >
            {summaries.map((s) => (
              <option key={s.patient.id} value={s.patient.id}>
                {s.patient.id} — {s.patient.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-[#19304F] bg-[#0C182B] p-1">
            {(
              [
                { id: 'all', label: 'All dates' },
                { id: '60', label: 'Last 60d' },
                { id: '30', label: 'Last 30d' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRangeFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  rangeFilter === opt.id
                    ? 'bg-[#173052] text-teal-200'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() =>
              exportPatientWorkbook(summary.patient, filteredMeasurements, config)
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#244167] bg-[#0C182B] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#142742] whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-teal-300" />
            Export Excel
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-[#06131E] hover:bg-teal-400 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="space-y-6">
        {/* Report Header */}
        <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] p-6">
          <div className="flex flex-col gap-4 border-b border-[#19304F] print-border pb-5 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="text-xs font-medium text-teal-300 print-text-muted">
                CHEMOPREDICT · Patient Monitoring Report
              </div>
              <h2 className="mt-1 text-2xl font-bold text-slate-50 print-text-dark">
                {summary.patient.name}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 print-text-muted">
                <span className="font-mono text-cyan-300 print-text-dark">
                  {summary.patient.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>Age {summary.patient.age}</span>
                <span aria-hidden="true">·</span>
                <span>Baseline weight {summary.patient.baselineWeight.toFixed(1)} kg</span>
                <span aria-hidden="true">·</span>
                <span>Enrolled {formatDateShort(summary.patient.enrolledDate)}</span>
              </div>
            </div>
            <div className="text-xs text-slate-400 print-text-muted md:text-right">
              <div>Generated {generatedAt}</div>
              <div className="mt-1">
                {filteredMeasurements.length} measurements shown
              </div>
              <div className="mt-1 font-mono">
                Protocol: Fever ≥ {config.feverSingleThreshold.toFixed(1)} °C
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-xs text-slate-400 print-text-muted">Latest Temperature</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50 print-text-dark">
                {summary.latest ? `${summary.latest.temperature.toFixed(1)} °C` : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400 print-text-muted">Latest Weight (Δ%)</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50 print-text-dark">
                {summary.latest ? `${summary.latest.weight.toFixed(1)} kg` : '—'}
              </div>
              {summary.weightChangePct !== null && (
                <div className="font-mono text-xs text-cyan-300 print-text-muted">
                  {formatWeightChange(summary.weightChangePct)} from baseline
                </div>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-400 print-text-muted">Latest RBC Count</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50 print-text-dark">
                {summary.latest ? `${summary.latest.rbc.toFixed(2)}` : '—'}
                <span className="ml-1 text-xs font-normal text-slate-400 print-text-muted">
                  ×10⁶/µL
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-400 print-text-muted">
                Range {summary.effectiveRanges.rbcMin.toFixed(1)}–
                {summary.effectiveRanges.rbcMax.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400 print-text-muted">Latest WBC Count</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50 print-text-dark">
                {summary.latest ? `${summary.latest.wbc.toFixed(2)}` : '—'}
                <span className="ml-1 text-xs font-normal text-slate-400 print-text-muted">
                  ×10³/µL
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-400 print-text-muted">
                Range {summary.effectiveRanges.wbcMin.toFixed(1)}–
                {summary.effectiveRanges.wbcMax.toFixed(1)}
              </div>
            </div>
          </div>

          <p className="mt-5 border-t border-[#19304F] print-border pt-3 text-[11px] leading-relaxed text-slate-400 print-text-muted">
            Notice: Educational patient-monitoring prototype only. Values and alerts reflect user-configured reference ranges and clinic protocol ({config.protocolLabel}) and do not constitute a diagnosis or fitness-for-chemotherapy prediction.
          </p>
        </section>

        {/* Simple Line Graphs: Weight, RBC, WBC */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Weight Chart */}
          <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
                Weight History (kg)
              </h3>
              <span className="font-mono text-[11px] text-slate-400 print-text-muted">
                Base {summary.patient.baselineWeight.toFixed(1)}
              </span>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#172A45" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisDate"
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A1526',
                      border: '1px solid #25436B',
                      borderRadius: '8px',
                      fontSize: '11px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <ReferenceLine
                    y={summary.patient.baselineWeight}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    name="Weight (kg)"
                    stroke="#22D3EE"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#22D3EE' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* RBC Chart */}
          <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
                RBC History (×10⁶/µL)
              </h3>
              <span className="font-mono text-[11px] text-slate-400 print-text-muted">
                {summary.effectiveRanges.rbcMin.toFixed(1)}–{summary.effectiveRanges.rbcMax.toFixed(1)}
              </span>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#172A45" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisDate"
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A1526',
                      border: '1px solid #25436B',
                      borderRadius: '8px',
                      fontSize: '11px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <ReferenceArea
                    y1={summary.effectiveRanges.rbcMin}
                    y2={summary.effectiveRanges.rbcMax}
                    fill="#14B8A6"
                    fillOpacity={0.1}
                  />
                  <Line
                    type="monotone"
                    dataKey="rbc"
                    name="RBC"
                    stroke="#14B8A6"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#14B8A6' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* WBC Chart */}
          <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
                WBC History (×10³/µL)
              </h3>
              <span className="font-mono text-[11px] text-slate-400 print-text-muted">
                {summary.effectiveRanges.wbcMin.toFixed(1)}–{summary.effectiveRanges.wbcMax.toFixed(1)}
              </span>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#172A45" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisDate"
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A1526',
                      border: '1px solid #25436B',
                      borderRadius: '8px',
                      fontSize: '11px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <ReferenceArea
                    y1={summary.effectiveRanges.wbcMin}
                    y2={summary.effectiveRanges.wbcMax}
                    fill="#4ADE80"
                    fillOpacity={0.1}
                  />
                  <Line
                    type="monotone"
                    dataKey="wbc"
                    name="WBC"
                    stroke="#4ADE80"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#4ADE80' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Temperature History Chart */}
        <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
              Body Temperature History (°C)
            </h3>
            <span className="font-mono text-[11px] text-slate-400 print-text-muted">
              Single protocol threshold: ≥ {config.feverSingleThreshold.toFixed(1)} °C · Sustained rule: ≥{' '}
              {config.feverSustainedThreshold.toFixed(1)} °C
            </span>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#172A45" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="axisDate"
                  tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={false}
                  domain={[35.5, Math.max(39.0, config.feverSingleThreshold + 0.8)]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0A1526',
                    border: '1px solid #25436B',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <ReferenceLine
                  y={config.feverSingleThreshold}
                  stroke="#F43F5E"
                  strokeDasharray="4 4"
                  label={{
                    value: `${config.feverSingleThreshold.toFixed(1)}°C`,
                    position: 'insideTopRight',
                    fill: '#FDA4AF',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={config.feverSustainedThreshold}
                  stroke="#F59E0B"
                  strokeDasharray="2 4"
                />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature (°C)"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#F59E0B' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Measurement History Table */}
        <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
          <div className="border-b border-[#19304F] print-border px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
              Complete Measurement History
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="print-table w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#19304F] text-slate-400">
                  <th className="py-3 pl-6 pr-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium text-right">Temp (°C)</th>
                  <th className="px-3 py-3 font-medium text-right">Weight (kg)</th>
                  <th className="px-3 py-3 font-medium text-right">Δ% Baseline</th>
                  <th className="px-3 py-3 font-medium text-right">RBC (×10⁶/µL)</th>
                  <th className="px-3 py-3 font-medium text-right">WBC (×10³/µL)</th>
                  <th className="pl-3 pr-6 py-3 font-medium text-right">Notes / Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152842]">
                {filteredMeasurements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No measurements in this date range.
                    </td>
                  </tr>
                ) : (
                  [...filteredMeasurements].reverse().map((m) => {
                    const pct = calculateWeightChangePct(
                      m.weight,
                      summary.patient.baselineWeight
                    );
                    const flags = getMeasurementFlagStatus(m, summary.patient, config);
                    const flagLabels: string[] = [];
                    if (flags.tempFlag === 'protocol') flagLabels.push('Temp ≥ protocol');
                    else if (flags.tempFlag === 'elevated') flagLabels.push('Elevated temp');
                    if (flags.weightFlag !== 'within') flagLabels.push('Weight Δ%');
                    if (flags.rbcFlag !== 'within') flagLabels.push(`RBC ${flags.rbcFlag}`);
                    if (flags.wbcFlag !== 'within') flagLabels.push(`WBC ${flags.wbcFlag}`);

                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 pl-6 pr-3 font-mono tabular-nums text-slate-200 print-text-dark whitespace-nowrap">
                          {formatDateShort(m.date)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 print-text-dark">
                          {m.temperature.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 print-text-dark">
                          {m.weight.toFixed(1)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 print-text-dark">
                          {formatWeightChange(pct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 print-text-dark">
                          {m.rbc.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 print-text-dark">
                          {m.wbc.toFixed(2)}
                        </td>
                        <td className="pl-3 pr-6 py-2.5 text-right text-slate-300 print-text-muted">
                          {flagLabels.length > 0 ? flagLabels.join(', ') : 'Within configured ranges'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Generated Alerts Log */}
        <section className="print-card rounded-xl border border-[#19304F] bg-[#0C182B] overflow-hidden">
          <div className="border-b border-[#19304F] print-border px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-100 print-text-dark">
              Generated Alerts & Dates ({filteredAlerts.length})
            </h3>
          </div>
          <div className="divide-y divide-[#152842]">
            {filteredAlerts.length === 0 ? (
              <p className="px-6 py-6 text-xs text-slate-400 print-text-muted">
                No warning alerts were generated for this patient during the selected period.
              </p>
            ) : (
              filteredAlerts.map((alert) => {
                const isAck = ackSet.has(alert.id);
                return (
                  <div key={alert.id} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <FlagText
                          tone={alert.severity === 'review' ? 'review' : 'monitor'}
                          label={alert.title}
                        />
                        <span className="text-slate-500">·</span>
                        <span className="font-mono text-slate-300 print-text-dark">
                          {alert.parameter}: {alert.valueDisplay}
                        </span>
                      </div>
                      <div className="font-mono text-slate-400 print-text-muted">
                        {formatDateShort(alert.date)} · {isAck ? 'Reviewed' : 'Active'}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300 print-text-muted">
                      {alert.message} {alert.recommendation}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
