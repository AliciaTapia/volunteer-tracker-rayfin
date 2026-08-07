import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/AuthContext';
import { useToast } from '@/components/Toast';
import { getRayfinClient } from '@/services/rayfinClient';

import type { Engagement } from '../../rayfin/data/Engagement';
import type { Participation } from '../../rayfin/data/Participation';

type Tab = 'opportunities' | 'participations';

const LOCATION_LABELS: Record<string, string> = {
  on_location: 'On Location',
  virtual: 'Virtual',
  both: 'Both',
};

const LOCATION_COLORS: Record<string, string> = {
  on_location: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  virtual: 'bg-purple-100 text-purple-800 border-purple-200',
  both: 'bg-amber-100 text-amber-800 border-amber-200',
};

function formatDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<Tab>('opportunities');
  const [opportunities, setOpportunities] = useState<Engagement[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingUp, setSigningUp] = useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const [engTitles, setEngTitles] = useState<Map<string, string>>(new Map());

  const fetchData = useCallback(async () => {
    try {
      const client = getRayfinClient();
      const [engagements, parts] = await Promise.all([
        client.data.Engagement
          .select(['id', 'title', 'description', 'shortDescription', 'startDate', 'endDate', 'location', 'city', 'locationType', 'status', 'shifts', 'filledShifts', 'primaryContact'])
          .orderBy({ startDate: 'asc' })
          .first(100)
          .execute(),
        client.data.Participation
          .select(['id', 'title', 'contactName', 'startDate', 'endDate', 'hours', 'status', 'engagement_id'])
          .orderBy({ startDate: 'desc' })
          .first(100)
          .execute(),
      ]);
      setOpportunities(engagements);
      setParticipations(parts);
      const titleMap = new Map<string, string>();
      engagements.forEach((e: Engagement) => titleMap.set(e.id, e.title));
      setEngTitles(titleMap);
    } catch (err: any) {
      console.error('Error fetching data:', err);
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleSignUp(engagement: Engagement) {
    setSigningUp(engagement.id);
    setSignupSuccess(null);
    try {
      const client = getRayfinClient();
      const displayName = user?.email || user?.id || 'Volunteer';
      await (client.data.Participation.create as any)({
        title: `${engagement.title} — Sign Up`,
        contactName: displayName,
        engagement_id: engagement.id,
        startDate: engagement.startDate,
        endDate: engagement.endDate || engagement.startDate,
        hours: 0,
        status: 'pending',
        description: '',
        createdAt: new Date(),
      });
      setSignupSuccess(engagement.id);
      showToast(`Successfully signed up for "${engagement.title}"!`, 'success');
      await fetchData();
      setTimeout(() => setSignupSuccess(null), 3000);
    } catch (err: any) {
      console.error('Sign up failed:', err);
      showToast(`Sign up failed: ${err.message}`, 'error');
    } finally {
      setSigningUp(null);
    }
  }

  // Derived data
  const cities = useMemo(() => {
    const set = new Set(opportunities.map(o => o.city).filter(Boolean) as string[]);
    return [...set].sort();
  }, [opportunities]);

  const filteredOpportunities = useMemo(() => {
    return opportunities.filter(opp => {
      if (search && !opp.title.toLowerCase().includes(search.toLowerCase()) &&
          !(opp.description || '').toLowerCase().includes(search.toLowerCase())) return false;
      if (cityFilter !== 'all' && opp.city !== cityFilter) return false;
      if (typeFilter !== 'all' && opp.locationType !== typeFilter) return false;
      return true;
    });
  }, [opportunities, search, cityFilter, typeFilter]);

  const totalHours = participations.reduce((sum, p) => sum + (p.hours || 0), 0);
  const myEngagementIds = new Set(participations.map((p) => p.engagement_id));

  if (loading) {
    return (
      <div className="px-4 sm:px-6 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Skeleton hero */}
          <div className="h-36 rounded-2xl bg-gradient-to-r from-gray-200 to-gray-100 animate-pulse mb-8" />
          {/* Skeleton stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white p-5 rounded-xl border border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-gray-100 animate-pulse" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3 w-20 bg-gray-100 rounded animate-pulse" />
                    <div className="h-6 w-12 bg-gray-200 rounded animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* Skeleton cards */}
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div className="h-5 w-2/3 bg-gray-200 rounded animate-pulse" />
                    <div className="h-4 w-full bg-gray-100 rounded animate-pulse" />
                    <div className="flex gap-4">
                      <div className="h-3 w-24 bg-gray-100 rounded animate-pulse" />
                      <div className="h-3 w-20 bg-gray-100 rounded animate-pulse" />
                      <div className="h-3 w-28 bg-gray-100 rounded animate-pulse" />
                    </div>
                  </div>
                  <div className="h-10 w-24 bg-gray-200 rounded-xl animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md text-center">
          <div className="text-3xl mb-3">⚠️</div>
          <h2 className="text-red-800 font-semibold mb-2">Error loading data</h2>
          <p className="text-red-600 text-sm">{error}</p>
          <p className="text-red-500 text-xs mt-3">Make sure you've run <code className="bg-red-100 px-1 rounded">rayfin up db apply</code> and seeded the data.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Hero banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 p-8 mb-8 text-white">
          <div className="relative z-10">
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">
              Find Your Next Volunteer Opportunity
            </h1>
            <p className="text-indigo-100 text-sm sm:text-base max-w-xl">
              Browse engagement opportunities from our community partners.
              Sign up for shifts and track your impact — all in one place.
            </p>
          </div>
          <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-lg">🌟</span>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Opportunities</p>
                <p className="text-2xl font-bold text-gray-800">{opportunities.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-lg">✋</span>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">My Sign-ups</p>
                <p className="text-2xl font-bold text-gray-800">{participations.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 text-lg">⏱</span>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Total Hours</p>
                <p className="text-2xl font-bold text-indigo-600">{totalHours}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
            <button
              onClick={() => setTab('opportunities')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'opportunities'
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              🌟 Opportunities ({filteredOpportunities.length})
            </button>
            <button
              onClick={() => setTab('participations')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'participations'
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              📋 My Sign-ups ({participations.length})
            </button>
          </div>
        </div>

        {/* Filters (opportunities tab only) */}
        {tab === 'opportunities' && (
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[200px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
              <input
                type="text"
                placeholder="Search opportunities..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none transition"
              />
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none"
            >
              <option value="all">All Cities</option>
              {cities.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none"
            >
              <option value="all">All Types</option>
              <option value="on_location">On Location</option>
              <option value="virtual">Virtual</option>
              <option value="both">Both</option>
            </select>
          </div>
        )}

        {/* Content */}
        {tab === 'opportunities' ? (
          <div className="space-y-4">
            {filteredOpportunities.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
                <div className="text-4xl mb-3">🔍</div>
                <p className="text-gray-500 text-lg mb-1">No opportunities found</p>
                <p className="text-gray-400 text-sm">
                  {search || cityFilter !== 'all' || typeFilter !== 'all'
                    ? 'Try adjusting your filters'
                    : 'Seed data via the Admin page'}
                </p>
              </div>
            ) : (
              filteredOpportunities.map((opp) => {
                const alreadySignedUp = myEngagementIds.has(opp.id);
                const isSigningUp = signingUp === opp.id;
                const justSignedUp = signupSuccess === opp.id;

                return (
                  <div key={opp.id} className="bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md hover:border-gray-200 transition-all overflow-hidden">
                    <div className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h3 className="text-lg font-semibold text-gray-800">{opp.title}</h3>
                            {opp.locationType && (
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${LOCATION_COLORS[opp.locationType] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                                {LOCATION_LABELS[opp.locationType] || opp.locationType}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                            {opp.description || opp.shortDescription || 'No description available.'}
                          </p>
                          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                            <span className="flex items-center gap-1">📍 {opp.city || opp.location || 'TBD'}</span>
                            <span className="flex items-center gap-1">📅 {formatDate(opp.startDate)}</span>
                            {opp.shifts != null && (
                              <span className="flex items-center gap-1">
                                👥 {opp.filledShifts || 0}/{opp.shifts} shifts
                                <span className="ml-1 inline-block h-1.5 w-16 rounded-full bg-gray-200 overflow-hidden">
                                  <span
                                    className="block h-full rounded-full bg-indigo-500 transition-all"
                                    style={{ width: `${Math.min(100, ((opp.filledShifts || 0) / (opp.shifts || 1)) * 100)}%` }}
                                  />
                                </span>
                              </span>
                            )}
                            {opp.primaryContact && <span className="flex items-center gap-1">👤 {opp.primaryContact}</span>}
                          </div>
                        </div>
                        <div className="flex-shrink-0">
                          {justSignedUp ? (
                            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-green-50 text-green-700 border border-green-200">
                              ✅ Signed up!
                            </span>
                          ) : alreadySignedUp ? (
                            <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-gray-50 text-gray-500 border border-gray-200">
                              ✓ Registered
                            </span>
                          ) : (
                            <button
                              onClick={() => handleSignUp(opp)}
                              disabled={isSigningUp}
                              className={`px-5 py-2.5 rounded-xl text-sm font-medium text-white shadow-sm transition-all ${
                                isSigningUp
                                  ? 'bg-gray-400 cursor-not-allowed'
                                  : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-md active:scale-95'
                              }`}
                            >
                              {isSigningUp ? '⏳ Signing up...' : '✋ Sign Up'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {participations.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
                <div className="text-4xl mb-3">📋</div>
                <p className="text-gray-500 text-lg mb-1">No sign-ups yet</p>
                <p className="text-gray-400 text-sm">Browse the Opportunities tab to find your first volunteer shift!</p>
              </div>
            ) : (
              participations.map((p) => (
                <div key={p.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-800 mb-1 truncate">{p.title}</h3>
                      <p className="text-sm text-gray-500">
                        <span className="font-medium text-indigo-600">{engTitles.get(p.engagement_id) || 'Unknown engagement'}</span>
                      </p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 mt-3">
                        <span>👤 {p.contactName}</span>
                        <span>📅 {formatDate(p.startDate)}</span>
                        <span>⏱ {p.hours || 0}h logged</span>
                      </div>
                    </div>
                    <span className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      p.status === 'completed' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                      p.status === 'approved' ? 'bg-green-50 text-green-700 border-green-200' :
                      p.status === 'pending' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                      p.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                      'bg-gray-50 text-gray-600 border-gray-200'
                    }`}>
                      {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
