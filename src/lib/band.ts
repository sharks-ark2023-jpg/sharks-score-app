import type { Match } from '@/types';

export function completedMatchesOnDate(matches: Match[], date: string): Match[] {
    return matches.filter(match => match.matchDate === date && !match.isLive);
}

export type BandFormat = 'simple' | 'detailed';

const NUMBERS = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩','⑪','⑫','⑬','⑭','⑮','⑯','⑰','⑱','⑲','⑳'];

function matchContext(match: Match) {
    const event = match.matchType === 'tournament' ? match.tournamentName || '公式戦・大会' : 'フレンドリー';
    const format = match.matchFormat === 'halves' ? '前後半' : `${match.matchDuration ?? 15}分１本`;
    return { event, venue: match.venueName || '', format };
}

export function generateBandText(matches: Match[], grade: string, date: string, format: BandFormat): string {
    const selected = completedMatchesOnDate(matches, date);
    if (!selected.length) return '（この日の試合記録がありません）';
    const d = new Date(date + 'T00:00:00+09:00');
    const japaneseDate = new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short',
    }).formatToParts(d);
    const part = (type: string) => japaneseDate.find(item => item.type === type)?.value ?? '';
    const dateStr = `${part('month')}月${part('day')}日(${part('weekday')})`;
    const lines = ['【試合結果】', grade];
    let previousContext = '';
    selected.forEach((match, index) => {
        const context = matchContext(match);
        const key = JSON.stringify(context);
        if (key !== previousContext) {
            if (index > 0) lines.push('');
            lines.push(index === 0 ? `${dateStr} ${context.event}` : context.event);
            if (context.venue) lines.push(`@${context.venue}`);
            lines.push(context.format);
            previousContext = key;
        }
        const num = NUMBERS[index] || `(${index + 1})`;
        const symbol = match.result === 'win' ? '○' : match.result === 'loss' ? '●' : '△';
        const score = `${match.ourScore}-${match.opponentScore}`;
        const scorers = (match.scorers || '').split(',').map(name => name.trim().replace(/^(.+)\((\d+)\)$/, '$1×$2')).filter(Boolean);
        const pk = match.pkInfo?.isPk && match.pkInfo.ourPkScore !== undefined && match.pkInfo.opponentPkScore !== undefined
            ? `（PK ${match.pkInfo.ourPkScore}-${match.pkInfo.opponentPkScore}）` : '';
        if (format === 'detailed') {
            lines.push(`${num} vs ${match.opponentName || '対戦相手未記録'}　${symbol} ${score}${pk}`);
            if (scorers.length) lines.push(`　得点：${scorers.join('、')}`);
        } else {
            lines.push(`${num}${symbol}${score}${pk}${scorers.length ? (scorers.length <= 3 ? '　' : '\n　') + scorers.join(' ') : ''}`);
        }
    });
    lines.push('', '〇〇コーチ、〇〇コーチご指導ありがとうございました。', '〇〇父、審判ありがとうございました。', '保護者の皆様、引率、撮影、応援のご協力ありがとうございました。', '', `${grade}マネ　〇〇、〇〇`, '#試合結果');
    return lines.join('\n');
}
