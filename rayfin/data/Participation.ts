import {
  date,
  decimal,
  entity,
  one,
  role,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

import { Engagement } from './Engagement.js';

export type ParticipationStatus = 'approved' | 'pending' | 'completed' | 'cancelled' | 'no_show';

@entity()
@role('authenticated', '*')
export class Participation {
  @uuid() id!: string;
  @text({ max: 200 }) title!: string;
  @text({ max: 200 }) contactName!: string;
  @uuid() engagement_id!: string;
  @one(() => Engagement, { optional: true }) engagement?: Engagement;
  @date() startDate!: Date;
  @date({ optional: true }) endDate?: Date;
  @decimal({ optional: true }) hours?: number;
  @set('approved', 'pending', 'completed', 'cancelled', 'no_show') status!: ParticipationStatus;
  @text({ max: 500, optional: true }) description?: string;
  @date() createdAt!: Date;
}
