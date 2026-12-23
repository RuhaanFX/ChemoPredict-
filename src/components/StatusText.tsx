import React from 'react';
import { AlertTriangle, CheckCircle2, TrendingDown, TrendingUp, Minus } from 'lucide-react';

export const FlagText: React.FC<{
  tone: 'ok' | 'monitor' | 'review';
  label: string;
  compact?: boolean;
}> = ({ tone, label, compact = false }) => {
  const colorClass =
    tone === 'review'
      ? 'text-rose-300'
      : tone === 'monitor'
      ? 'text-amber-300'
      : 'text-emerald-300';

  const Icon = tone === 'ok' ? CheckCircle2 : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
        compact ? 'text-xs' : 'text-xs'
      } ${colorClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export const TrendText: React.FC<{
  trend: 'increasing' | 'decreasing' | 'stable' | 'insufficient';
}> = ({ trend }) => {
  if (trend === 'decreasing') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 whitespace-nowrap">
        <TrendingDown className="h-3.5 w-3.5 shrink-0" />
        Decreasing
      </span>
    );
  }
  if (trend === 'increasing') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 whitespace-nowrap">
        <TrendingUp className="h-3.5 w-3.5 shrink-0" />
        Increasing
      </span>
    );
  }
  if (trend === 'stable') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 whitespace-nowrap">
        <Minus className="h-3.5 w-3.5 shrink-0" />
        Variable / stable
      </span>
    );
  }
  return <span className="text-xs text-slate-400 whitespace-nowrap">Insufficient data</span>;
};
