import type { Match } from '@/types';

export function completedMatchesOnDate(matches: Match[], date: string): Match[] {
    return matches.filter(match => match.matchDate === date && !match.isLive);
}
