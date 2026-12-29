import { normalizeOpponentName } from '@/lib/match-search';

export function uniqueOpponentNames(names: string[]): string[] {
    const byKey = new Map<string, string>();
    for (const name of names) {
        const key = normalizeOpponentName(name ?? '');
        if (key && !byKey.has(key)) byKey.set(key, name.trim());
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'ja'));
}

function editDistance(first: string, second: string): number {
    let previous = Array.from({ length: second.length + 1 }, (_, index) => index);
    for (let row = 1; row <= first.length; row++) {
        const current = [row];
        for (let column = 1; column <= second.length; column++) {
            current.push(Math.min(previous[column] + 1, current[column - 1] + 1,
                previous[column - 1] + (first[row - 1] === second[column - 1] ? 0 : 1)));
        }
        previous = current;
    }
    return previous[second.length];
}

/** 候補を表示するためだけの判定。統合・別名の自動登録には使わない。 */
function isSimilar(first: string, second: string): boolean {
    const a = normalizeOpponentName(first);
    const b = normalizeOpponentName(second);
    if (!a || !b || a === b) return false;
    const shorter = Math.min(a.length, b.length);
    if (shorter >= 3 && Math.abs(a.length - b.length) <= 4 && (a.includes(b) || b.includes(a))) return true;
    const withoutMarkers = (name: string) => name.replace(/^(fc|sc|afc)/, '').replace(/(fc|sc|jr|ジュニア)$/, '');
    const aa = withoutMarkers(a);
    const bb = withoutMarkers(b);
    if (aa.length >= 3 && aa === bb) return true;
    return shorter >= 4 && Math.abs(a.length - b.length) <= 2 && editDistance(a, b) <= (shorter >= 6 ? 2 : 1);
}

export function similarOpponentNames(canonical: string, names: string[]): string[] {
    return uniqueOpponentNames(names).filter(name => isSimilar(canonical, name));
}

export interface OpponentHistoryNames {
    names: string[];
    failedGrades: string[];
}

/** 設定画面専用。既存の学年・試合取得APIから対戦相手名だけを取り出す。 */
export async function loadOpponentHistoryNames(fetcher: typeof fetch = fetch): Promise<OpponentHistoryNames> {
    const gradeResponse = await fetcher('/api/grades');
    if (!gradeResponse.ok) throw new Error('学年一覧を取得できませんでした');
    const grades: { name: string }[] = await gradeResponse.json();
    if (!Array.isArray(grades)) throw new Error('学年一覧の形式が不正です');
    const outcomes = await Promise.allSettled(grades.map(async grade => {
        const response = await fetcher(`/api/matches?grade=${encodeURIComponent(grade.name)}`);
        if (!response.ok) throw new Error('試合履歴を取得できませんでした');
        const data: { matches: { opponentName?: string }[] } = await response.json();
        if (!Array.isArray(data.matches)) throw new Error('試合履歴の形式が不正です');
        return data.matches.flatMap(match => typeof match.opponentName === 'string' ? [match.opponentName] : []);
    }));
    return {
        names: uniqueOpponentNames(outcomes.flatMap(outcome => outcome.status === 'fulfilled' ? outcome.value : [])),
        failedGrades: grades.filter((_, index) => outcomes[index].status === 'rejected').map(grade => grade.name),
    };
}
