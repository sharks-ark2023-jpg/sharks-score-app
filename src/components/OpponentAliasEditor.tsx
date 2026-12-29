'use client';

import { useMemo, useState } from 'react';
import { parseOpponentAliases } from '@/lib/opponent-aliases';
import { normalizeOpponentName } from '@/lib/match-search';
import { similarOpponentNames, uniqueOpponentNames } from '@/lib/opponent-alias-candidates';

interface Props {
    value: string;
    opponentNames: string[];
    available: boolean;
    historyLoading?: boolean;
    historyIncomplete?: boolean;
    readBack: () => Promise<string | undefined>;
}

export default function OpponentAliasEditor({ value, opponentNames, available, readBack, historyLoading, historyIncomplete }: Props) {
    const [loaded, setLoaded] = useState(value);
    const [draft, setDraft] = useState(value);
    const [canonical, setCanonical] = useState('');
    const [alias, setAlias] = useState('');
    const [selectedCanonical, setSelectedCanonical] = useState('');
    const [checkedAliases, setCheckedAliases] = useState<string[]>([]);
    const [otherAlias, setOtherAlias] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    if (loaded !== value && draft === loaded) {
        setLoaded(value);
        setDraft(value);
    }

    const parsed = parseOpponentAliases(draft);
    const conflict = loaded !== value;
    const names = useMemo(() => uniqueOpponentNames([...opponentNames, ...parseOpponentAliases(draft).groups.flatMap(group => [group.canonical, ...group.aliases])]), [opponentNames, draft]);
    const similarByName = useMemo(() => new Map(names.map(name => [name, similarOpponentNames(name, names)])), [names]);
    const suggested = similarByName.get(selectedCanonical) ?? [];
    const selectedGroup = parsed.groups.find(group => normalizeOpponentName(group.canonical) === normalizeOpponentName(selectedCanonical));
    const registeredKeys = new Set((selectedGroup?.aliases ?? []).map(normalizeOpponentName));
    const possibleAliases = names.filter(name => normalizeOpponentName(name) !== normalizeOpponentName(selectedCanonical) && !registeredKeys.has(normalizeOpponentName(name)));
    const suggestedKeys = new Set(suggested.map(normalizeOpponentName));
    const suggestedOptions = possibleAliases.filter(name => suggestedKeys.has(normalizeOpponentName(name)));
    const checkedOtherNames = checkedAliases.filter(name => !suggestedKeys.has(normalizeOpponentName(name)));
    const namesWithCandidates = names.filter(name => (similarByName.get(name)?.length ?? 0) > 0);
    const namesWithoutCandidates = names.filter(name => !similarByName.get(name)?.length);

    function toggleAlias(name: string) {
        setCheckedAliases(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
    }

    function addSelectedAliases() {
        if (!selectedCanonical || !checkedAliases.length || saving) return;
        const next = [draft.trim(), `${selectedCanonical} = ${checkedAliases.join('、')}`].filter(Boolean).join('\n');
        const result = parseOpponentAliases(next);
        if (result.error) {
            setMessage({ text: result.error, error: true });
            return;
        }
        setDraft(next);
        setCheckedAliases([]);
        setOtherAlias('');
        setMessage(null);
    }

    function removeAlias(groupName: string, aliasName: string) {
        if (parsed.error || saving) return;
        const next = parsed.groups.map(group => ({
            ...group,
            aliases: group.canonical === groupName ? group.aliases.filter(name => name !== aliasName) : group.aliases,
        })).filter(group => group.aliases.length);
        setDraft(next.map(group => `${group.canonical} = ${group.aliases.join('、')}`).join('\n'));
        setMessage(null);
    }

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
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <h3 className="text-sm font-bold text-slate-900">類似候補から選択</h3>
                {historyLoading && <p role="status" className="text-xs text-slate-600">過去の対戦相手名を読み込み中…</p>}
                {historyIncomplete && <p role="status" className="text-xs text-amber-800">一部の履歴を取得できませんでした。取得済みの名前とマスタから選択できます。</p>}
                <label className="block text-sm font-bold">統合先を選択
                    <select aria-label="統合先チームを選択" value={selectedCanonical}
                        onChange={event => { setSelectedCanonical(event.target.value); setCheckedAliases([]); setOtherAlias(''); }}
                        className="mt-1 block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-2 text-base">
                        <option value="">チームを選択してください</option>
                        {namesWithCandidates.length > 0 && <optgroup label="類似候補あり">
                            {namesWithCandidates.map(name => <option key={name} value={name}>{name}（候補{similarByName.get(name)?.length}件）</option>)}
                        </optgroup>}
                        <optgroup label="その他のチーム">{namesWithoutCandidates.map(name => <option key={name} value={name}>{name}</option>)}</optgroup>
                    </select>
                </label>
                {selectedCanonical && <>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-bold">同じチームの名称を選択</legend>
                        <p className="text-xs text-slate-600">候補は名称の類似度から推定しています。別チームの場合は選択しないでください。</p>
                        <div className="max-h-48 space-y-1 overflow-y-auto">
                            {[...suggestedOptions, ...checkedOtherNames].map(name => (
                                <label key={name} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 text-sm">
                                    <input type="checkbox" checked={checkedAliases.includes(name)} onChange={() => toggleAlias(name)}
                                        className="h-5 w-5 shrink-0 accent-sharks-green" />
                                    {name}
                                </label>
                            ))}
                        </div>
                        {!suggestedOptions.length && <p className="text-xs text-slate-600">未登録の類似候補はありません。下から他の名称を選べます。</p>}
                    </fieldset>
                    <div className="flex items-end gap-2">
                        <label className="min-w-0 flex-1 text-sm font-bold">候補にない名称
                            <select aria-label="その他の名称を選択" value={otherAlias} onChange={event => setOtherAlias(event.target.value)}
                                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base">
                                <option value="">一覧から選ぶ</option>
                                {possibleAliases.filter(name => !suggestedKeys.has(normalizeOpponentName(name)) && !checkedAliases.includes(name)).map(name => <option key={name} value={name}>{name}</option>)}
                            </select>
                        </label>
                        <button type="button" disabled={!otherAlias} onClick={() => { toggleAlias(otherAlias); setOtherAlias(''); }} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold disabled:opacity-50">追加</button>
                    </div>
                    <button type="button" disabled={!checkedAliases.length || saving} onClick={addSelectedAliases}
                        className="min-h-12 w-full rounded-lg bg-sharks-green px-3 text-sm font-bold text-white disabled:opacity-50">
                        選択した{checkedAliases.length}名称を統合内容に追加
                    </button>
                </>}
            </div>
            {parsed.groups.length > 0 && <div className="space-y-2">
                <h3 className="text-sm font-bold">統合グループ</h3>
                {parsed.groups.map(group => (
                    <div key={group.canonical} className="rounded-lg border border-slate-200 p-3">
                        <p className="text-sm font-bold">{group.canonical}</p>
                        {group.aliases.map(name => <div key={name} className="flex min-h-11 items-center justify-between gap-2 border-t border-slate-100 text-sm">
                            <span>{name}</span>
                            <button type="button" onClick={() => removeAlias(group.canonical, name)} disabled={saving}
                                aria-label={`${name}の統合を解除`} className="min-h-11 shrink-0 px-2 text-sm font-bold text-red-700">解除</button>
                        </div>)}
                    </div>
                ))}
            </div>}
            <details className="rounded-lg border border-slate-200 p-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-slate-700">手入力で登録・編集</summary>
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
            </details>
            <p className="text-sm text-slate-600">統合内容の追加・解除後は最後に「別名設定を保存」を押してください。</p>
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
