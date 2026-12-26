'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import type { GradeConfig, Match } from '@/types';
import MatchUpdatedAt from '@/components/MatchUpdatedAt';

const PREFERENCE_KEY = 'sharks:home-grades';
type Preference = { favorite?: string; last?: string };

function readPreference(): Preference {
    try {
        return JSON.parse(localStorage.getItem(PREFERENCE_KEY) || '{}') as Preference;
    } catch {
        return {};
    }
}

function LivePreview({ grade }: { grade: string }) {
    const { data } = useSWR<{ matches: Match[] }>(`/api/matches?grade=${encodeURIComponent(grade)}`, async url => {
        const response = await fetch(url);
        if (!response.ok) throw new Error('試合情報を取得できません');
        return response.json();
    }, { refreshInterval: 15_000 });

    const live = data?.matches?.filter(match => match.isLive) ?? [];
    if (!live.length) return null;

    return (
        <section className="space-y-2" aria-label="試合中">
            <h2 className="flex items-center gap-2 text-base font-bold text-red-700">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" /> 試合中
            </h2>
            {live.map(match => (
                <Link key={match.matchId} href={`/grade/${encodeURIComponent(grade)}/match/${encodeURIComponent(match.matchId)}/view`}
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-red-200 bg-white p-3 text-center">
                    <span className="text-sm font-bold">{grade}</span>
                    <strong className="font-bebas text-4xl tabular-nums">{match.ourScore} − {match.opponentScore}</strong>
                    <span className="text-sm font-bold [overflow-wrap:anywhere]">{match.opponentName}</span>
                    <div className="col-span-3">
                        <MatchUpdatedAt value={match.lastUpdated} />
                    </div>
                </Link>
            ))}
        </section>
    );
}

export default function GradeSelector() {
    const [grades, setGrades] = useState<GradeConfig[]>([]);
    const [preferences, setPreferences] = useState<Preference>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    function loadGrades() {
        setLoading(true);
        setError(false);
        fetch('/api/grades')
            .then(response => {
                if (!response.ok) throw new Error('学年情報を取得できません');
                return response.json();
            })
            .then((data: GradeConfig[]) => {
                if (!Array.isArray(data)) throw new Error('学年情報が不正です');
                setGrades(data);
                setPreferences(readPreference());
            })
            .catch(() => setError(true))
            .finally(() => setLoading(false));
    }

    useEffect(() => {
        const timer = window.setTimeout(loadGrades, 0);
        return () => window.clearTimeout(timer);
    }, []);

    function updatePreference(next: Preference) {
        setPreferences(next);
        try { localStorage.setItem(PREFERENCE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    }

    const featured = grades.find(grade => grade.name === preferences.favorite)
        ?? grades.find(grade => grade.name === preferences.last)
        ?? (grades.length === 1 ? grades[0] : undefined);

    const otherGrades = featured ? grades.filter(grade => grade.name !== featured.name) : grades;

    if (loading) return <p role="status" className="rounded-xl bg-white p-6 text-center text-sm font-bold text-slate-600">学年を読み込み中…</p>;
    if (error) return <div role="alert" className="rounded-xl bg-white p-5 text-center">
        <p className="text-red-700 font-bold">学年を取得できませんでした。</p>
        <button type="button" onClick={loadGrades} className="mt-3 min-h-12 rounded-lg bg-sharks-green px-5 text-white font-bold">再試行</button>
    </div>;
    if (!grades.length) return <p className="rounded-xl bg-white p-6 text-center text-slate-600">学年が設定されていません。管理者にお問い合わせください。</p>;

    return (
        <div id="grades" className="space-y-6 scroll-mt-4">
            {featured && (
                <>
                    <section className="space-y-2" aria-label="よく使う学年">
                        <h2 className="text-base font-bold text-slate-800">よく使う学年</h2>
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <span className="font-bebas text-4xl text-sharks-navy">{featured.name}</span>
                                <button type="button" aria-pressed={preferences.favorite === featured.name}
                                    onClick={() => updatePreference({ ...preferences, favorite: preferences.favorite === featured.name ? undefined : featured.name })}
                                    className="min-h-11 rounded-lg border border-slate-200 px-3 text-sm font-bold text-slate-700">
                                    {preferences.favorite === featured.name ? '★ お気に入り' : '☆ お気に入り'}
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <Link onClick={() => updatePreference({ ...preferences, last: featured.name })} href={`/grade/${encodeURIComponent(featured.name)}/match/new`}
                                    className="flex min-h-12 items-center justify-center rounded-xl bg-sharks-green px-2 text-center text-sm font-bold text-white">＋ 試合を記録</Link>
                                <Link onClick={() => updatePreference({ ...preferences, last: featured.name })} href={`/grade/${encodeURIComponent(featured.name)}`}
                                    className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-2 text-center text-sm font-bold text-sharks-navy">試合を見る</Link>
                            </div>
                        </div>
                    </section>
                    <LivePreview grade={featured.name} />
                </>
            )}
            {otherGrades.length > 0 && <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-800">{featured ? 'その他の学年' : '学年を選択'}</h2>
                {otherGrades.map(grade => (
                    <div key={grade.name} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
                        <Link href={`/grade/${encodeURIComponent(grade.name)}`} onClick={() => updatePreference({ ...preferences, last: grade.name })}
                            className="flex min-h-12 flex-1 items-center justify-between rounded-lg px-3 font-bold text-sharks-navy">
                            {grade.name}<span aria-hidden="true">›</span>
                        </Link>
                        <button type="button" aria-label={`${grade.name}のお気に入り`} aria-pressed={preferences.favorite === grade.name}
                            onClick={() => updatePreference({ ...preferences, favorite: preferences.favorite === grade.name ? undefined : grade.name })}
                            className="h-12 w-12 rounded-lg border border-slate-200 text-xl text-sharks-green">
                            {preferences.favorite === grade.name ? '★' : '☆'}
                        </button>
                    </div>
                ))}
            </section>}
        </div>
    );
}
