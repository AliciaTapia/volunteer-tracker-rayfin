import {
  date,
  entity,
  int,
  role,
  text,
  uuid,
} from '@microsoft/rayfin-core';

export type EngagementStatus = 'published' | 'draft' | 'closed' | 'cancelled';
export type LocationType = 'on_location' | 'virtual' | 'both';

@entity()
@role('authenticated', '*')
export class Engagement {
  @uuid() id!: string;
  @text({ max: 200 }) title!: string;
  @text({ max: 2000, optional: true }) description?: string;
  @text({ max: 500, optional: true }) shortDescription?: string;
  @date() startDate!: Date;
  @date({ optional: true }) endDate?: Date;
  @text({ max: 20, optional: true }) status?: string;
  @text({ max: 20, optional: true }) locationType?: string;
  @text({ max: 200, optional: true }) city?: string;
  @text({ max: 200, optional: true }) stateProv?: string;
  @text({ max: 200, optional: true }) country?: string;
  @text({ max: 200, optional: true }) location?: string;
  @int({ optional: true }) shifts?: number;
  @int({ optional: true }) filledShifts?: number;
  @int({ optional: true }) minimum?: number;
  @int({ optional: true }) maximum?: number;
  @text({ max: 200, optional: true }) primaryContact?: string;
  @text({ max: 500, optional: true }) url?: string;
  @date() createdAt!: Date;
  @date() updatedAt!: Date;
}
