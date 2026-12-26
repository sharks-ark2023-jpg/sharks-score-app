'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Match } from '@/types';
import { hasRecordedScore, summarizeOpponents, type OpponentMatchFilter } from '@/lib/opponent-stats';

const resultLabels = { win: '勝利', draw: '引分', loss: '敗戦' } as const;

export default function OpponentStats({ matches, gradeId }: { matches: Match[]; gradeId: string }) {
    const opponents = summarizeOpponents(matches);
    const [selectedKey, setSelectedKey] = useState('');
    const [filter, setFilter] = useState<OpponentMatchFilter>('all');
    const opponent = opponents.find(item => item.key === selectedKey) ?? opponents[0];
    const selected = opponent && (filter === 'all' ? opponent : summarizeOpponents(matches, filter).find(item => item.key === opponent.key) ?? {
        ...opponent, total: 0, win: 0, draw: 0, loss: 0, scored: 0, conceded: 0, scoreCount: 0, winRate: 0, recent: [],
    });

    return (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="opponent-stats-title">
            <div>
                <h2 id="opponent-stats-title" className="text-base font-bold text-slate-900">対戦相手別の通算成績</h2>
                <p className="mt-1 text-xs text-slate-600">記録済みの終了試合・全期間</p>
            </div>
            {!selected ? (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">集計できる対戦記録がありません。</p>
            ) : (
                <>
                    <label className="block space-y-1 text-sm font-bold text-slate-700">
                        対戦相手
                        <select aria-label="通算成績の対戦相手" value={selected.key} onChange={event => setSelectedKey(event.target.value)}
                            className="block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base">
                            {opponents.map(opponent => <option key={opponent.key} value={opponent.key}>{opponent.name}（{opponent.total}試合）</option>)}
                        </select>
                    </label>
                    <div role="group" aria-label="通算成績の試合種別" className="grid grid-cols-3 gap-2">
                        {([['all', '全試合'], ['tournament', '公式戦'], ['friendly', 'TM']] as const).map(([value, label]) => (
                            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
                                className={`min-h-11 rounded-lg border px-2 text-sm font-bold ${filter === value ? 'border-sharks-green bg-sharks-green text-white' : 'border-slate-300 bg-white text-slate-700'}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className="rounded-xl bg-sharks-navy p-4 text-white">
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-bold">通算 {selected.total}試合</span>
                            <span className="text-sm">勝率 <strong className="ml-1 text-2xl text-sharks-accent">{selected.total ? `${selected.winRate}%` : '—'}</strong></span>
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                            {([
                                ['勝利', selected.win, 'text-sharks-accent'],
                                ['引分', selected.draw, 'text-white/80'],
                                ['敗戦', selected.loss, 'text-red-300'],
                            ] as const).map(([label, total, color]) => (
                                <div key={label} className="rounded-lg bg-white/10 px-2 py-2">
                                    <strong className={`block text-3xl font-bold tabular-nums ${color}`}>{total}</strong>
                                    <span className="text-xs text-white/90">{label}</span>
                                </div>
                            ))}
                        </div>
                        <p className="mt-3 text-sm">得点 {selected.scored}　/　失点 {selected.conceded}</p>
                        {selected.scoreCount < selected.total && <p className="mt-1 text-xs text-white/80">得失点はスコア記録のある{selected.scoreCount}試合分</p>}
                    </div>
                    <div>
                        <h3 className="mb-2 text-sm font-bold text-slate-700">直近の対戦（最大5試合）</h3>
                        {selected.total === 0 && <p className="py-3 text-sm text-slate-600">選択した試合種別の対戦記録はありません。</p>}
                        <ul className="divide-y divide-slate-200">
                            {selected.recent.map(match => (
                                <li key={match.matchId}>
                                    <Link href={`/grade/${encodeURIComponent(gradeId)}/match/${encodeURIComponent(match.matchId)}/view`}
                                        className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm">
                                        <span className="text-slate-600">
                                            {match.matchDate || '日付未記録'} <span className="ml-1 text-xs text-slate-500">{match.matchType === 'tournament' ? '公式戦' : 'TM'}</span>
                                        </span>
                                        <span className="font-bold text-slate-900">{hasRecordedScore(match) ? `${match.ourScore} − ${match.opponentScore}` : 'スコア不明'}　{resultLabels[match.result]}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <p className="text-xs text-slate-600">勝敗は試合に記録された結果を使用します。</p>
                </>
            )}
        </section>
    );
}
