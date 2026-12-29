import assert from 'node:assert/strict';
import { test } from 'node:test';
import { harness, collect, text } from './helpers/recording-harness.mjs';

const match = { matchId: 'known', matchDate: '2026-12-20', matchType: 'friendly', matchFormat: 'halves', ourScore: 2, opponentScore: 1, result: 'win', opponentName: '相手FC', venueName: '会場X', mvp: '選手A', memo: '確認メモ', scorers: '選手A(2)', isLive: false };

function mockStorage() {
    const entries = new Map();
    return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), removeItem: key => entries.delete(key) };
}

test('ホームで学年選択・お気に入り・記録と閲覧へのリンクを保持する', async () => {
    const storage = mockStorage();
    const options = {
        file: 'src/components/GradeSelector.tsx', mountEffect: true, storage,
        fetch: async url => {
            assert.equal(url, '/api/grades');
            return { ok: true, json: async () => [{ name: 'U10' }, { name: 'U12' }] };
        },
        swr: () => ({ data: { matches: [] } }),
    };
    const h = harness(null, undefined, options);
    await h.restore();
    const link = collect(h.tree, node => node.props?.href === '/grade/U10')[0];
    assert.ok(link);
    link.props.onClick();
    h.render();
    assert.match(text(h.tree), /よく使う学年/);
    assert.ok(collect(h.tree, node => node.props?.href === '/grade/U10/match/new').length);
    const favorite = collect(h.tree, node => node.type === 'button' && node.props['aria-label'] === 'U12のお気に入り')[0];
    favorite.props.onClick();
    h.render();
    const reopened = harness(null, undefined, options);
    await reopened.restore();
    assert.ok(collect(reopened.tree, node => node.props?.href === '/grade/U12/match/new').length);
    assert.ok(reopened.button('★ お気に入り'));
});

test('選手管理の登録・背番号更新・削除が同じ学年のAPIへ届く', async () => {
    let refreshed = 0;
    const h = harness(null, undefined, {
        file: 'src/app/grade/[gradeId]/players/page.tsx',
        swr: url => ({ data: url.includes('/api/masters') ? [{ name: '選手A', number: '7', masterType: 'player', grade: 'U12' }] : { matches: [match] }, mutate: () => refreshed++ }),
        fetch: async () => ({ ok: true, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({}) }),
    });
    const fields = collect(h.tree, node => node.type === 'input');
    fields[0].props.onChange({ target: { value: '選手A' } });
    fields[1].props.onChange({ target: { value: '12' } });
    h.render();
    await h.submit();
    assert.deepEqual(h.calls[0].body, { name: '選手A', number: '12', type: 'player', grade: 'U12' });
    assert.match(text(h.tree), /登録しました/);
    const deleteButton = collect(h.tree, node => node.type === 'button' && typeof node.props.onClick === 'function')[0];
    await deleteButton.props.onClick();
    h.render();
    assert.equal(h.calls.at(-1).method, 'DELETE');
    assert.match(h.calls.at(-1).url, /type=player&grade=U12/);
    assert.equal(refreshed, 2);
});

test('設定の読込と編集・保存、および会場マスタ削除を維持する', async () => {
    const h = harness(null, undefined, {
        file: 'src/app/settings/page.tsx',
        swr: () => ({ data: { settings: { teamName: '旧名', teamColor: '#00693E', opponentAliases: 'A = B' }, masters: [{ name: '会場X', masterType: 'venue' }] }, mutate() {} }),
    });
    const nameInput = collect(h.tree, node => node.type === 'input' && node.props.value === '旧名')[0];
    assert.ok(nameInput);
    nameInput.props.onChange({ target: { value: '新名称' } });
    h.render();
    await h.submit();
    assert.equal(h.calls[0].body.teamName, '新名称');
    assert.equal(Object.hasOwn(h.calls[0].body, 'opponentAliases'), false);
    const section = collect(h.tree, node => node.props?.type === 'venue' && typeof node.props?.onDelete === 'function')[0];
    await section.props.onDelete('会場X', 'venue');
    h.render();
    assert.equal(h.calls.at(-1).method, 'DELETE');
    assert.match(h.calls.at(-1).url, /type=venue/);
});

