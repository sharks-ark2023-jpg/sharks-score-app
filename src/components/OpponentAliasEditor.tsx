'use client';

import { useState } from 'react';
import { parseOpponentAliases } from '@/lib/opponent-aliases';

interface Props {
    value: string;
    opponentNames: string[];
    available: boolean;
    readBack: () => Promise<string | undefined>;
}

export default function OpponentAliasEditor({ value, opponentNames, available, readBack }: Props) {
    const [loaded, setLoaded] = useState(value);
    const [draft, setDraft] = useState(value);
    const [canonical, setCanonical] = useState('');
    const [alias, setAlias] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    if (loaded !== value && draft === loaded) {
        setLoaded(value);
        setDraft(value);
    }

    const parsed = parseOpponentAliases(draft);
    const conflict = loaded !== value;
    const names = [...new Set(opponentNames.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));

    function addAlias() {
        const next = [draft.trim(), `${canonical.trim()} = ${alias.trim()}`].filter(Boolean).join('\n');
        const result = parseOpponentAliases(next);
        if (result.error) {
            setMessage({ text: result.error, error: true });
            return;
        }
        setDraft(next);
        setCanonical('');
        setAlias('');
        setMessage(null);
    }

    async function saveAliases() {
        if (!available || parsed.error || conflict || saving || draft === loaded) return;
        setSaving(true);
        setMessage(null);
        try {
            const res = await fetch('/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ opponentAliases: draft }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || '別名設定を保存できませんでした');
            }
            const saved = await readBack();
            if (saved !== draft) throw new Error('保存内容を再取得できませんでした。再読み込みして確認してください。');
            setLoaded(saved);
            setDraft(saved);
            setMessage({ text: '別名設定を保存しました', error: false });
        } catch (error) {
            setMessage({ text: error instanceof Error ? error.message : '別名設定を保存できませんでした', error: true });
        } finally {
            setSaving(false);
        }
    }

    return (
        <section id="opponent-aliases" className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-4 scroll-mt-4" aria-labelledby="opponent-aliases-title">
            <div>
                <h2 id="opponent-aliases-title" className="text-base font-bold text-slate-900">対戦相手の別名・集計統合</h2>
                <p className="mt-1 text-sm text-slate-600">同じチームと確認できた名前を登録してください。通算成績だけに適用され、過去の試合記録は変更されません。</p>
            </div>
            <div className="grid gap-2">
                <label className="text-sm font-bold">統合後のチーム名
                    <input list="opponent-alias-options" value={canonical} onChange={event => setCanonical(event.target.value)}
                        placeholder="例：FC サンプル" className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base" />
                </label>
                <label className="text-sm font-bold">別名
                    <input list="opponent-alias-options" value={alias} onChange={event => setAlias(event.target.value)}
                        placeholder="例：サンプルFC" className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base" />
                </label>
                <datalist id="opponent-alias-options">{names.map(name => <option key={name} value={name} />)}</datalist>
                <button type="button" onClick={addAlias} disabled={!canonical.trim() || !alias.trim() || saving}
                    className="min-h-11 rounded-lg border border-sharks-green text-sm font-bold text-sharks-green disabled:opacity-50">別名を追加</button>
            </div>
            <label className="block text-sm font-bold">登録内容
                <textarea aria-label="集計用の別名一覧" value={draft} onChange={event => { setDraft(event.target.value); setMessage(null); }}
                    placeholder="統合後のチーム名 = 別名1、別名2" rows={4}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-base font-normal" />
            </label>
            <p className="text-xs text-slate-600">1行に1グループ。複数の別名は読点で区切れます。行を消して保存すると統合を解除できます。</p>
            {parsed.error && <p role="alert" className="text-sm font-bold text-red-700">{parsed.error}</p>}
            {conflict && <div role="alert" className="text-sm text-amber-800">
                他の設定変更を検出しました。最新の設定を取得してから編集してください。
                <button type="button" onClick={() => { setLoaded(value); setDraft(value); setMessage(null); }} className="ml-2 min-h-11 underline">最新の設定に戻す</button>
            </div>}
            {message && <p role={message.error ? 'alert' : 'status'} className={`text-sm font-bold ${message.error ? 'text-red-700' : 'text-sharks-green'}`}>{message.text}</p>}
            <button type="button" onClick={saveAliases} disabled={!available || !!parsed.error || conflict || saving || draft === loaded}
                className="min-h-12 w-full rounded-xl bg-sharks-green px-3 text-sm font-bold text-white disabled:opacity-50">
                {saving ? '保存中…' : '別名設定を保存'}
            </button>
        </section>
    );
}
