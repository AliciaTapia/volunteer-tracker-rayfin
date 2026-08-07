import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getRayfinClient } from '@/services/rayfinClient';
import seedData from '@/data/volunteer-seed.json';

type SeedStatus = 'idle' | 'seeding' | 'done' | 'error';

export function AdminPage() {
  const [status, setStatus] = useState<SeedStatus>('idle');
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const addLog = (msg: string) => setLog((prev) => [...prev, msg]);

  async function handleSeed() {
    setStatus('seeding');
    setLog([]);
    setError(null);

    try {
      const client = getRayfinClient();

      // Seed engagements
      const engagements = seedData.Engagement;
      addLog(`Seeding ${engagements.length} engagements...`);

      for (let i = 0; i < engagements.length; i++) {
        const e = engagements[i];
        await client.data.Engagement.create({
          title: e.title,
          description: e.description ?? '',
          shortDescription: e.shortDescription ?? '',
          startDate: new Date(e.startDate),
          endDate: e.endDate ? new Date(e.endDate) : new Date(e.startDate),
          status: e.status as any,
          locationType: e.locationType as any,
          city: e.city ?? '',
          stateProv: e.stateProv ?? '',
          country: e.country ?? '',
          location: e.location ?? '',
          shifts: e.shifts,
          filledShifts: e.filledShifts ?? 0,
          minimum: e.minimum ?? 0,
          maximum: e.maximum ?? 0,
          primaryContact: e.primaryContact ?? '',
          createdAt: new Date(e.createdAt),
          updatedAt: new Date(e.updatedAt),
        });
        addLog(`  ✅ ${i + 1}/${engagements.length}: ${e.title}`);
      }

      // Get created engagements to map IDs for participations
      const created = await client.data.Engagement
        .select(['id', 'title'])
        .first(100)
        .execute();

      const titleToId = new Map(created.map((e: any) => [e.title, e.id]));

      // Seed participations
      const participations = seedData.Participation;
      addLog(`Seeding ${participations.length} participations...`);

      // Map seed engagement_id to the engagement title from seed data
      const seedIdToTitle = new Map(
        engagements.map((e) => [e.id, e.title])
      );

      for (let i = 0; i < participations.length; i++) {
        const p = participations[i];
        const engTitle = seedIdToTitle.get(p.engagement_id);
        const realEngId = engTitle ? titleToId.get(engTitle) : null;

        if (!realEngId) {
          addLog(`  ⚠️ Skipping "${p.title}" — no matching engagement`);
          continue;
        }

        await (client.data.Participation.create as any)({
          title: p.title,
          contactName: p.contactName,
          engagement_id: realEngId,
          startDate: new Date(p.startDate),
          endDate: p.endDate ? new Date(p.endDate) : new Date(p.startDate),
          hours: p.hours ?? 0,
          status: p.status as any,
          description: '',
          createdAt: new Date(p.createdAt),
        });
        addLog(`  ✅ ${i + 1}/${participations.length}: ${p.title}`);
      }

      addLog(`🎉 Done! Seeded ${engagements.length} engagements and ${participations.length} participations.`);
      setStatus('done');
    } catch (err: any) {
      console.error('Seed error:', err);
      setError(err.message || 'Failed to seed data');
      setStatus('error');
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">⚙️ Admin — Seed Data</h1>
          <Link to="/" className="text-indigo-600 hover:text-indigo-800 text-sm">
            ← Back to app
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <p className="text-sm text-gray-600 mb-4">
            This will insert <strong>15 volunteer engagements</strong> and <strong>4 participations</strong> from
            your Dynamics 365 data into the Rayfin SQL Database via GraphQL.
          </p>

          <button
            onClick={handleSeed}
            disabled={status === 'seeding'}
            className={`px-4 py-2 rounded-md text-white font-medium ${
              status === 'seeding'
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {status === 'seeding' ? '⏳ Seeding...' : '🌱 Seed Data'}
          </button>
        </div>

        {log.length > 0 && (
          <div className="bg-gray-900 text-green-400 rounded-lg p-4 font-mono text-xs max-h-96 overflow-y-auto">
            {log.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {status === 'done' && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-green-700 text-sm">
              ✅ Data seeded successfully! <Link to="/" className="underline font-medium">Go to app →</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
