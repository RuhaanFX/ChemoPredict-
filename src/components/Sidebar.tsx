import React from 'react';
import {
  Activity,
  AlertTriangle,
  ClipboardPlus,
  Download,
  FileText,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { PageId } from '../types';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeAlertCount: number;
  onImportClick: () => void;
  onExportClick: () => void;
  onResetClick: () => void;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'entry', label: 'Health Data Entry', icon: ClipboardPlus },
  { id: 'analysis', label: 'Analysis & Alerts', icon: AlertTriangle },
  { id: 'reports', label: 'Reports', icon: FileText },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  activeAlertCount,
  onImportClick,
  onExportClick,
  onResetClick,
}) => {
  const handleSelect = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-[#040A14]/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#19304F] bg-[#0B1526] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'w-[256px]'}`}
        aria-label="Primary navigation"
      >
        {/* Brand row */}
        <div
          className={`flex h-16 items-center border-b border-[#19304F] ${
            collapsed ? 'lg:justify-center lg:px-0 px-5 justify-between' : 'justify-between px-5'
          }`}
        >
          <button
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-3 text-left focus-visible:rounded-lg"
            title="CHEMOPREDICT"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-300 border border-teal-400/25">
              <Activity className="h-5 w-5" />
            </div>
            <div className={collapsed ? 'lg:hidden' : 'block'}>
              <div className="text-[15px] font-bold tracking-tight text-slate-50 leading-none">
                CHEMOPREDICT
              </div>
              <div className="mt-1 text-[11px] text-slate-400 leading-none whitespace-nowrap">
                Patient Monitoring
              </div>
            </div>
          </button>

          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#13243E] hover:text-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                    collapsed ? 'lg:justify-center lg:px-0' : 'justify-between'
                  } ${
                    isActive
                      ? 'bg-teal-500/12 text-teal-200 border border-teal-400/25'
                      : 'border border-transparent text-slate-300 hover:bg-[#12223A] hover:text-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive ? 'text-teal-300' : 'text-slate-400 group-hover:text-cyan-300'
                      }`}
                    />
                    <span
                      className={`truncate whitespace-nowrap ${collapsed ? 'lg:hidden' : 'block'}`}
                    >
                      {item.label}
                    </span>
                  </span>
                  {item.id === 'analysis' && activeAlertCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums text-amber-300 ${
                        collapsed ? 'lg:hidden' : 'block'
                      }`}
                    >
                      {activeAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Data utilities */}
        <div className="border-t border-[#19304F] px-3 py-4 space-y-1">
          <button
            onClick={onImportClick}
            title={collapsed ? 'Import Excel (.xlsx)' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#12223A] hover:text-cyan-200 ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <Upload className="h-4 w-4 shrink-0 text-slate-400" />
            <span className={`whitespace-nowrap ${collapsed ? 'lg:hidden' : 'block'}`}>
              Import Excel (.xlsx)
            </span>
          </button>

          <button
            onClick={onExportClick}
            title={collapsed ? 'Export Excel (.xlsx)' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#12223A] hover:text-teal-200 ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <Download className="h-4 w-4 shrink-0 text-slate-400" />
            <span className={`whitespace-nowrap ${collapsed ? 'lg:hidden' : 'block'}`}>
              Export Excel (.xlsx)
            </span>
          </button>

          <button
            onClick={onResetClick}
            title={collapsed ? 'Reset Sample Data' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-[#12223A] hover:text-rose-300 ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span className={`whitespace-nowrap ${collapsed ? 'lg:hidden' : 'block'}`}>
              Reset Sample Data
            </span>
          </button>

          <div className="pt-2 mt-2 border-t border-[#19304F] hidden lg:block">
            <button
              onClick={onToggleCollapse}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-[#12223A] hover:text-slate-100 ${
                collapsed ? 'justify-center px-0' : ''
              }`}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">Collapse Sidebar</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Educational prototype disclaimer */}
        {!collapsed && (
          <div className="border-t border-[#19304F] px-5 py-3 text-[11px] leading-relaxed text-slate-400 hidden lg:block">
            Educational prototype only. Not a diagnostic or treatment decision tool.
          </div>
        )}
      </aside>
    </>
  );
};
