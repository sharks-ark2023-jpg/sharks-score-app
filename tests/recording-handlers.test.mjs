import assert from 'node:assert/strict';
import { test } from 'node:test';
import { harness, collect, text } from './helpers/recording-harness.mjs';
const baseline = { matchId: 'audit', matchDate: '2026-10-17', matchFormat: 'halves', matchPhase: '1H', ourScore: 0, ourScore1H: 0, ourScore2H: 0, opponentScore: 0, opponentScore1H: 0, opponentScore2H: 0, result: 'draw', isLive: true, opponentName: 'TEST opponent', venueName: 'TEST venue' };
async function check(name, fn) { await test(name, fn); }
for (const ref of [null]) {
    const version = ref ? 'before' : 'current';
    await check(version + ': live scorer → auto-save → Undo', async () => { const h = harness(ref, { ...baseline }); await h.click('A'); assert.equal(h.data.ourScore, 1); assert.equal(h.data.scorers, 'A'); await h.flush(); assert.equal(h.calls[0].body.match.scorers, 'A'); await h.click('直前の得点を取り消す'); assert.equal(h.data.ourScore, 0); assert.equal(h.data.scorers, undefined); if (!ref)
        assert.equal(h.data.scorers1H, undefined); });
    await check(version + ': end match → PK/MVP/memo → confirm save', async () => { const h = harness(ref, { ...baseline, matchPhase: '2H', scorers: 'A', ourScore: 1, ourScore1H: 1 }); await h.click('試合終了'); assert.equal(h.data.matchPhase, 'full-time'); assert.equal(h.calls[0].body.match.isLive, false); const pk = collect(h.tree, n => n.type === 'input' && n.props.type === 'checkbox')[0]; assert.ok(pk); pk.props.onChange({ target: { checked: true } }); h.render(); const scores = collect(h.tree, n => n.type === 'input' && n.props.type === 'number'); assert.equal(scores.length, 2); scores[0].props.onChange({ target: { value: '4' } }); h.render(); collect(h.tree, n => n.type === 'input' && n.props.type === 'number')[1].props.onChange({ target: { value: '3' } }); h.render(); h.auto('MVP').props.onChange('B'); h.render(); h.changeInput('memo', 'test memo', 'textarea'); await h.submit(); const saved = h.calls.at(-1).body; assert.equal(saved.match.pkInfo.ourPkScore, 4); assert.equal(saved.match.pkInfo.opponentPkScore, 3); assert.equal(saved.match.mvp, 'B'); assert.equal(saved.match.memo, 'test memo'); assert.equal(saved.syncMasters, true); });
    await check(version + ': full-time scorer add → half selection → deferred save', async () => { const h = harness(ref, { ...baseline, isLive: false, matchPhase: 'full-time' }); await h.click('A'); assert.ok(h.openModal()); await h.click('後半に反映', h.openModal()); assert.equal(h.data.ourScore2H, 1); assert.equal(h.calls.length, 0); await h.submit(); assert.equal(h.calls.at(-1).body.match.scorers, 'A'); });
    await check(version + ': one-game add and delete', async () => { const h = harness(ref, { ...baseline, matchFormat: 'one_game' }); await h.click('A'); const chips = h.buttons('A').filter(b => text(b) === 'A'); await chips[0].props.onClick(); h.render(); assert.ok(h.openModal()); await h.click('削除する', h.openModal()); assert.equal(h.data.ourScore, 0); assert.equal(h.data.scorers, ''); });
    await check(version + ': Live OFF new entry and next match reset', async () => { const h = harness(ref, undefined); h.changeInput('isLive', '', 'checkbox'); h.auto('対戦相手').props.onChange('KEEP'); h.render(); await h.click('A'); if (h.openModal())
        await h.click('前半に反映', h.openModal()); assert.equal(h.data.ourScore, 1); await h.submit(); assert.equal(h.data.ourScore, 0); assert.equal(h.data.scorers, ''); assert.equal(h.data.opponentName, 'KEEP'); assert.equal(h.data.matchPhase, 'pre-game'); if (!ref) {
        assert.equal(h.data.scorers1H, '');
        assert.equal(h.data.scorers2H, '');
    } });
    await check(version + ': legacy aggregate scorer can be edited directly', async () => { const h = harness(ref, { ...baseline, isLive: false, matchPhase: 'pre-game', scorers: 'A(2), B', ourScore: 3, ourScore1H: 2, ourScore2H: 1 }); const field = h.auto('内訳未記録の得点者'); field.props.onChange('A, B(2)'); h.render(); assert.equal(h.data.scorers, 'A, B(2)'); });
}
for (const ref of [null]) {
    const version = ref ? 'before' : 'current';
    await check(version + ': halftime prevents score and scorer addition', async () => { const h = harness(ref, { ...baseline, matchPhase: 'halftime' }); const addButtons = h.buttons('A'); assert.equal(addButtons.length, 0); const disabled = collect(h.tree, n => n.type === 'button' && n.props.disabled); assert.ok(disabled.length >= 4); });
    await check(version + ': scorer removal uses selected half', async () => { const h = harness(ref, { ...baseline, scorers: 'A(2)', ourScore: 2, ourScore1H: 1, ourScore2H: 1, ...(!ref ? { scorers1H: 'A', scorers2H: 'A' } : {}) }); await h.click('A ×2'); await h.click('後半の得点を削除', h.openModal()); assert.equal(h.data.ourScore, 1); assert.equal(h.data.ourScore1H, 1); assert.equal(h.data.ourScore2H, 0); assert.equal(h.data.scorers, 'A'); if (!ref)
        assert.equal(h.data.scorers2H, ''); });
    await check(version + ': match deletion remains available (mock only)', async () => { const h = harness(ref, { ...baseline, matchPhase: 'full-time', isLive: false }); const b = h.buttons('この試合記録を削除'); assert.equal(b.length, 1); await b[0].props.onClick(); assert.equal(h.calls.at(-1).method, 'DELETE'); });
}
await check('current: match format round trip preserves half scorers', async () => { const h = harness(null, { ...baseline, isLive: false, matchPhase: 'pre-game', ourScore: 1, ourScore1H: 1, scorers: 'A', scorers1H: 'A' }); await h.click('1本'); await h.click('前後半'); assert.equal(h.data.scorers1H, 'A'); });
test('内訳未記録の名前・複数人入力を訂正しても既知のハーフとスコアを保持する', () => {
    const h = harness(null, { ...baseline, isLive: false, matchPhase: 'pre-game', scorers: 'A, C', scorers1H: 'A', ourScore: 2, ourScore1H: 1, ourScore2H: 1 });
    h.auto('内訳未記録の得点者').props.onChange('B,');
    h.render();
    assert.equal(h.auto('内訳未記録の得点者').props.value, 'B,');
    h.auto('内訳未記録の得点者').props.onChange('B, C(2)');
    h.render();
    assert.equal(h.data.scorers, 'B, C(2), A');
    assert.equal(h.data.scorers1H, 'A');
    assert.equal(h.data.ourScore, 2);
    h.auto('内訳未記録の得点者').props.onChange('');
    h.render();
    assert.equal(h.data.scorers, 'A');
    assert.equal(h.data.scorers1H, 'A');
});
test('1本制への切替後の得点者訂正で、矛盾する割当だけを未記録に戻す', async () => {
    const h = harness(null, { ...baseline, isLive: false, matchPhase: 'pre-game', scorers: 'A(2), B', scorers1H: 'A, B', scorers2H: 'A', ourScore: 3, ourScore1H: 2, ourScore2H: 1 });
    await h.click('1本');
    assert.equal(h.data.scorers1H, 'A, B');
    h.auto('得点者 (自チーム)').props.onChange('A, B');
    h.render();
    await h.click('前後半');
    assert.equal(h.data.scorers1H, 'B');
    assert.equal(h.data.scorers2H, '');
    assert.equal(h.data.scorers, 'A, B');
});

