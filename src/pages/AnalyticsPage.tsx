import { useEffect, useMemo, useState } from 'react';
import { getRayfinClient } from '@/services/rayfinClient';

import type { Engagement } from '../../rayfin/data/Engagement';
import type { Participation } from '../../rayfin/data/Participation';

// ── Helpers ──────────────────────────────────────────────────────────────────

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

function monthLabel(d: Date | string) {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6'];

const LOCATION_LABELS: Record<string, string> = {
  on_location: 'On Location',
  virtual: 'Virtual',
  both: 'Both',
};

const STATUS_COLORS: Record<string, string> = {
  approved: '#10b981',
  pending: '#f59e0b',
  completed: '#6366f1',
  cancelled: '#ef4444',
  no_show: '#9ca3af',
};

// ── Bar Chart ────────────────────────────────────────────────────────────────

function BarChart({ data, color }: { data: { label: string; value: number }[]; color?: string }) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-2">
      {data.map((d, i) => (
        <div key={d.label} className="flex items-center gap-3">
          <span className="text-xs text-gray-500 w-24 text-right truncate" title={d.label}>
            {d.label}
          </span>
          <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
            <div
              className="h-full rounded-full flex items-center justify-end pr-2 text-xs font-medium text-white transition-all duration-500"
              style={{
                width: `${pct(d.value, maxVal)}%`,
                minWidth: d.value > 0 ? '2rem' : '0',
                backgroundColor: color || COLORS[i % COLORS.length],
              }}
            >
              {d.value}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Donut Chart ──────────────────────────────────────────────────────────────

function DonutChart({
  data,
  size = 160,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="text-gray-400 text-sm">No data</p>;

  // Build conic-gradient stops
  let cumulative = 0;
  const stops = data
    .filter((d) => d.value > 0)
    .map((d) => {
      const start = cumulative;
      cumulative += (d.value / total) * 360;
      return `${d.color} ${start}deg ${cumulative}deg`;
    })
    .join(', ');

  return (
    <div className="flex items-center gap-6">
      <div
        className="rounded-full flex-shrink-0"
        style={{
          width: size,
          height: size,
          background: `conic-gradient(${stops})`,
          WebkitMask: `radial-gradient(circle ${size * 0.32}px, transparent 99%, black 100%)`,
          mask: `radial-gradient(circle ${size * 0.32}px, transparent 99%, black 100%)`,
        }}
      />
      <div className="space-y-1">
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <div key={d.label} className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-sm flex-shrink-0" style={{ backgroundColor: d.color }} />
              <span className="text-gray-700">
                {d.label}: <strong>{d.value}</strong> ({pct(d.value, total)}%)
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}

// ── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon, accent }: { label: string; value: string | number; icon: string; accent: string }) {
  return (
    <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
      <div className="flex items-center gap-3 mb-1">
        <span className="text-xl">{icon}</span>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
      <p className={`text-3xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export function AnalyticsPage() {
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const client = getRayfinClient();
        const [eng, parts] = await Promise.all([
          client.data.Engagement
            .select(['id', 'title', 'startDate', 'city', 'locationType', 'status', 'shifts', 'filledShifts'])
            .orderBy({ startDate: 'asc' })
            .first(500)
            .execute(),
          client.data.Participation
            .select(['id', 'engagement_id', 'contactName', 'hours', 'status', 'startDate'])
            .first(500)
            .execute(),
        ]);
        setEngagements(eng);
        setParticipations(parts);
      } catch (err: any) {
        setError(err.message || 'Failed to load analytics data');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // ── Derived analytics ──────────────────────────────────────────────────────

  const analytics = useMemo(() => {
    const totalShifts = engagements.reduce((s, e) => s + (e.shifts || 0), 0);
    const filledShifts = engagements.reduce((s, e) => s + (e.filledShifts || 0), 0);
    const totalHours = participations.reduce((s, p) => s + (p.hours || 0), 0);
    const uniqueVolunteers = new Set(participations.map((p) => p.contactName)).size;

    // By city
    const byCityMap = new Map<string, number>();
    engagements.forEach((e) => {
      const city = e.city || 'Unknown';
      byCityMap.set(city, (byCityMap.get(city) || 0) + 1);
    });
    const byCity = [...byCityMap.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    // By location type
    const byLocMap = new Map<string, number>();
    engagements.forEach((e) => {
      const loc = e.locationType || 'unknown';
      byLocMap.set(loc, (byLocMap.get(loc) || 0) + 1);
    });
    const byLocationType = [...byLocMap.entries()].map(([key, value], i) => ({
      label: LOCATION_LABELS[key] || key,
      value,
      color: COLORS[i % COLORS.length],
    }));

    // Participation status
    const byStatusMap = new Map<string, number>();
    participations.forEach((p) => {
      byStatusMap.set(p.status, (byStatusMap.get(p.status) || 0) + 1);
    });
    const byStatus = [...byStatusMap.entries()].map(([key, value]) => ({
      label: key.charAt(0).toUpperCase() + key.slice(1),
      value,
      color: STATUS_COLORS[key] || '#9ca3af',
    }));

    // By month
    const byMonthMap = new Map<string, number>();
    engagements.forEach((e) => {
      const m = monthLabel(e.startDate);
      byMonthMap.set(m, (byMonthMap.get(m) || 0) + 1);
    });
    const byMonth = [...byMonthMap.entries()].map(([label, value]) => ({ label, value }));

    // Top volunteers by hours
    const volHoursMap = new Map<string, number>();
    participations.forEach((p) => {
      const name = p.contactName || 'Unknown';
      volHoursMap.set(name, (volHoursMap.get(name) || 0) + (p.hours || 0));
    });
    const topVolunteers = [...volHoursMap.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    return {
      totalShifts,
      filledShifts,
      fillRate: pct(filledShifts, totalShifts),
      totalHours,
      uniqueVolunteers,
      byCity,
      byLocationType,
      byStatus,
      byMonth,
      topVolunteers,
    };
  }, [engagements, participations]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <span className="text-sm text-gray-500">Loading analytics...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md text-center">
          <div className="text-3xl mb-3">⚠️</div>
          <h2 className="text-red-800 font-semibold mb-2">Error</h2>
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Analytics Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
              {engagements.length} engagements · {participations.length} participations
            </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard icon="🌟" label="Opportunities" value={engagements.length} accent="text-gray-800" />
          <StatCard icon="👥" label="Unique Volunteers" value={analytics.uniqueVolunteers} accent="text-indigo-600" />
          <StatCard icon="⏱" label="Total Hours" value={analytics.totalHours} accent="text-emerald-600" />
          <StatCard icon="📈" label="Shift Fill Rate" value={`${analytics.fillRate}%`} accent="text-amber-600" />
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* By City */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">📍 Opportunities by City</h2>
            {analytics.byCity.length > 0 ? (
              <BarChart data={analytics.byCity} />
            ) : (
              <p className="text-gray-400 text-sm">No city data</p>
            )}
          </div>

          {/* By Location Type */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">🗺️ Location Type Mix</h2>
            <DonutChart data={analytics.byLocationType} />
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Participation Status */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">📋 Participation Status</h2>
            <DonutChart data={analytics.byStatus} />
          </div>

          {/* By Month */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">📅 Opportunities by Month</h2>
            {analytics.byMonth.length > 0 ? (
              <BarChart data={analytics.byMonth} color="#6366f1" />
            ) : (
              <p className="text-gray-400 text-sm">No date data</p>
            )}
          </div>
        </div>

        {/* Charts Row 3 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Top Volunteers */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">🏆 Top Volunteers by Hours</h2>
            {analytics.topVolunteers.length > 0 ? (
              <BarChart data={analytics.topVolunteers} color="#10b981" />
            ) : (
              <p className="text-gray-400 text-sm">No participation hours logged yet</p>
            )}
          </div>

          {/* Shift Fill Gauge */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <h2 className="text-md font-semibold text-gray-800 mb-4">🎯 Shift Capacity</h2>
            <div className="flex flex-col items-center justify-center h-40">
              <div className="relative w-40 h-40">
                <svg viewBox="0 0 120 120" className="w-full h-full">
                  {/* Background arc */}
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#e5e7eb" strokeWidth="12" strokeDasharray="235.6" strokeDashoffset="0" transform="rotate(-90 60 60)" strokeLinecap="round" />
                  {/* Fill arc */}
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#6366f1" strokeWidth="12" strokeDasharray="235.6" strokeDashoffset={235.6 * (1 - analytics.fillRate / 100)} transform="rotate(-90 60 60)" strokeLinecap="round" className="transition-all duration-700" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-gray-800">{analytics.fillRate}%</span>
                  <span className="text-xs text-gray-500">filled</span>
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                {analytics.filledShifts} / {analytics.totalShifts} shifts
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