test('試合詳細は基本情報とPK・MVP・メモ、ログイン時の編集リンクを保持する', async () => {
    const props = { match: { ...match, pkInfo: { isPk: true, ourPkScore: 4, opponentPkScore: 3 } }, gradeId: 'U12', isLoggedIn: true };
    const h = harness(null, undefined, { file: 'src/components/MatchDetailClient.tsx', props });
    assert.ok(collect(h.tree, node => node.props?.href === '/grade/U12/match/known').length);
    await h.click('基本情報');
    assert.match(text(h.tree), /会場X/);
    assert.match(text(h.tree), /MVP: 選手A/);
    assert.match(text(h.tree), /確認メモ/);
    assert.match(text(h.tree), /PK 4 - 3/);
    await h.click('試合記録');
    assert.ok(collect(h.tree, node => node.props?.match?.matchId === 'known').length);
    const guest = harness(null, undefined, { file: 'src/components/MatchDetailClient.tsx', props: { ...props, isLoggedIn: false } });
    assert.equal(collect(guest.tree, node => node.props?.href === '/grade/U12/match/known').length, 0);
});

test('AI試合分析の実行・再分析とエラー表示はモック通信で維持する', async () => {
    const h = harness(null, undefined, {
        file: 'src/components/MatchAnalysis.tsx',
        props: { match, gradeId: 'U12' },
        fetch: async (_url, _request, calls) => calls.length === 1
            ? { ok: true, json: async () => ({ analysis: 'テスト分析' }) }
            : { ok: false, json: async () => ({ error: '分析エラー' }) },
    });
    await h.click('AI で試合を分析');
    assert.deepEqual(h.calls[0].body, { grade: 'U12', matchId: 'known' });
    assert.match(text(h.tree), /テスト分析/);
    await h.click('再分析する');
    assert.match(text(h.tree), /分析エラー/);
    await h.click('閉じる');
    assert.ok(h.button('AI で試合を分析'));
});

test('成績画面は公式戦・練習試合別の得点ランキングを切り替えられる', async () => {
    const h = harness(null, undefined, {
        file: 'src/app/grade/[gradeId]/stats/page.tsx',
        swr: () => ({ data: { matches: [
            { ...match, scorers: '練習選手(2)' },
            { ...match, matchId: 'official', matchType: 'tournament', scorers: '公式選手' },
            { ...match, matchId: 'live', isLive: true, scorers: 'ライブ選手(10)' },
        ] } }),
    });
    assert.match(text(h.tree), /練習選手/);
    assert.match(text(h.tree), /公式選手/);
    // 現行仕様では得点ランキングにライブ試合を含む。戦績集計とは別。
    assert.match(text(h.tree), /ライブ選手/);
    await h.click('公式');
    assert.match(text(h.tree), /公式選手/);
    assert.doesNotMatch(text(h.tree), /練習選手/);
    await h.click('フレンドリー');
    assert.match(text(h.tree), /練習選手/);
    assert.doesNotMatch(text(h.tree), /公式選手/);
});

test('成績画面の対戦相手別成績は選択変更で表示と直近対戦リンクを更新する', async () => {
    const records = [
        { ...match, opponentName: 'A FC', matchId: 'a1', result: 'win' },
        { ...match, opponentName: 'A FC', matchId: 'a2', result: 'draw', ourScore: 1, opponentScore: 1 },
        { ...match, opponentName: 'B FC', matchId: 'b1', result: 'loss', ourScore: 0, opponentScore: 2 },
    ];
    const parent = harness(null, undefined, { file: 'src/app/grade/[gradeId]/stats/page.tsx', swr: () => ({ data: { matches: records } }) });
    const props = collect(parent.tree, node => node.props?.matches === records && node.props?.gradeId === 'U12')[0]?.props;
    assert.ok(props);
    const view = harness(null, undefined, { file: 'src/components/OpponentStats.tsx', props });
    assert.match(text(view.tree), /通算 2試合/);
    const select = collect(view.tree, node => node.type === 'select' && node.props['aria-label'] === '通算成績の対戦相手')[0];
    select.props.onChange({ target: { value: 'bfc' } });
    view.render();
    assert.match(text(view.tree), /通算 1試合/);
    assert.ok(collect(view.tree, node => node.props?.href === '/grade/U12/match/b1/view').length);
    assert.equal(collect(view.tree, node => node.props?.href === '/grade/U12/match/a1/view').length, 0);
});