test('直前の相手得点だけ取り消す', async () => {
    const h = harness(null, { ...baseline });
    await h.click('A');
    await h.buttons('＋')[1].props.onClick();
    h.render();
    await h.click('直前の得点を取り消す');
    assert.equal(h.data.ourScore, 1);
    assert.equal(h.data.opponentScore, 0);
    assert.equal(h.data.scorers, 'A');
    await h.flush();
    assert.equal(h.calls.at(-1).body.match.ourScore, 1);
});

test('通信失敗後の再試行は未保存得点を保持しバージョンを厳密に照合する', async () => {
    const h = harness(null, { ...baseline, lastUpdated: 'original' }, {
        fetch: async (_url, _request, calls) => {
            if (calls.length === 1) throw new Error('offline');
            return { ok: true, status: 200, json: async () => ({ lastUpdated: 'recovered', saveToken: 'mock-token' }) };
        },
    });
    await h.click('A');
    await h.flush();
    assert.equal(h.data.ourScore, 1);
    await h.click('再試行');
    assert.equal(h.calls.at(-1).body.strictVersion, true);
    assert.equal(h.calls.at(-1).body.match.lastUpdated, 'original');
    assert.equal(h.calls.at(-1).body.match.ourScore, 1);
    assert.equal(h.data.lastUpdated, 'recovered');
});

