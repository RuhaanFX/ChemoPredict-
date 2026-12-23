import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ClipboardPlus, Menu, X, AlertTriangle } from 'lucide-react';
import { AppState, Measurement, PageId, Patient, ProtocolConfig } from './types';
import { createInitialSampleState } from './data/sampleData';
import { buildPatientSummaries } from './utils/analysis';
import { loadAppState, saveAppState } from './utils/storage';
import {
  downloadImportTemplate,
  exportFullWorkbook,
  parseExcelWorkbook,
} from './utils/excel';
import { Sidebar } from './components/Sidebar';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardPage } from './pages/DashboardPage';
import { PatientsPage } from './pages/PatientsPage';
import { DataEntryPage } from './pages/DataEntryPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { ReportsPage } from './pages/ReportsPage';

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of monitored patients, recent readings, and active protocol alerts',
  },
  patients: {
    title: 'Patient Management',
    subtitle: 'Register, edit, import, and inspect patient monitoring histories',
  },
  entry: {
    title: 'Health Data Entry',
    subtitle: 'Record body temperature, weight, RBC count, and WBC count with validation',
  },
  analysis: {
    title: 'Analysis & Alerts',
    subtitle: 'Configurable lab reference ranges, fever protocol rules, and warning log',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Patient monitoring charts, measurement history, and printable clinical summary',
  },
};

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    () => appState.patients[0]?.id ?? ''
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Keep selectedPatientId pointing to an existing patient
  useEffect(() => {
    if (
      appState.patients.length > 0 &&
      !appState.patients.some((p) => p.id === selectedPatientId)
    ) {
      setSelectedPatientId(appState.patients[0].id);
    }
  }, [appState.patients, selectedPatientId]);

  const summaries = useMemo(
    () =>
      buildPatientSummaries(
        appState.patients,
        appState.measurements,
        appState.config,
        appState.acknowledgedAlertIds
      ),
    [appState]
  );

  const allAlerts = useMemo(
    () =>
      summaries
        .flatMap((s) => s.allAlerts)
        .sort((a, b) => {
          const d = b.date.localeCompare(a.date);
          if (d !== 0) return d;
          if (a.severity !== b.severity) return a.severity === 'review' ? -1 : 1;
          return a.patientId.localeCompare(b.patientId);
        }),
    [summaries]
  );

  const allActiveAlerts = useMemo(() => {
    const ack = new Set(appState.acknowledgedAlertIds);
    return allAlerts.filter((a) => !ack.has(a.id));
  }, [allAlerts, appState.acknowledgedAlertIds]);

  const showToast = (kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  };

  const handleSavePatient = (patient: Patient, isEdit: boolean): string | null => {
    if (!isEdit && appState.patients.some((p) => p.id === patient.id)) {
      return `A patient with ID "${patient.id}" already exists.`;
    }
    setAppState((prev) => ({
      ...prev,
      patients: isEdit
        ? prev.patients.map((p) => (p.id === patient.id ? patient : p))
        : [...prev.patients, patient],
    }));
    showToast(
      'success',
      isEdit ? `Updated patient ${patient.name} (${patient.id}).` : `Registered ${patient.name} (${patient.id}).`
    );
    return null;
  };

  const handleDeletePatient = (id: string) => {
    setAppState((prev) => ({
      ...prev,
      patients: prev.patients.filter((p) => p.id !== id),
      measurements: prev.measurements.filter((m) => m.patientId !== id),
    }));
    showToast('success', `Removed patient ${id} and associated measurements.`);
  };

  const handleSaveMeasurement = (measurement: Measurement, isEdit: boolean) => {
    setAppState((prev) => ({
      ...prev,
      measurements: isEdit
        ? prev.measurements.map((m) => (m.id === measurement.id ? measurement : m))
        : [...prev.measurements, measurement],
    }));
  };

  const handleDeleteMeasurement = (id: string) => {
    setAppState((prev) => ({
      ...prev,
      measurements: prev.measurements.filter((m) => m.id !== id),
    }));
    showToast('success', 'Measurement removed and alerts recalculated.');
  };

  const handleToggleAcknowledge = (alertId: string) => {
    setAppState((prev) => {
      const exists = prev.acknowledgedAlertIds.includes(alertId);
      return {
        ...prev,
        acknowledgedAlertIds: exists
          ? prev.acknowledgedAlertIds.filter((x) => x !== alertId)
          : [...prev.acknowledgedAlertIds, alertId],
      };
    });
  };

  const handleUpdateConfig = (next: ProtocolConfig) => {
    setAppState((prev) => ({ ...prev, config: next }));
  };

  const handleResetSampleData = () => {
    const fresh = createInitialSampleState();
    setAppState(fresh);
    setSelectedPatientId(fresh.patients[0]?.id ?? '');
    setResetDialogOpen(false);
    showToast('success', 'Sample patient records and default protocol settings restored.');
  };

  const handleExportWorkbook = () => {
    try {
      exportFullWorkbook(appState);
      showToast('success', 'Exported CHEMOPREDICT_Records.xlsx.');
    } catch {
      showToast('error', 'Failed to export Excel workbook.');
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const result = await parseExcelWorkbook(file);
      if (result.importedPatientsCount === 0 && result.importedMeasurementsCount === 0) {
        showToast(
          'error',
          result.warnings[0] ?? 'No valid patient or measurement rows were found in the file.'
        );
        return;
      }

      setAppState((prev) => {
        const patientMap = new Map(prev.patients.map((p) => [p.id, p]));
        for (const p of result.patients) {
          patientMap.set(p.id, p);
        }

        const measurementMap = new Map(prev.measurements.map((m) => [m.id, m]));
        for (const m of result.measurements) {
          if (patientMap.has(m.patientId)) {
            measurementMap.set(m.id, m);
          }
        }

        return {
          ...prev,
          patients: Array.from(patientMap.values()),
          measurements: Array.from(measurementMap.values()),
        };
      });

      if (result.patients[0]) {
        setSelectedPatientId(result.patients[0].id);
      }

      const skippedSuffix =
        result.skippedRowsCount > 0 ? ` (${result.skippedRowsCount} invalid rows skipped)` : '';
      showToast(
        'success',
        `Imported ${result.importedPatientsCount} patients and ${result.importedMeasurementsCount} measurements${skippedSuffix}.`
      );
    } catch {
      showToast('error', 'Could not read that Excel file. Please upload a valid .xlsx workbook.');
    }
  };

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <div className="flex min-h-screen bg-[#08111F] text-slate-100 print-shell">
      {/* Hidden Excel File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Collapsible Sidebar */}
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeAlertCount={allActiveAlerts.length}
        onImportClick={handleImportClick}
        onExportClick={handleExportWorkbook}
        onResetClick={() => setResetDialogOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#19304F] bg-[#08111F]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-300 hover:bg-[#13243E] hover:text-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-slate-50 leading-tight">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {appState.patients.length > 0 && activePage !== 'reports' && (
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                aria-label="Focused patient"
                className="hidden sm:block max-w-[230px] rounded-lg border border-[#1E3557] bg-[#0C182B] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {appState.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {p.name}
                  </option>
                ))}
              </select>
            )}

            {activePage !== 'entry' && (
              <button
                onClick={() => setActivePage('entry')}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-3.5 py-2 text-xs font-semibold text-[#06131E] transition-colors hover:bg-teal-400 whitespace-nowrap shrink-0"
              >
                <ClipboardPlus className="h-4 w-4" />
                <span className="hidden sm:inline">Log Measurement</span>
                <span className="sm:hidden">Log</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Subtitle & Content */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:p-0 print:max-w-none">
          <p className="no-print mb-5 text-sm text-slate-400">{pageMeta.subtitle}</p>

          {activePage === 'dashboard' && (
            <DashboardPage
              summaries={summaries}
              allActiveAlerts={allActiveAlerts}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              config={appState.config}
              onNavigate={setActivePage}
              totalMeasurementsCount={appState.measurements.length}
            />
          )}

          {activePage === 'patients' && (
            <PatientsPage
              summaries={summaries}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              config={appState.config}
              onSavePatient={handleSavePatient}
              onDeletePatient={handleDeletePatient}
              onNavigate={setActivePage}
              onImportClick={handleImportClick}
              onExportClick={handleExportWorkbook}
              onDownloadTemplate={() => {
                downloadImportTemplate();
                showToast('success', 'Downloaded CHEMOPREDICT_Import_Template.xlsx.');
              }}
            />
          )}

          {activePage === 'entry' && (
            <DataEntryPage
              summaries={summaries}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              config={appState.config}
              onSaveMeasurement={handleSaveMeasurement}
              onDeleteMeasurement={handleDeleteMeasurement}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'analysis' && (
            <AnalysisPage
              summaries={summaries}
              allAlerts={allAlerts}
              acknowledgedAlertIds={appState.acknowledgedAlertIds}
              onToggleAcknowledge={handleToggleAcknowledge}
              config={appState.config}
              onUpdateConfig={handleUpdateConfig}
              onSelectPatient={setSelectedPatientId}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              summaries={summaries}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              config={appState.config}
              acknowledgedAlertIds={appState.acknowledgedAlertIds}
            />
          )}
        </main>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl ${
            toast.kind === 'error'
              ? 'border-rose-400/40 bg-[#1B1220] text-rose-200'
              : 'border-teal-400/35 bg-[#0D2129] text-teal-100'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
          )}
          <span className="leading-snug">{toast.text}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-100"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Reset Sample Data Confirmation */}
      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset sample data?"
        description="This will replace all current patients, measurements, acknowledged alerts, and protocol settings with the original five fictional sample patient records."
        confirmLabel="Reset Data"
        destructive
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={handleResetSampleData}
      />
    </div>
  );
}
