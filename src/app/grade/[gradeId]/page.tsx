'use client';

import { completedMatchesOnDate, generateBandText, type BandFormat } from '@/lib/band';
import { todayInJapan } from '@/lib/date';
import { APP_VERSION } from '@/lib/version';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Match, GlobalSettings } from '@/types';
import OpponentSearch from '@/components/OpponentSearch';
import { matchesOpponent, normalizeOpponentName } from '@/lib/match-search';
import MatchList from '@/components/MatchList';
import Modal from '@/components/Modal';
import Link from 'next/link';
import useSWR from 'swr';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || 'エラーが発生しました');
    }
    return data;
};

export default function GradeDashboard() {
    const { gradeId } = useParams() as { gradeId: string };
    const [opponentQuery, setOpponentQuery] = useState('');
    const [filterType, setFilterType] = useState<string>('all');
    const [isBandModalOpen, setIsBandModalOpen] = useState(false);
    const [bandDate, setBandDate] = useState('');
    const [bandText, setBandText] = useState('');
    const [copied, setCopied] = useState(false);
    const [copyError, setCopyError] = useState(false);
    const [bandSelected, setBandSelected] = useState<string[]>([]);
    const [bandFormat, setBandFormat] = useState<BandFormat>('simple');

    const { data: matchesRes, error, isLoading } = useSWR<{ matches: Match[], spreadsheetId: string }>(
        `/api/matches?grade=${gradeId}`,
        fetcher,
        { refreshInterval: 15000 }
    );

    const { data: settingsData } = useSWR<{ settings: GlobalSettings }>(
        `/api/settings?grade=${gradeId}`,
        fetcher
    );

    const teamName = settingsData?.settings?.teamName || 'シャークス';
    const spreadsheetId = matchesRes?.spreadsheetId ||
        (error as Error & { spreadsheetId?: string } | undefined)?.spreadsheetId;

    if (isLoading) {
        return (
            <div className="flex justify-center p-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <main className="container mx-auto px-4 py-8">
                <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl shadow-sm max-w-lg mx-auto">
                    <p className="font-bold flex items-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        読み込みエラー
                    </p>
                    <p className="mt-2 text-sm opacity-80">{error.message}</p>
                    {spreadsheetId && (
                        <div className="mt-4">
                            <a
                                href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-red-200 text-xs font-bold hover:bg-red-50 transition-colors"
                            >
                                GOOGLE SHEET を確認
                            </a>
                        </div>
                    )}
                </div>
            </main>
        );
    }

    const allMatches = matchesRes?.matches || [];
    const liveMatches = allMatches.filter(m => m.isLive);

    // アクティブ期間: 当月 + (15日以前なら前月も含む)
    const isActiveMonth = (dateStr: string) => {
        const now = new Date();
        const d = new Date(dateStr);
        const currentYM = now.getFullYear() * 100 + (now.getMonth() + 1);
        const matchYM = d.getFullYear() * 100 + (d.getMonth() + 1);
        if (matchYM === currentYM) return true;
        if (now.getDate() <= 15) {
            const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const prevYM = prev.getFullYear() * 100 + (prev.getMonth() + 1);
            if (matchYM === prevYM) return true;
        }
        return false;
    };

    const activeMatches = allMatches.filter(m => isActiveMonth(m.matchDate));

    const searchActive = normalizeOpponentName(opponentQuery).length > 0;
    const filteredMatches = (searchActive ? allMatches : activeMatches).filter(m => {
        const typeMatch = filterType === 'all' || m.matchType === filterType;
        return !m.isLive && typeMatch && matchesOpponent(m, opponentQuery);
    });

    const hasArchive = allMatches.some(m => !isActiveMonth(m.matchDate));

    const bandMatches = completedMatchesOnDate(allMatches, bandDate).reverse();
    const pendingMatches = allMatches.filter(match => match.matchDate === bandDate && match.isLive).length;
    const selectedMatches = bandMatches.filter(match => bandSelected.includes(match.matchId));

    const updateBand = (date: string, ids: string[], format: BandFormat) => {
        setBandDate(date);
        setBandSelected(ids);
        setBandFormat(format);
        const selected = completedMatchesOnDate(allMatches, date).reverse().filter(match => ids.includes(match.matchId));
        setBandText(generateBandText(selected, gradeId, date, format));
        setCopied(false);
        setCopyError(false);
    };

    const selectBandDate = (date: string) => {
        updateBand(date, completedMatchesOnDate(allMatches, date).map(match => match.matchId), bandFormat);
    };

    const openBandModal = () => {
        selectBandDate(todayInJapan());
        setIsBandModalOpen(true);
    };

    const handleCopy = async () => {
        setCopyError(false);
        try {
            await navigator.clipboard.writeText(bandText);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            const field = document.createElement('textarea');
            field.value = bandText;
            field.style.position = 'fixed';
            field.style.opacity = '0';
            document.body.appendChild(field);
            try {
                field.select();
                if (!document.execCommand('copy')) throw new Error('copy unavailable');
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch {
                setCopied(false);
                setCopyError(true);
            } finally {
                field.remove();
            }
        }
    };

    return (
        <main className="flex-grow max-w-lg mx-auto w-full pb-24 bg-[#F5F7FA]">
            <header className="stadium-hero px-5 pt-6 pb-0">
              <div className="relative z-10 flex items-center justify-between pb-6">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-sharks-navy/85 border-2 border-sharks-accent flex items-center justify-center shrink-0 shadow-lg">
                        <span className="text-white font-bebas text-2xl leading-none">S</span>
                    </div>
                    <div>
                        <h1 className="font-black text-lg tracking-tight text-white drop-shadow-md">{teamName} {gradeId}</h1>
                        <p className="text-xs font-black text-white/75 uppercase tracking-[0.2em]">試合記録</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Link href="/settings" className="p-2.5 rounded-xl text-white bg-black/15 border border-white/20 hover:bg-black/25 transition-colors" title="設定">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    </Link>
                </div>
              </div>
              <div className="relative z-10 grid grid-cols-2 text-center text-xs font-black">
                <span className="py-3 border-b-[3px] border-sharks-accent">試合履歴</span>
                <Link href={`/grade/${gradeId}/stats`} className="py-3 border-b-[3px] border-transparent text-white/75">成績・集計</Link>
              </div>
            </header>

            <section className="app-surface animate-in fade-in slide-in-from-bottom-4 duration-500 px-3 pt-4">
                    {liveMatches.length > 0 && (
                        <div className="mb-10">
                            <h2 className="text-sm font-black text-red-600 flex items-center gap-2 mb-4 uppercase tracking-[0.2em]">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                                </span>
                                試合中
                            </h2>
                            <MatchList matches={liveMatches} gradeId={gradeId} teamName={teamName} />
                        </div>
                    )}

                    <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
                        <div className="flex items-center gap-2">
                            <h2 className="text-sm font-black text-slate-800">最近の試合</h2>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={openBandModal}
                                className="text-xs font-black border-2 border-gray-100 min-h-11 rounded-lg px-3 py-2 bg-white text-gray-600 hover:bg-gray-900 hover:text-white hover:border-gray-900 transition-all outline-none whitespace-nowrap"
                            >
                                BAND書き出し
                            </button>
                            <select
                                value={filterType}
                                onChange={(e) => setFilterType(e.target.value)}
                                className="text-xs font-black border-2 border-gray-50 min-h-11 rounded-lg px-2 py-2 bg-gray-50 text-gray-500 focus:bg-white focus:border-blue-500 transition-all outline-none"
                            >
                                <option value="all">すべて</option>
                                <option value="friendly">練習試合</option>
                                <option value="tournament">公式戦</option>
                            </select>
                        </div>
                    </div>

                    <OpponentSearch
                        value={opponentQuery}
                        onChange={setOpponentQuery}
                        resultCount={filteredMatches.length}
                        hint="対戦相手名を入力すると、過去の試合も含めて検索できます。"
                    />

                    {filteredMatches.length === 0 && !isLoading ? (
                        <div className="p-20 text-center bg-gray-50 rounded-[3rem] border-2 border-dashed border-gray-100">
                            <p className="text-slate-600 font-bold text-sm uppercase tracking-widest">{searchActive ? '一致する試合がありません' : '試合記録はありません'}</p>
                            {!searchActive && (
                                <Link href={`/grade/${gradeId}/match/new`} className="mt-4 inline-flex min-h-11 items-center text-sharks-blue font-bold">新規試合を記録 →</Link>
                            )}
                        </div>
                    ) : (
                        <MatchList matches={filteredMatches} gradeId={gradeId} teamName={teamName} />
                    )}

                    {hasArchive && (
                        <div className="mt-8 text-center">
                            <Link
                                href={`/grade/${gradeId}/archive`}
                                className="inline-flex items-center gap-2 text-sm font-black text-slate-400 hover:text-slate-600 uppercase tracking-widest transition-colors"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                                </svg>
                                過去の試合を見る
                            </Link>
                        </div>
                    )}
                </section>

            <Modal isOpen={isBandModalOpen} onClose={() => setIsBandModalOpen(false)} title="BAND書き出し">
                <div className="space-y-4">
                    <label className="block text-sm font-bold text-slate-700">
                        日付
                        <input type="date" value={bandDate} onChange={event => selectBandDate(event.target.value)}
                            className="mt-1 block w-full min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-base" />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold">書き出す試合（{selectedMatches.length}/{bandMatches.length}件）</h3>
                        {bandMatches.length > 0 && <button type="button" className="min-h-11 px-2 text-sm font-bold text-sharks-blue underline"
                            onClick={() => updateBand(bandDate, selectedMatches.length === bandMatches.length ? [] : bandMatches.map(match => match.matchId), bandFormat)}>
                            {selectedMatches.length === bandMatches.length ? 'すべて解除' : 'すべて選択'}
                        </button>}
                    </div>
                    {pendingMatches > 0 && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">試合中の{pendingMatches}件は書き出し対象外です。</p>}
                    {bandMatches.length === 0 && <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">この日の終了試合はありません。</p>}
                    <div className="max-h-52 overflow-y-auto space-y-2">
                        {bandMatches.map((match, index) => (
                            <label key={match.matchId} className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                                <input type="checkbox" className="h-5 w-5 shrink-0 accent-sharks-green" checked={bandSelected.includes(match.matchId)}
                                    onChange={event => updateBand(bandDate, event.target.checked ? [...bandSelected, match.matchId] : bandSelected.filter(id => id !== match.matchId), bandFormat)} />
                                <span className="min-w-0 flex-1 text-sm font-bold">{index + 1}. {match.opponentName || '対戦相手未記録'}</span>
                                <span className="shrink-0 font-bold tabular-nums">{match.ourScore} − {match.opponentScore}</span>
                            </label>
                        ))}
                    </div>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-bold">書式</legend>
                        <div className="grid grid-cols-2 gap-2">
                            {(['simple', 'detailed'] as const).map(format => (
                                <button key={format} type="button" aria-pressed={bandFormat === format}
                                    onClick={() => { if (bandFormat !== format) updateBand(bandDate, bandSelected, format); }}
                                    className={`min-h-12 rounded-lg border px-2 font-bold ${bandFormat === format ? 'border-sharks-green bg-sharks-green text-white' : 'border-slate-300 bg-white text-slate-700'}`}>
                                    {format === 'simple' ? '簡易版' : '詳細版'}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <label className="block text-sm font-bold">
                        プレビュー・自由入力（編集できます）
                        <textarea value={bandText} onChange={event => { setBandText(event.target.value); setCopied(false); setCopyError(false); }}
                            className="mt-2 w-full min-h-48 h-60 rounded-xl border border-slate-300 bg-slate-50 p-3 text-base leading-relaxed font-normal" />
                    </label>
                    <p className="text-xs text-slate-600">試合が未選択でも自由入力した文章をコピーできます。日付・試合選択・書式を変更すると文章が再生成されます。</p>
                    {copyError && <p role="alert" className="text-sm text-red-700">コピーできませんでした。文章を長押ししてコピーしてください。</p>}
                    <button type="button" onClick={handleCopy} disabled={!bandText.trim()}
                        className="min-h-12 w-full rounded-xl bg-sharks-green px-4 py-3 text-base font-bold text-white disabled:opacity-50">
                        {copied ? '✓ コピーしました' : '文章をコピー'}
                    </button>
                </div>
            </Modal>

            {/* データ参照先 Section */}
            <footer className="mt-8 pt-8 border-t border-gray-50">
                <div className="flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
                    <h2 className="text-xs font-black text-gray-300 uppercase tracking-[0.2em]">データ参照先</h2>
                </div>
                {spreadsheetId && (
                    <div className="p-4 bg-gray-50 rounded-2xl flex items-center justify-between group">
                        <div className="truncate">
                            <p className="text-sm font-bold text-gray-400 truncate max-w-[180px] font-mono">{spreadsheetId}</p>
                        </div>
                        <a
                            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-white text-gray-400 rounded-xl border border-gray-100 hover:text-green-600 hover:border-green-100 transition-all shadow-sm"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                        </a>
                    </div>
                )}
                <p className="mt-6 text-center text-sm text-gray-200 font-black tracking-widest uppercase">SHARKS SCORE APP v{APP_VERSION}</p>
            </footer>
        </main>
    );
}
