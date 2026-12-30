import { VALUE_INFO, type ValueKey } from '../domain/nutrients';
import { formatPercent } from './format';

/** "47 % Eisen, 33 % Zink". Mehr als der Bedarf braucht keine genaue Zahl. */
export const describeDelivers = (
  delivers: readonly { key: ValueKey; share: number }[],
  limit = 2,
) =>
  delivers
    .slice(0, limit)
    .map(
      ({ key, share }) =>
        `${share > 1 ? `über ${formatPercent(1)}` : formatPercent(share)} ${VALUE_INFO[key].label}`,
    )
    .join(', ');
