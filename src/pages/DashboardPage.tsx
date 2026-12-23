import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardPlus,
  FileText,
  Thermometer,
  Scale,
  Droplets,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertItem, PageId, PatientSummary, ProtocolConfig } from '../types';
import {
  formatDateAxis,
  formatDateShort,
  formatWeightChange,
  getMeasurementFlagStatus,
} from '../utils/analysis';
import { FlagText } from '../components/StatusText';

type MetricTab = 'weight' | 'rbc' | 'wbc' | 'temperature';

interface DashboardPageProps {
  summaries: PatientSummary[];
  allActiveAlerts: AlertItem[];
  selectedPatientId: string;
  onSelectPatient: (id: string) => void;
  config: ProtocolConfig;
  onNavigate: (page: PageId) => void;
  totalMeasurementsCount: number;
}

const METRIC_META: Record<
  MetricTab,
  { label: string; unit: string; color: string; stroke: string; gradId: string }
> = {
  weight: {
    label: 'Body Weight',
    unit: 'kg',
    color: '#22D3EE',
    stroke: '#22D3EE',
    gradId: 'gradWeight',
  },
  rbc: {
    label: 'RBC Count',
    unit: '×10⁶/µL',
    color: '#14B8A6',
    stroke: '#14B8A6',
    gradId: 'gradRbc',
  },
  wbc: {
    label: 'WBC Count',
    unit: '×10³/µL',
    color: '#4ADE80',
    stroke: '#4ADE80',
    gradId: 'gradWbc',
  },
  temperature: {
    label: 'Body Temperature',
    unit: '°C',
    color: '#F59E0B',
    stroke: '#F59E0B',
    gradId: 'gradTemp',
  },
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  summaries,
  allActiveAlerts,
  selectedPatientId,
  onSelectPatient,
  config,
  onNavigate,
  totalMeasurementsCount,
}) => {
  const [activeMetric, setActiveMetric] = useState<MetricTab>('wbc');

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.patient.id === selectedPatientId) ?? summaries[0] ?? null,
    [summaries, selectedPatientId]
  );

  const reviewAlertsCount = useMemo(
    () => allActiveAlerts.filter((a) => a.severity === 'review').length,
    [allActiveAlerts]
  );

  const chartData = useMemo(() => {
    if (!selectedSummary) return [];
    return selectedSummary.measurements.map((m) => ({
      date: m.date,
      axisDate: formatDateAxis(m.date),
      weight: m.weight,
      rbc: m.rbc,
      wbc: m.wbc,
      temperature: m.temperature,
    }));
  }, [selectedSummary]);

  const recentActivity = useMemo(() => {
    const items: Array<{
      id: string;
      date: string;
      patientId: string;
      patientName: string;
      kind: 'alert' | 'measurement';
      title: string;
      detail: string;
      tone: 'ok' | 'monitor' | 'review';
    }> = [];

    for (const s of summaries) {
      for (const m of s.measurements.slice(-2)) {
        const flags = getMeasurementFlagStatus(m, s.patient, config);
        items.push({
          id: `act-m-${m.id}`,
          date: m.date,
          patientId: s.patient.id,
          patientName: s.patient.name,
          kind: 'measurement',
          title: 'Health measurements recorded',
          detail: `${m.temperature.toFixed(1)} °C · ${m.weight.toFixed(1)} kg · RBC ${m.rbc.toFixed(2)} · WBC ${m.wbc.toFixed(2)}`,
          tone: flags.hasAnyFlag ? 'monitor' : 'ok',
        });
      }
    }

    for (const a of allActiveAlerts.slice(0, 6)) {
      items.push({
        id: `act-a-${a.id}`,
        date: a.date,
        patientId: a.patientId,
        patientName: a.patientName,
        kind: 'alert',
        title: a.title,
        detail: `${a.parameter}: ${a.valueDisplay}`,
        tone: a.severity === 'review' ? 'review' : 'monitor',
      });
    }

    return items
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        if (d !== 0) return d;
        return a.kind === 'alert' ? -1 : 1;
      })
      .slice(0, 8);
  }, [summaries, allActiveAlerts, config]);

  const latestFlags = useMemo(() => {
    if (!selectedSummary || !selectedSummary.latest) return null;
    return getMeasurementFlagStatus(selectedSummary.latest, selectedSummary.patient, config);
  }, [selectedSummary, config]);

  const latestOverallMeasurement = useMemo(() => {
    let best: { patientName: string; patientId: string; date: string; temperature: number } | null =
      null;
    for (const s of summaries) {
      if (s.latest && (!best || s.latest.date > best.date)) {
        best = {
          patientName: s.patient.name,
          patientId: s.patient.id,
          date: s.latest.date,
          temperature: s.latest.temperature,
        };
      }
    }
    return best;
  }, [summaries]);

  const metricInfo = METRIC_META[activeMetric];

  return (
    <div className="space-y-6">
      {/* KPI Overview Row (Single-level flat surfaces) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-5 transition-colors hover:border-[#254570]">
          <div className="text-xs font-medium text-slate-400">Registered patients</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-50">
            {summaries.length}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {totalMeasurementsCount} total readings logged
          </div>
        </div>

        <button
          onClick={() => onNavigate('analysis')}
          className="rounded-xl border border-[#19304F] bg-[#0C182B] p-5 text-left transition-colors hover:border-amber-400/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active alerts</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
          </div>
          <div
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              allActiveAlerts.length > 0 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {allActiveAlerts.length}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            {reviewAlertsCount > 0
              ? `${reviewAlertsCount} needing medical review`
              : 'No unreviewed protocol flags'}
          </div>
        </button>

        <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-5 transition-colors hover:border-[#254570]">
          <div className="text-xs font-medium text-slate-400">Latest recorded date</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-cyan-200">
            {latestOverallMeasurement ? formatDateAxis(latestOverallMeasurement.date) : '—'}
          </div>
          <div className="mt-2.5 text-xs text-slate-400 truncate">
            {latestOverallMeasurement
              ? `${latestOverallMeasurement.patientName} · ${latestOverallMeasurement.temperature.toFixed(1)} °C`
              : 'No measurements recorded'}
          </div>
        </div>

        <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-5 transition-colors hover:border-[#254570]">
          <div className="text-xs font-medium text-slate-400">Fever protocol threshold</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-teal-300">
            {config.feverSingleThreshold.toFixed(1)}
            <span className="ml-1 text-sm font-normal text-slate-400">°C</span>
          </div>
          <div className="mt-2 text-xs text-slate-400 truncate">
            Configurable · sustained {config.feverSustainedThreshold.toFixed(1)} °C
          </div>
        </div>
      </div>

      {/* Main Focal Anchor: Trend Graph + Latest Readings Snapshot */}
      {selectedSummary ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Dominant Chart Card */}
          <section className="rounded-xl border border-[#19304F] bg-[#0C182B] p-6 xl:col-span-8 flex flex-col">
            <div className="flex flex-col gap-4 border-b border-[#19304F] pb-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-100">
                  Patient measurement trends
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono text-cyan-300">{selectedSummary.patient.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedSummary.patient.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>Age {selectedSummary.patient.age}</span>
                  <span aria-hidden="true">·</span>
                  <span>Baseline {selectedSummary.patient.baselineWeight.toFixed(1)} kg</span>
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-1 rounded-lg bg-[#08111F] p-1 border border-[#19304F]"
                role="tablist"
                aria-label="Select health parameter"
              >
                {(['wbc', 'rbc', 'weight', 'temperature'] as MetricTab[]).map((key) => {
                  const active = activeMetric === key;
                  return (
                    <button
                      key={key}
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveMetric(key)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#173052] text-teal-200'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {key === 'temperature'
                        ? 'Temp'
                        : key === 'rbc'
                        ? 'RBC'
                        : key === 'wbc'
                        ? 'WBC'
                        : 'Weight'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Showing <strong className="font-medium text-slate-200">{metricInfo.label}</strong> (
                {metricInfo.unit}) over {chartData.length} recorded visits
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {activeMetric === 'rbc' &&
                  `Configured range: ${selectedSummary.effectiveRanges.rbcMin.toFixed(2)}–${selectedSummary.effectiveRanges.rbcMax.toFixed(2)}`}
                {activeMetric === 'wbc' &&
                  `Configured range: ${selectedSummary.effectiveRanges.wbcMin.toFixed(2)}–${selectedSummary.effectiveRanges.wbcMax.toFixed(2)}`}
                {activeMetric === 'weight' &&
                  `Baseline: ${selectedSummary.patient.baselineWeight.toFixed(1)} kg`}
                {activeMetric === 'temperature' &&
                  `Protocol review threshold: ≥ ${config.feverSingleThreshold.toFixed(1)} °C`}
              </span>
            </div>

            <div className="mt-4 h-[300px] w-full">
              {chartData.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-[#243E63] text-center p-6">
                  <p className="text-sm text-slate-300">No measurements recorded for this patient yet.</p>
                  <button
                    onClick={() => onNavigate('entry')}
                    className="mt-3 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-[#06131E] hover:bg-teal-400 transition-colors"
                  >
                    Log First Measurement
                  </button>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id={metricInfo.gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={metricInfo.color} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={metricInfo.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#172A45" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="axisDate"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                      tickLine={false}
                      axisLine={{ stroke: '#1F3658' }}
                    />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                      tickLine={false}
                      axisLine={false}
                      domain={
                        activeMetric === 'temperature'
                          ? [35.5, Math.max(39.0, config.feverSingleThreshold + 0.8)]
                          : ['auto', 'auto']
                      }
                      width={48}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0A1526',
                        border: '1px solid #25436B',
                        borderRadius: '8px',
                        color: '#E6EEF8',
                        fontSize: '12px',
                        fontFamily: 'IBM Plex Mono',
                      }}
                      labelStyle={{ color: '#94A3B8', marginBottom: '4px' }}
                      formatter={(value) => {
                        const num = typeof value === 'number' ? value : Number(value);
                        const dec = activeMetric === 'rbc' || activeMetric === 'wbc' ? 2 : 1;
                        return [`${num.toFixed(dec)} ${metricInfo.unit}`, metricInfo.label];
                      }}
                    />

                    {/* Reference bands and protocol lines */}
                    {activeMetric === 'rbc' && (
                      <ReferenceArea
                        y1={selectedSummary.effectiveRanges.rbcMin}
                        y2={selectedSummary.effectiveRanges.rbcMax}
                        fill="#14B8A6"
                        fillOpacity={0.08}
                        strokeOpacity={0}
                      />
                    )}
                    {activeMetric === 'wbc' && (
                      <ReferenceArea
                        y1={selectedSummary.effectiveRanges.wbcMin}
                        y2={selectedSummary.effectiveRanges.wbcMax}
                        fill="#4ADE80"
                        fillOpacity={0.08}
                        strokeOpacity={0}
                      />
                    )}
                    {activeMetric === 'weight' && (
                      <ReferenceLine
                        y={selectedSummary.patient.baselineWeight}
                        stroke="#94A3B8"
                        strokeDasharray="5 4"
                        label={{
                          value: 'Baseline',
                          position: 'insideTopRight',
                          fill: '#94A3B8',
                          fontSize: 11,
                        }}
                      />
                    )}
                    {activeMetric === 'temperature' && (
                      <ReferenceLine
                        y={config.feverSingleThreshold}
                        stroke="#F43F5E"
                        strokeDasharray="5 4"
                        label={{
                          value: `Protocol ${config.feverSingleThreshold.toFixed(1)}°C`,
                          position: 'insideTopRight',
                          fill: '#FDA4AF',
                          fontSize: 11,
                        }}
                      />
                    )}

                    <Area
                      type="monotone"
                      dataKey={activeMetric}
                      stroke={metricInfo.stroke}
                      strokeWidth={2.5}
                      fill={`url(#${metricInfo.gradId})`}
                      dot={{ r: 4, fill: '#08111F', stroke: metricInfo.stroke, strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: metricInfo.stroke, stroke: '#E6EEF8', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          {/* Latest Measurements Snapshot */}
          <section className="rounded-xl border border-[#19304F] bg-[#0C182B] p-6 xl:col-span-4 flex flex-col">
            <div className="flex items-start justify-between gap-2 border-b border-[#19304F] pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Latest measurements</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {selectedSummary.latest
                    ? `Recorded ${formatDateShort(selectedSummary.latest.date)}`
                    : 'No entries yet'}
                </p>
              </div>
              <button
                onClick={() => onNavigate('reports')}
                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                Full report
              </button>
            </div>

            {selectedSummary.latest && latestFlags ? (
              <div className="divide-y divide-[#172A45] flex-1">
                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Thermometer className="h-3.5 w-3.5 text-amber-300" />
                      Body Temperature
                    </div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                      {selectedSummary.latest.temperature.toFixed(1)}
                      <span className="ml-1 text-xs font-normal text-slate-400">°C</span>
                    </div>
                  </div>
                  <FlagText
                    tone={
                      latestFlags.tempFlag === 'protocol'
                        ? 'review'
                        : latestFlags.tempFlag === 'elevated'
                        ? 'monitor'
                        : 'ok'
                    }
                    label={
                      latestFlags.tempFlag === 'protocol'
                        ? 'Review needed'
                        : latestFlags.tempFlag === 'elevated'
                        ? 'Elevated'
                        : 'Within protocol'
                    }
                  />
                </div>

                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Scale className="h-3.5 w-3.5 text-cyan-300" />
                      Body Weight
                    </div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                      {selectedSummary.latest.weight.toFixed(1)}
                      <span className="ml-1 text-xs font-normal text-slate-400">kg</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        latestFlags.weightFlag === 'within' ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {selectedSummary.weightChangePct !== null
                        ? `${formatWeightChange(selectedSummary.weightChangePct)} vs baseline`
                        : '—'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Baseline {selectedSummary.patient.baselineWeight.toFixed(1)} kg
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Droplets className="h-3.5 w-3.5 text-teal-300" />
                      Red Blood Cell (RBC)
                    </div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                      {selectedSummary.latest.rbc.toFixed(2)}
                      <span className="ml-1 text-xs font-normal text-slate-400">×10⁶/µL</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <FlagText
                      tone={latestFlags.rbcFlag === 'within' ? 'ok' : 'review'}
                      label={
                        latestFlags.rbcFlag === 'low'
                          ? 'Below range'
                          : latestFlags.rbcFlag === 'high'
                          ? 'Above range'
                          : 'In range'
                      }
                    />
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {selectedSummary.effectiveRanges.rbcMin.toFixed(1)}–
                      {selectedSummary.effectiveRanges.rbcMax.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <ShieldAlert className="h-3.5 w-3.5 text-emerald-300" />
                      White Blood Cell (WBC)
                    </div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                      {selectedSummary.latest.wbc.toFixed(2)}
                      <span className="ml-1 text-xs font-normal text-slate-400">×10³/µL</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <FlagText
                      tone={latestFlags.wbcFlag === 'within' ? 'ok' : 'review'}
                      label={
                        latestFlags.wbcFlag === 'low'
                          ? 'Below range'
                          : latestFlags.wbcFlag === 'high'
                          ? 'Above range'
                          : 'In range'
                      }
                    />
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      {selectedSummary.effectiveRanges.wbcMin.toFixed(1)}–
                      {selectedSummary.effectiveRanges.wbcMax.toFixed(1)}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <p className="text-sm text-slate-400">No measurements yet for this patient.</p>
              </div>
            )}

            <div className="mt-3 pt-4 border-t border-[#19304F] flex items-center gap-3">
              <button
                onClick={() => onNavigate('entry')}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-[#06131E] transition-colors hover:bg-teal-400 whitespace-nowrap"
              >
                <ClipboardPlus className="h-4 w-4" />
                Log Measurement
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#244167] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#142742] whitespace-nowrap"
              >
                <FileText className="h-4 w-4" />
                Report
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="rounded-xl border border-[#19304F] bg-[#0C182B] p-10 text-center">
          <h2 className="text-base font-semibold text-slate-100">No patients registered</h2>
          <p className="mt-2 text-sm text-slate-400">
            Add a patient in Patient Management or import an Excel (.xlsx) workbook to begin monitoring.
          </p>
          <button
            onClick={() => onNavigate('patients')}
            className="mt-4 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-[#06131E] hover:bg-teal-400"
          >
            Go to Patient Management
          </button>
        </div>
      )}

      {/* Lower Split: Patient Overview Strip + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#19304F] px-6 py-4">
            <h2 className="text-base font-semibold text-slate-100">Registered patients</h2>
            <button
              onClick={() => onNavigate('patients')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              Manage all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#19304F] text-xs text-slate-400">
                  <th className="py-3 pl-6 pr-3 font-medium">Patient</th>
                  <th className="px-3 py-3 font-medium text-right">Temp (°C)</th>
                  <th className="px-3 py-3 font-medium text-right">Weight Δ%</th>
                  <th className="px-3 py-3 font-medium text-right">RBC / WBC</th>
                  <th className="pl-3 pr-6 py-3 font-medium text-right">Active alerts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152842]">
                {summaries.map((s) => {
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
                        <div className="font-mono text-xs text-slate-400">{s.patient.id}</div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-200">
                        {s.latest ? s.latest.temperature.toFixed(1) : '—'}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono tabular-nums ${
                          s.weightChangePct === null
                            ? 'text-slate-400'
                            : s.weightChangePct <= -config.weightLossWarnPct ||
                              s.weightChangePct >= config.weightGainWarnPct
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {s.weightChangePct !== null ? formatWeightChange(s.weightChangePct) : '—'}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {s.latest ? `${s.latest.rbc.toFixed(2)} / ${s.latest.wbc.toFixed(2)}` : '—'}
                      </td>
                      <td className="pl-3 pr-6 py-3.5 text-right">
                        {s.activeAlerts.length > 0 ? (
                          <FlagText
                            tone={
                              s.activeAlerts.some((a) => a.severity === 'review')
                                ? 'review'
                                : 'monitor'
                            }
                            label={`${s.activeAlerts.length} active`}
                            compact
                          />
                        ) : (
                          <FlagText tone="ok" label="Clear" compact />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-[#19304F] bg-[#0C182B] xl:col-span-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-[#19304F] px-6 py-4">
            <h2 className="text-base font-semibold text-slate-100">Recent activity</h2>
            <button
              onClick={() => onNavigate('analysis')}
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
            >
              View alerts
            </button>
          </div>
          <div className="divide-y divide-[#152842] px-6">
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">No recent activity yet.</p>
            ) : (
              recentActivity.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectPatient(item.patientId);
                    onNavigate(item.kind === 'alert' ? 'analysis' : 'reports');
                  }}
                  className="flex w-full items-start justify-between gap-4 py-3.5 text-left transition-colors hover:opacity-90"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400 truncate">
                      {item.patientName} · <span className="font-mono">{item.detail}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs text-slate-400 tabular-nums">
                      {formatDateAxis(item.date)}
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] font-medium ${
                        item.tone === 'review'
                          ? 'text-rose-300'
                          : item.tone === 'monitor'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {item.tone === 'review'
                        ? 'Review'
                        : item.tone === 'monitor'
                        ? 'Monitor'
                        : 'In range'}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
