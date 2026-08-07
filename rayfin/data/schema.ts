import { Engagement } from './Engagement.js';
import { Participation } from './Participation.js';

export type AppSchema = {
  Engagement: Engagement;
  Participation: Participation;
};

export const schema = [Engagement, Participation];
