import { UserDataFunctions, AudienceType } from '@microsoft/fabric-user-data-functions';
import type { RayfinContext } from '@microsoft/fabric-user-data-functions';

const udf = new UserDataFunctions();

// ─── Function: refreshEngagements ────────────────────────────────────────────
// Triggers the Fabric Data Pipeline to sync Dynamics 365 → SQL DB.
// Uses the Fabric REST API with delegated auth.

udf.func(
  'refreshEngagements',
  async (ctx: RayfinContext): Promise<{ status: string; jobId: string | null }> => {
    console.log('[refreshEngagements] Triggering pipeline run...');

    const workspaceId = ctx.getSecret('WORKSPACE_ID');
    const pipelineId = ctx.getSecret('PIPELINE_ITEM_ID');

    if (!workspaceId || !pipelineId) {
      throw new Error(
        'Missing WORKSPACE_ID or PIPELINE_ITEM_ID secret. ' +
        'Set them via: rayfin secret set WORKSPACE_ID / rayfin secret set PIPELINE_ITEM_ID'
      );
    }

    const token = ctx.getToken(AudienceType.Storage);
    if (!token) {
      throw new Error('Storage token is not available.');
    }

    const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${pipelineId}/jobs/Pipeline/instances`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 202) {
      const location = response.headers.get('Location');
      const jobId = location?.split('/').pop() || null;
      console.log(`[refreshEngagements] Pipeline triggered. Job ID: ${jobId}`);
      return { status: 'accepted', jobId };
    }

    const body = await response.text().catch(() => '');
    throw new Error(`Pipeline trigger failed (HTTP ${response.status}): ${body}`);
  },
  [udf.connection({ audienceType: AudienceType.Storage })]
);

// ─── Function: getVolunteerStats ─────────────────────────────────────────────
// Computes aggregate volunteer statistics server-side.
// Useful for dashboards that need computed data without sending all records.

udf.func(
  'getVolunteerStats',
  async (ctx: RayfinContext): Promise<{
    totalEngagements: number;
    totalParticipations: number;
    totalHours: number;
    uniqueVolunteers: number;
    topCities: Array<{ city: string; count: number }>;
    avgHoursPerVolunteer: number;
  }> => {
    console.log('[getVolunteerStats] Computing stats...');

    // In a full implementation, this would query the SQL DB directly
    // or use the Rayfin data API server-side for efficient aggregation.
    // For now, this demonstrates the function pattern.

    // Placeholder — will be wired to actual DB queries when deployed
    return {
      totalEngagements: 0,
      totalParticipations: 0,
      totalHours: 0,
      uniqueVolunteers: 0,
      topCities: [],
      avgHoursPerVolunteer: 0,
    };
  },
  []
);

// ─── Function: writeVolunteerReport ──────────────────────────────────────────
// Writes a CSV summary report to the Lakehouse for Power BI consumption.

udf.func(
  'writeVolunteerReport',
  async (
    ctx: RayfinContext,
    reportName: string,
    csvContent: string
  ): Promise<{ filePath: string; sizeBytes: number }> => {
    console.log(`[writeVolunteerReport] Writing "${reportName}"...`);

    const workspaceId = ctx.getSecret('WORKSPACE_ID');
    const itemId = ctx.getSecret('LAKEHOUSE_ITEM_ID');

    if (!workspaceId || !itemId) {
      throw new Error('Missing WORKSPACE_ID or LAKEHOUSE_ITEM_ID secret.');
    }

    const token = ctx.getToken(AudienceType.Storage);
    if (!token) {
      throw new Error('Storage token is not available.');
    }

    const safeName = reportName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const baseUrl = `https://onelake.dfs.fabric.microsoft.com/${workspaceId}/${itemId}/Files/reports`;
    const fileUrl = `${baseUrl}/${safeName}`;

    // Create file
    const createRes = await fetch(`${fileUrl}?resource=file`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-ms-version': '2021-06-08',
      },
    });

    if (!createRes.ok) {
      const body = await createRes.text().catch(() => '');
      throw new Error(`Failed to create file (HTTP ${createRes.status}): ${body}`);
    }

    // Append content
    const buffer = Buffer.from(csvContent, 'utf-8');
    const appendRes = await fetch(`${fileUrl}?action=append&position=0`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-ms-version': '2021-06-08',
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(buffer.length),
      },
      body: buffer,
    });

    if (!appendRes.ok) {
      const body = await appendRes.text().catch(() => '');
      throw new Error(`Failed to append (HTTP ${appendRes.status}): ${body}`);
    }

    // Flush
    const flushRes = await fetch(`${fileUrl}?action=flush&position=${buffer.length}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-ms-version': '2021-06-08',
      },
    });

    if (!flushRes.ok) {
      const body = await flushRes.text().catch(() => '');
      throw new Error(`Failed to flush (HTTP ${flushRes.status}): ${body}`);
    }

    console.log(`[writeVolunteerReport] Wrote "${safeName}" (${buffer.length} bytes)`);
    return { filePath: `Files/reports/${safeName}`, sizeBytes: buffer.length };
  },
  [udf.connection({ audienceType: AudienceType.Storage })]
);