test('対戦相手別成績は公式戦・TM・全試合を切り替え、0件でも選択相手を保持する', async () => {
    const records = [
        { ...match, opponentName: 'A FC', matchId: 'a-tm', matchType: 'friendly', result: 'win', ourScore: 3, opponentScore: 0 },
        { ...match, opponentName: 'A FC', matchId: 'a-official', matchType: 'tournament', result: 'loss', ourScore: 0, opponentScore: 2 },
        { ...match, opponentName: 'B FC', matchId: 'b-tm', matchType: 'friendly', result: 'draw', ourScore: 1, opponentScore: 1 },
        { ...match, opponentName: 'A FC', matchId: 'live', matchType: 'tournament', isLive: true },
    ];
    const h = harness(null, undefined, { file: 'src/components/OpponentStats.tsx', props: { matches: records, gradeId: 'U12' } });
    assert.match(text(h.tree), /通算 2試合/);
    await h.click('公式戦');
    assert.match(text(h.tree), /通算 1試合/);
    assert.match(text(h.tree), /得点 0.*失点 2/);
    assert.ok(collect(h.tree, node => node.props?.href?.endsWith('/a-official/view')).length);
    assert.equal(collect(h.tree, node => node.props?.href?.endsWith('/a-tm/view')).length, 0);
    await h.click('TM');
    assert.match(text(h.tree), /得点 3.*失点 0/);
    assert.ok(collect(h.tree, node => node.props?.href?.endsWith('/a-tm/view')).length);
    const select = collect(h.tree, node => node.type === 'select')[0];
    select.props.onChange({ target: { value: 'bfc' } });
    h.render();
    await h.click('公式戦');
    assert.match(text(h.tree), /通算 0試合/);
    assert.match(text(h.tree), /勝率 —/);
    assert.match(text(h.tree), /選択した試合種別の対戦記録はありません/);
    assert.equal(collect(h.tree, node => node.type === 'select')[0].props.value, 'bfc');
    await h.click('全試合');
    assert.match(text(h.tree), /通算 1試合/);
    assert.ok(collect(h.tree, node => node.props?.href?.endsWith('/b-tm/view')).length);
});

test('別名設定は専用画面から保存・読み戻し・解除でき、他の設定値を送信しない', async () => {
    const props = { value: '', opponentNames: ['A', 'B'], available: true, readBack: async () => undefined };
    const h = harness(null, undefined, { file: 'src/components/OpponentAliasEditor.tsx', props });
    const inputs = collect(h.tree, node => node.type === 'input');
    inputs[0].props.onChange({ target: { value: 'A' } });
    inputs[1].props.onChange({ target: { value: 'B' } });
    h.render();
    await h.click('別名を追加');
    assert.equal(collect(h.tree, node => node.type === 'textarea')[0].props.value, 'A = B');
    props.readBack = async () => { props.value = 'A = B'; return props.value; };
    h.render();
    await h.click('別名設定を保存');
    assert.deepEqual(h.calls[0].body, { opponentAliases: 'A = B' });
    assert.match(text(h.tree), /別名設定を保存しました/);
    collect(h.tree, node => node.type === 'textarea')[0].props.onChange({ target: { value: 'A = B\nC = B' } });
    h.render();
    assert.equal(h.button('別名設定を保存').props.disabled, true);
    assert.match(text(h.tree), /複数の統合グループ/);
    collect(h.tree, node => node.type === 'textarea')[0].props.onChange({ target: { value: '' } });
    props.readBack = async () => { props.value = ''; return ''; };
    h.render();
    await h.click('別名設定を保存');
    assert.deepEqual(h.calls.at(-1).body, { opponentAliases: '' });
});