test('復旧時に競合すれば再送せず得点を保持する', async () => {
    const h = harness(null, { ...baseline, lastUpdated: 'original' }, {
        fetch: async (_url, _request, calls) => {
            if (calls.length === 1) throw new Error('offline');
            return { ok: false, status: 409 };
        },
    });
    await h.click('A');
    await h.flush();
    await h.click('再試行');
    assert.equal(h.data.ourScore, 1);
    assert.equal(h.buttons('再試行').length, 0);
    assert.equal(h.calls.length, 2);
    assert.equal(h.buttons('B').length, 0);
    assert.equal(h.data.ourScore, 1);
});

test('ライブ画面の学年表示が選択学年に従う', () => {
    const h = harness(null, { ...baseline }, { props: { gradeId: 'U10' } });
    assert.ok(text(h.tree).includes('U10'));
});

test('未保存の得点を端末に保持して再表示時に復元する', async () => {
    const records = new Map();
    const storage = {
        getItem: key => records.get(key) ?? null,
        setItem: (key, value) => records.set(key, value),
        removeItem: key => records.delete(key),
    };
    const initial = { ...baseline, lastUpdated: 'original' };
    const first = harness(null, initial, { storage });
    await first.restore();
    await first.click('A');
    assert.equal(JSON.parse([...records.values()][0]).data.ourScore, 1);
    const reopened = harness(null, initial, { storage });
    await reopened.restore();
    assert.equal(reopened.data.ourScore, 1);
    await reopened.click('再試行');
    assert.equal(reopened.calls.at(-1).body.strictVersion, true);
    assert.equal(records.size, 0);
});

test('ライブ画面の得点操作はチーム別に識別され、スコア表示は一箇所', async () => {
    const h = harness(null, { ...baseline, ourScore: 3, opponentScore: 2 });
    const controls = collect(h.tree, node => node.type === 'button' && node.props?.['aria-label']?.includes('得点'));
    assert.equal(controls.length, 4);
    assert.ok(controls.every(button => button.props.className.includes('min-h-12')));
    const scoreboard = collect(h.tree, node => node.props?.['aria-label'] === '現在のスコア');
    assert.equal(scoreboard.length, 1);
    assert.ok(scoreboard[0].props.className.includes('sticky'));
    assert.equal(collect(scoreboard[0], node => node.type === 'span' && node.props?.className?.includes('tabular-nums')).length, 2);
    const opponentAdd = controls.find(button => button.props['aria-label'] === '対戦相手の得点を追加');
    await opponentAdd.props.onClick();
    h.render();
    assert.equal(h.data.ourScore, 3);
    assert.equal(h.data.opponentScore, 3);
});

test('前後半制の開始から終了まで進行ボタンで記録できる', async () => {
    const h = harness(null, { ...baseline, matchPhase: 'pre-game' });
    await h.click('前半開始');
    await h.click('A');
    await h.flush();
    await h.click('前半終了');
    assert.equal(h.data.matchPhase, 'halftime');
    await h.click('後半開始');
    await h.click('B');
    await h.flush();
    await h.click('試合終了');
    assert.equal(h.data.matchPhase, 'full-time');
    assert.equal(h.data.ourScore, 2);
    assert.equal(h.data.scorers1H, 'A');
    assert.equal(h.data.scorers2H, 'B');
    assert.equal(h.calls.at(-1).body.match.isLive, false);
});

test('1本制の開始から終了まで進行ボタンで記録できる', async () => {
    const h = harness(null, { ...baseline, matchFormat: 'one_game', matchPhase: 'pre-game' });
    await h.click('試合開始');
    await h.click('A');
    await h.flush();
    await h.click('試合終了');
    assert.equal(h.data.ourScore, 1);
    assert.equal(h.data.matchPhase, 'full-time');
});

test('未保存時の削除制限は理由を表示し保存後は削除を再び操作できる', async () => {
    const h = harness(null, { ...baseline });
    await h.click('A');
    assert.equal(h.button('この試合記録を削除する').props.disabled, true);
    assert.match(text(h.tree), /未保存の記録があるため削除できません/);
    assert.equal(h.calls.filter(call => call.method === 'DELETE').length, 0);
    await h.flush();
    assert.equal(h.button('この試合記録を削除する').props.disabled, false);
    await h.click('この試合記録を削除する');
    assert.equal(h.calls.at(-1).method, 'DELETE');
});
