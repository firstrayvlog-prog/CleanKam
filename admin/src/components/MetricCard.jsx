import React from 'react';

export default function MetricCard({ title, value, sub, icon: Icon, iconBg, trend, loading }) {
  return (
    <div className="card p-5 flex items-start gap-4">
      {Icon && (
        <div className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center ${iconBg || 'bg-green-100'}`}>
          <Icon className="w-6 h-6 text-green-600" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-500 truncate">{title}</p>
        {loading ? (
          <div className="mt-1 h-8 w-24 bg-gray-200 rounded animate-pulse" />
        ) : (
          <p className="mt-1 text-2xl font-bold text-gray-900 truncate">{value ?? '—'}</p>
        )}
        {sub && !loading && (
          <p className="mt-0.5 text-xs text-gray-400">{sub}</p>
        )}
        {trend && !loading && (
          <p className={`mt-0.5 text-xs font-medium ${trend.positive ? 'text-green-600' : 'text-red-500'}`}>
            {trend.positive ? '▲' : '▼'} {trend.label}
          </p>
        )}
      </div>
    </div>
  );
}