test('成績画面の別名設定が公式戦とTMの集計にも反映され元の試合リンクを保持する', async () => {
    const records = [
        { ...match, opponentName: 'A FC', matchId: 'a', matchType: 'friendly', result: 'win' },
        { ...match, opponentName: 'Aクラブ', matchId: 'b', matchType: 'tournament', result: 'draw', ourScore: 1, opponentScore: 1 },
        { ...match, opponentName: 'A FC B', matchId: 'c', matchType: 'friendly', result: 'loss' },
    ];
    const parent = harness(null, undefined, { file: 'src/app/grade/[gradeId]/stats/page.tsx', swr: url => url.includes('/api/settings') ? { data: { settings: { opponentAliases: 'A FC = Aクラブ' } } } : { data: { matches: records } } });
    const props = collect(parent.tree, node => node.props?.matches === records && node.props?.gradeId === 'U12')[0].props;
    const view = harness(null, undefined, { file: 'src/components/OpponentStats.tsx', props });
    assert.match(text(view.tree), /通算 2試合/);
    assert.match(text(view.tree), /統合している別名：Aクラブ/);
    assert.equal(collect(view.tree, node => node.type === 'option').length, 2);
    await view.click('公式戦');
    assert.match(text(view.tree), /通算 1試合/);
    assert.ok(collect(view.tree, node => node.props?.href?.endsWith('/b/view')).length);
    await view.click('TM');
    assert.match(text(view.tree), /通算 1試合/);
    assert.ok(collect(view.tree, node => node.props?.href?.endsWith('/a/view')).length);
    assert.equal(collect(view.tree, node => node.props?.href?.endsWith('/c/view')).length, 0);
});

test('類似候補の複数選択・候補外追加・個別解除は保存前の編集であり既存設定を保持する', async () => {
    const original = '既存チーム = 旧名称';
    const props = { value: original, opponentNames: ['カンテラ', 'カンテラ十条', 'カンテラFC十条', 'その他'], available: true, readBack: async () => undefined };
    const h = harness(null, undefined, { file: 'src/components/OpponentAliasEditor.tsx', props });
    const select = (label, value) => {
        collect(h.tree, node => node.props?.['aria-label'] === label)[0].props.onChange({ target: { value } });
        h.render();
    };
    const draft = () => collect(h.tree, node => node.type === 'textarea')[0].props.value;
    select('統合先チームを選択', 'カンテラ');
    const boxes = collect(h.tree, node => node.type === 'input' && node.props.type === 'checkbox');
    assert.equal(boxes.length, 2);
    assert.ok(boxes.every(box => !box.props.checked));
    boxes.forEach(box => box.props.onChange());
    h.render();
    await h.click('選択した2名称を統合内容に追加');
    assert.match(draft(), /^既存チーム = 旧名称\nカンテラ = /);
    assert.match(draft(), /カンテラ十条/);
    assert.match(draft(), /カンテラFC十条/);
    select('その他の名称を選択', 'その他');
    await h.click('追加');
    await h.click('選択した1名称を統合内容に追加');
    assert.match(draft(), /その他/);
    assert.equal(h.calls.length, 0);
    collect(h.tree, node => node.props?.['aria-label'] === 'その他の統合を解除')[0].props.onClick();
    h.render();
    assert.doesNotMatch(draft(), /その他/);
    assert.match(draft(), /既存チーム = 旧名称/);
    assert.equal(h.calls.length, 0);
    const expected = draft();
    props.readBack = async () => { props.value = expected; return expected; };
    h.render();
    await h.click('別名設定を保存');
    assert.deepEqual(h.calls[0].body, { opponentAliases: expected });
    assert.match(text(h.tree), /別名設定を保存しました/);
});
