/** How each block type is named and drawn in a design summary (shared links, Explore). */
import type { AppSpec } from '../spec/types';
import type { IconName } from '../ui/components';

export const BLOCK: Record<AppSpec['components'][number]['type'], { icon: IconName; kind: string }> = {
  heading: { icon: 'text-outline', kind: 'Heading' },
  text: { icon: 'reorder-four-outline', kind: 'Text' },
  stat: { icon: 'stats-chart-outline', kind: 'Stat' },
  chart: { icon: 'bar-chart-outline', kind: 'Chart' },
  checklist: { icon: 'checkbox-outline', kind: 'Checklist' },
  input: { icon: 'create-outline', kind: 'Field' },
  choice: { icon: 'radio-button-on-outline', kind: 'Choice' },
  ai: { icon: 'sparkles-outline', kind: 'AI action' },
  voice: { icon: 'mic-outline', kind: 'Voice chat' },
  reminder: { icon: 'alarm-outline', kind: 'Reminders' },
  save: { icon: 'checkmark-outline', kind: 'Save' },
  game: { icon: 'game-controller-outline', kind: 'Game' },
  random: { icon: 'dice-outline', kind: 'Dice & chance' },
  history: { icon: 'time-outline', kind: 'History' },
};
