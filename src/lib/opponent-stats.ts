import type { Match } from '@/types';
import { normalizeOpponentName } from '@/lib/match-search';
import type { OpponentAliasGroup } from '@/lib/opponent-aliases';

export type OpponentMatchFilter = "all" | Match["matchType"];

export interface OpponentStats {
    key: string;
    name: string;
    total: number;
    win: number;
    draw: number;
    loss: number;
    scored: number;
    conceded: number;
    scoreCount: number;
    winRate: number;
    recent: Match[];
}

export function hasRecordedScore(match: Pick<Match, 'ourScore' | 'opponentScore'>): boolean {
    return Number.isFinite(match.ourScore) && Number.isFinite(match.opponentScore) && match.ourScore >= 0 && match.opponentScore >= 0;
}

/**
 * 非ライブかつ勝敗記録がある試合を集計する。
 * 表記の全角半角・空白・英字の大小と明示的に設定された別名を統合する。部分一致は使わない。
 */
export function summarizeOpponents(
    matches: Match[],
    filter: OpponentMatchFilter = 'all',
    aliases: OpponentAliasGroup[] = [],
): OpponentStats[] {
    const canonicalByName = new Map<string, OpponentAliasGroup>();
    for (const group of aliases) {
        for (const name of [group.canonical, ...group.aliases]) {
            canonicalByName.set(normalizeOpponentName(name), group);
        }
    }
    const completed = matches
        .filter(match => (filter === 'all' || match.matchType === filter) && !match.isLive && ['win', 'draw', 'loss'].includes(match.result) && normalizeOpponentName(match.opponentName ?? '').length > 0)
        .sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || ''));

    const groups = new Map<string, OpponentStats>();
    for (const match of completed) {
        const originalKey = normalizeOpponentName(match.opponentName);
        const group = canonicalByName.get(originalKey);
        const key = group ? normalizeOpponentName(group.canonical) : originalKey;
        let stats = groups.get(key);
        if (!stats) {
            stats = {
                key, name: group?.canonical ?? match.opponentName.trim(), total: 0, win: 0, draw: 0, loss: 0,
                scored: 0, conceded: 0, scoreCount: 0, winRate: 0, recent: [],
            };
            groups.set(key, stats);
        }
        stats.total++;
        stats[match.result]++;
        if (hasRecordedScore(match)) {
            stats.scored += match.ourScore;
            stats.conceded += match.opponentScore;
            stats.scoreCount++;
        }
        if (stats.recent.length < 5) stats.recent.push(match);
    }

    return [...groups.values()].map(stats => ({
        ...stats,
        winRate: Math.round(stats.win * 100 / stats.total),
    }));
}
