import { RayfinClient } from '@microsoft/rayfin-client';
import type { AppSchema } from '../../rayfin/data/schema.js';

// Functions schema — matches the auto-generated types from rayfin/functions/src/types.ts
// When Functions CLI is installed, this will be auto-generated. For now we define it inline.
type AppFunctionsSchema = {
  refreshEngagements: {
    input: Record<string, never>;
    output: { status: string; jobId: string | null };
  };
  getVolunteerStats: {
    input: Record<string, never>;
    output: {
      totalEngagements: number;
      totalParticipations: number;
      totalHours: number;
      uniqueVolunteers: number;
      topCities: Array<{ city: string; count: number }>;
      avgHoursPerVolunteer: number;
    };
  };
  writeVolunteerReport: {
    input: { reportName: string; csvContent: string };
    output: { filePath: string; sizeBytes: number };
  };
};

export interface RayfinClientConfig {
  baseUrl: string;
  publishableKey: string;
  /** True when the API URL points at localhost. Exposed via {@link isLocalBackend}. */
  localDev: boolean;
}

let client: RayfinClient<AppSchema, AppFunctionsSchema> | null = null;
let localDev = false;

export function initRayfinClient(
  config: RayfinClientConfig
): RayfinClient<AppSchema, AppFunctionsSchema> {
  if (client) {
    throw new Error('Rayfin client is already initialized.');
  }
  client = new RayfinClient<AppSchema, AppFunctionsSchema>({
    baseUrl: config.baseUrl,
    publishableKey: config.publishableKey,
    useProxy: false,
    authStorage: true,
  });
  localDev = config.localDev;
  return client;
}

export function getRayfinClient(): RayfinClient<AppSchema, AppFunctionsSchema> {
  if (!client) {
    throw new Error(
      'Rayfin client not initialized. Call bootstrapAuth() first.'
    );
  }
  return client;
}

/** True when the app was bootstrapped against a localhost backend. */
export function isLocalBackend(): boolean {
  return localDev;
}
