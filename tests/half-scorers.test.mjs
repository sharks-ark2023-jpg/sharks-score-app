import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const root = process.cwd();
function loader(stubs = {}, fakeProcess = process) {
    const cache = new Map();
    function load(filename) {
        filename = path.resolve(root, filename);
        if (cache.has(filename)) return cache.get(filename).exports;
        const compiledModule = { exports: {} };
        cache.set(filename, compiledModule);
        const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
        }).outputText;
        const localRequire = id => {
            if (Object.hasOwn(stubs, id)) return stubs[id];
            if (id.startsWith('@/') || id.startsWith('.')) {
                const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(filename), id);
                return load([target, `${target}.ts`, `${target}.tsx`].find(file => fs.existsSync(file)));
            }
            return require(id);
        };
        new Function('require', 'module', 'exports', 'process', source)(localRequire, compiledModule, compiledModule.exports, fakeProcess);
        return compiledModule.exports;
    }
    return load;
}
const load = loader();
const { computeGoalData: goal, computeRemoveGoalData: remove, computeScoreData: score, getUnassignedScorers: unassigned, setHalfScorers, canRemoveScorer } = load('src/lib/goal-records.ts');
const base = { matchId: 'test', matchFormat: 'halves', matchPhase: '1H', ourScore: 0, ourScore1H: 0, ourScore2H: 0, opponentScore: 0, scorers: '' };
const twoHalves = goal('B', goal('A', goal('A', base), '2H'), '2H');

test('前半・後半と同一選手の合計を保持し、入力を変更しない', () => {
    assert.equal(twoHalves.scorers, 'A(2), B');
    assert.equal(twoHalves.scorers1H, 'A');
    assert.equal(twoHalves.scorers2H, 'A, B');
    assert.equal(twoHalves.ourScore1H, 1);
    assert.equal(twoHalves.ourScore2H, 2);
    assert.equal(base.scorers, '');
    assert.deepEqual(unassigned(twoHalves), []);
});

test('終了後のハーフ指定追加・削除と別ハーフ誤削除防止', () => {
    const current = { ...twoHalves, matchPhase: 'full-time' };
    assert.equal(canRemoveScorer('B', '1H', current), false);
    assert.equal(remove('B', '1H', current), current);
    const updated = remove('B', '2H', current);
    assert.equal(updated.scorers, 'A(2)');
    assert.equal(updated.scorers2H, 'A');
    assert.equal(updated.ourScore2H, 1);
    assert.equal(updated.ourScore, 2);
    assert.equal(goal('C', current, '1H').scorers1H, 'A, C');
    assert.equal(remove('存在しない', '1H', current), current);
});

test('旧記録は推測せず、追加した分だけハーフに記録する', () => {
    const legacy = { ...base, ourScore: 3, ourScore1H: 2, ourScore2H: 1, scorers: 'A(2), B' };
    const updated = goal('A', legacy, '2H');
    assert.equal(updated.scorers1H, undefined);
    assert.equal(updated.scorers2H, 'A');
    assert.deepEqual(unassigned(updated), [{ name: 'A', goals: 2 }, { name: 'B', goals: 1 }]);
    const removed = remove('B', '1H', updated);
    assert.equal(removed.scorers, 'A(3)');
    assert.equal(removed.scorers2H, 'A');
    assert.equal(removed.ourScore1H, 1);
});

test('Live OFFの前後半入力を合計へ反映し、旧記録も保持', () => {
    let m = setHalfScorers(base, '1H', 'A(2)');
    m = setHalfScorers(m, '2H', 'A, B');
    assert.equal(m.scorers, 'A(3), B');
    m = setHalfScorers(m, '1H', '');
    assert.equal(m.scorers, 'A, B');
    const legacy = { ...base, scorers: 'C' };
    assert.equal(setHalfScorers(legacy, '1H', 'A').scorers, 'C, A');
});

test('Undo用スナップショットは内訳ごと復元でき、再読込も保持', () => {
    const snapshot = twoHalves;
    const added = goal('C', snapshot, '2H');
    assert.equal(added.scorers2H, 'A, B, C');
    assert.equal(snapshot.scorers2H, 'A, B');
    assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), twoHalves);
});

test('1本制の得点追加削除と相手スコア訂正は従来通り', () => {
    const m = goal('A', { ...base, matchFormat: 'one_game' });
    assert.equal(m.scorers1H, undefined);
    assert.equal(remove('A', '1H', m).ourScore, 0);
    assert.equal(score('opponent', 1, twoHalves, '2H').opponentScore2H, 1);
    assert.equal(remove('A', '1H', { ...twoHalves, ourScore1H: 0 }).ourScore, 3);
});

test('実表示コンポーネントが前半・後半・内訳未記録を区別する', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match: twoHalves }));
    assert.match(html, /前半.*1-0.*A.*後半.*2-0.*A、B/);
    assert.doesNotMatch(html, /内訳未記録/);
    const legacyHtml = renderToStaticMarkup(React.createElement(Breakdown, { match: { ...base, scorers: 'A(2)' } }));
    assert.match(legacyHtml, /得点者（試合全体）.*A\(2\)/);
    const oneGame = renderToStaticMarkup(React.createElement(Breakdown, { match: { ...base, matchFormat: 'one_game', scorers: 'A' } }));
    assert.doesNotMatch(oneGame, /前半|後半/);
});

test('Sheets通常保存→再読込、直接更新→再読込で内訳が残る（モック）', async () => {
    let rowData = {};
    const row = { rowNumber: 2, get: key => rowData[key], set: (key, value) => { rowData[key] = value; }, save: async () => {}, toObject: () => rowData };
    const sheet = { headerValues: ['matchId'], columnCount: 1, rowCount: 100,
        getRows: async () => rowData.matchId ? [row] : [], loadHeaderRow: async () => {},
        resize: async () => {}, setHeaderRow: async headers => { sheet.headerValues = headers; },
        addRow: async data => { rowData = data; return row; } };
    class Doc { sheetsByTitle = { U12_Matches: sheet }; async loadInfo() {} }
    class JWT {
        async request({ data, url, method }) {
            const field = range => {
                const letters = range.match(/!([A-Z]+)2$/)[1];
                const column = [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
                return sheet.headerValues[column];
            };
            if (method === 'GET') {
                return { data: { valueRanges: new URL(url).searchParams.getAll('ranges')
                    .map(range => ({ values: [[rowData[field(range)]]] })) } };
            }
            for (const cell of data.data) {
                rowData[field(cell.range)] = cell.values[0][0];
            }
        }
    }
    const sheets = loader({ 'google-spreadsheet': { GoogleSpreadsheet: Doc }, 'google-auth-library': { JWT }, '@/lib/spreadsheet-config': {} }, { env: { GOOGLE_SERVICE_ACCOUNT_EMAIL: 'test@example.invalid', GOOGLE_PRIVATE_KEY: 'test-placeholder' } })('src/lib/sheets.ts');
    const result = await sheets.upsertMatch('test-sheet', 'U12_Matches', twoHalves, 'test@example.invalid');
    let [saved] = await sheets.getMatches('test-sheet', 'U12_Matches');
    assert.equal(saved.scorers1H, 'A');
    assert.equal(saved.scorers2H, 'A, B');
    assert.equal(saved.scorers, 'A(2), B');
    const updated = goal('C', { ...saved, matchPhase: '2H' });
    await sheets.updateLiveMatchByCursor(result.cursor, updated, 'test@example.invalid');
    [saved] = await sheets.getMatches('test-sheet', 'U12_Matches');
    assert.equal(saved.scorers2H, 'A, B, C');
    assert.equal(saved.scorers, 'A(2), B, C');
    const removed = remove('C', '2H', saved);
    await sheets.upsertMatch('test-sheet', 'U12_Matches', removed, 'test@example.invalid');
    [saved] = await sheets.getMatches('test-sheet', 'U12_Matches');
    assert.equal(saved.scorers2H, 'A, B');
    rowData.lastUpdated = 'other-editor';
    await assert.rejects(sheets.updateLiveMatchByCursor(result.cursor, updated, 'test@example.invalid'), /CONFLICT/);
    await assert.rejects(sheets.upsertMatch('test-sheet', 'U12_Matches', updated, 'test@example.invalid', true), /CONFLICT/);
    await assert.rejects(sheets.upsertMatch('test-sheet', 'U12_Matches', { ...updated, lastUpdated: undefined }, 'test@example.invalid', true), /CONFLICT/);
    assert.equal(rowData.lastUpdated, 'other-editor');
});

test('スコアの−だけでは既知の得点者を取り残さず、未記録得点だけ減らせる', () => {
    assert.equal(score('our', -1, twoHalves, '1H'), twoHalves);
    const m = score('our', 1, twoHalves, '1H');
    assert.equal(score('our', -1, m, '1H').ourScore1H, 1);
    const mixed = { ...twoHalves, scorers: 'A(2), B, C' };
    assert.equal(canRemoveScorer('C', '1H', mixed), false);
});

test('APIが旧ヘッダーのトークンを通常保存へ切替え、新ヘッダーでは直接更新する', async () => {
    let used;
    let cursor = { spreadsheetId: 'test-sheet', sheetName: 'U12_Matches', matchId: 'test', headers: ['scorers'] };
    const fakeSave = kind => async () => { used = kind; return { lastUpdated: 'test-time', cursor }; };
    const route = loader({
        'next-auth': { getServerSession: async () => ({ user: { email: 'test@example.invalid' } }) },
        '@/lib/auth': { authOptions: {} },
        '@/lib/sheets': { upsertMatch: fakeSave('normal'), updateLiveMatchByCursor: fakeSave('direct') },
        '@/lib/spreadsheet-config': { getGradeSpreadsheetId: () => 'test-sheet' },
        '@/lib/match-save-token': { verifyMatchSaveToken: () => cursor, createMatchSaveToken: () => 'test-token' },
        '@/lib/cache': { invalidateCache: () => {} },
    })('src/app/api/matches/route.ts');
    const req = { json: async () => ({ grade: 'U12', match: twoHalves, syncMasters: false, saveToken: 'old-token' }) };
    assert.equal((await route.POST(req)).status, 200);
    assert.equal(used, 'normal');
    cursor = { ...cursor, headers: ['scorers', 'scorers1H', 'scorers2H'] };
    assert.equal((await route.POST(req)).status, 200);
    assert.equal(used, 'direct');
});

test('試合詳細とライブ記録画面の実コンポーネントに内訳が表示される', () => {
    const renderLoad = loader({
        '@/components/MatchAnalysis': { __esModule: true, default: () => null },
        'next/link': { __esModule: true, default: ({ children }) => React.createElement('a', null, children) },
        'next/navigation': { useRouter: () => ({}) },
        swr: { __esModule: true, default: () => ({ data: { settings: {}, masters: [] } }) },
    });
    const Detail = renderLoad('src/components/MatchDetailClient.tsx').default;
    const Form = renderLoad('src/components/MatchForm.tsx').default;
    const match = { ...twoHalves, matchDate: '2026-10-17', matchPhase: '2H', result: 'win', isLive: true };
    for (const [Component, props] of [[Detail, { match, gradeId: 'U12', isLoggedIn: false }], [Form, { initialMatch: match, gradeId: 'U12' }]]) {
        const html = renderToStaticMarkup(React.createElement(Component, props));
        assert.match(html, /前半.*1-0.*A.*後半.*2-0.*A、B/);
    }
    const offline = renderToStaticMarkup(React.createElement(Form, { gradeId: 'U12', initialMatch: { ...match, matchPhase: 'pre-game', isLive: false } }));
    assert.match(offline, /前半の得点者/);
    assert.match(offline, /後半の得点者/);
});

test('既存の得点ランキングは合計得点者から同じ結果を算出する', () => {
    const { calcTopScorers } = load('src/lib/scoring.ts');
    assert.deepEqual(calcTopScorers([twoHalves]), [{ name: 'A', goals: 2 }, { name: 'B', goals: 1 }]);
});

test('得点者なしの0点で−を押しても得点者削除エラーの対象にならない', () => {
    const m = score('our', -1, base, '1H');
    assert.notEqual(m, base);
    assert.equal(m.ourScore, 0);
    assert.equal(m.ourScore1H, 0);
});


test('希望された前半1-0・後半0-1を得点者と同じ行で表示する', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { ...base, ourScore: 1, opponentScore: 1, ourScore1H: 1, opponentScore1H: 0, ourScore2H: 0, opponentScore2H: 1, scorers: 'たいせい', scorers1H: 'たいせい' };
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.match(html, /前半.*1-0.*たいせい.*後半.*0-1/);
    assert.doesNotMatch(html, /記録なし|内訳未記録/);
});

test('旧記録の得点者はスコアからハーフを特定できる場合のみ併記する', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { ...base, ourScore: 1, opponentScore: 1, ourScore1H: 1, opponentScore1H: 0, ourScore2H: 0, opponentScore2H: 1, scorers: 'たいせい' };
    const before = JSON.stringify(match);
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.match(html, /前半.*1-0.*たいせい.*後半.*0-1/);
    assert.doesNotMatch(html, /試合全体|記録なし/);
    assert.equal(JSON.stringify(match), before);
    const ambiguous = { ...match, ourScore: 2, ourScore2H: 1, scorers: 'たいせい, A' };
    const unknownHtml = renderToStaticMarkup(React.createElement(Breakdown, { match: ambiguous }));
    assert.match(unknownHtml, /得点者（試合全体）.*たいせい、A/);
    assert.doesNotMatch(unknownHtml, /記録なし|内訳未記録/);
});

test('前後半スコア自体がない旧記録に0-0を作らず、合計得点者を保つ', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { matchFormat: 'halves', ourScore: 2, opponentScore: 1, scorers: 'A(2)' };
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.match(html, /得点者（試合全体）.*A\(2\)/);
    assert.doesNotMatch(html, /0-0|記録なし/);
});

test('合計と片方のハーフから空欄の前後半スコアを確定し、0-—を出さない', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { matchFormat: 'halves', ourScore: 1, opponentScore: 1, ourScore1H: 1, opponentScore2H: 1, scorers: 'たいせい' };
    const before = JSON.stringify(match);
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.match(html, /前半.*1-0.*たいせい.*後半.*0-1/);
    assert.doesNotMatch(html, /—|未入力/);
    assert.equal(JSON.stringify(match), before);
});

test('総失点0の旧記録は前後半とも0と確定できる', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { matchFormat: 'halves', ourScore: 2, opponentScore: 0, ourScore1H: 2, scorers: 'A(2)' };
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.match(html, /前半.*2-0.*A\(2\).*後半.*0-0/);
    assert.doesNotMatch(html, /—/);
});

test('両ハーフ空欄で合計だけが正数の場合は勝手に配分しない', () => {
    const Breakdown = load('src/components/ScorerBreakdown.tsx').default;
    const match = { matchFormat: 'halves', ourScore: 0, opponentScore: 3, ourScore1H: 0 };
    const html = renderToStaticMarkup(React.createElement(Breakdown, { match }));
    assert.doesNotMatch(html, /0-—|0-0|0-3|—/);
    assert.match(html, /自チーム 0.*相手 未入力/);
});

test('記録済みの前後半スコアは合計と矛盾しても上書きしない', () => {
    const { resolveHalfScores } = load('src/lib/half-scores.ts');
    assert.deepEqual(resolveHalfScores(1, 2, 3), [2, 3]);
    assert.deepEqual(resolveHalfScores(1, 2, undefined), [2, undefined]);
    assert.deepEqual(resolveHalfScores(undefined, 1, undefined), [1, undefined]);
    assert.deepEqual(resolveHalfScores(3, undefined, 1), [2, 1]);
});

test('試合とBANDの初期日付を日本時間の午前0時で切り替える', () => {
    const { todayInJapan } = load('src/lib/date.ts');
    assert.equal(todayInJapan(new Date('2026-12-26T08:30:00+09:00')), '2026-12-26');
    assert.equal(todayInJapan(new Date('2026-12-26T23:59:59+09:00')), '2026-12-26');
    assert.equal(todayInJapan(new Date('2026-12-27T00:00:00+09:00')), '2026-12-27');
});

test('BANDには指定日付の非ライブ試合だけが含まれる', () => {
    const { completedMatchesOnDate } = load('src/lib/band.ts');
    const records = [
        { matchId: 'finished', matchDate: '2026-12-26', isLive: false },
        { matchId: 'live', matchDate: '2026-12-26', isLive: true },
        { matchId: 'other', matchDate: '2026-12-25', isLive: false },
    ];
    assert.deepEqual(completedMatchesOnDate(records, '2026-12-26').map(match => match.matchId), ['finished']);
});

test('BAND簡易・詳細出力は選択済み試合の会場・形式・PKを正しく扱う', () => {
    const { generateBandText } = load('src/lib/band.ts');
    const base = { matchDate: '2026-12-26', isLive: false, ourScore: 1, opponentScore: 1, result: 'draw', scorers: 'A(2), B' };
    const selected = [
        { ...base, matchId: 'a', matchType: 'friendly', matchFormat: 'one_game', matchDuration: 15, opponentName: 'A FC', venueName: '会場A' },
        { ...base, matchId: 'b', matchType: 'tournament', tournamentName: '大会B', matchFormat: 'halves', opponentName: 'B FC', venueName: '会場B', pkInfo: { isPk: true, ourPkScore: 4, opponentPkScore: 3 } },
        { ...base, matchId: 'c', isLive: true, opponentName: 'LIVE FC' },
    ];
    const simple = generateBandText(selected, 'U10', '2026-12-26', 'simple');
    assert.match(simple, /12月26日\(土\) フレンドリー/);
    assert.match(simple, /@会場A\n15分１本/);
    assert.match(simple, /大会B\n@会場B\n前後半/);
    assert.match(simple, /②△1-1（PK 4-3）/);
    assert.doesNotMatch(simple, /LIVE FC/);
    const detailed = generateBandText(selected, 'U10', '2026-12-26', 'detailed');
    assert.match(detailed, /① vs A FC/);
    assert.match(detailed, /② vs B FC/);
    assert.match(detailed, /得点：A×2、B/);
    assert.doesNotMatch(detailed, /LIVE FC/);
    const one = generateBandText([selected[1]], 'U10', '2026-12-26', 'detailed');
    assert.doesNotMatch(one, /A FC|会場A/);
    assert.match(one, /① vs B FC/);
    assert.equal(generateBandText([], 'U10', '2026-12-26', 'simple'), '（この日の試合記録がありません）');
});

test('未認証の試合・編集ロック・設定・マスタ・AI分析の書込APIは401を返す', async () => {
    const noWrite = () => { throw new Error('未認証リクエストが外部処理に到達した'); };
    const mockedLoad = loader({
        'next-auth': { getServerSession: async () => null },
        '@/lib/auth': { authOptions: {} },
        '@/lib/sheets': { upsertMatch: noWrite, updateLiveMatchByCursor: noWrite, deleteMatch: noWrite, updateMatchLock: noWrite, getMatches: noWrite, updateGlobalSettings: noWrite, updateCommonMaster: noWrite, getGoogleSheet: noWrite },
        '@/lib/spreadsheet-config': { getGradeSpreadsheetId: noWrite, getCommonSpreadsheetId: noWrite },
        '@/lib/settings-cache': { getCachedSettingsBundle: noWrite, invalidateSettingsBundle: noWrite },
        '@/lib/match-save-token': { verifyMatchSaveToken: noWrite, createMatchSaveToken: noWrite },
        '@google/generative-ai': { GoogleGenerativeAI: noWrite },
    }, { env: {} });
    for (const [file, methods] of [
        ['matches', ['POST', 'DELETE']],
        ['matches/lock', ['POST']],
        ['settings', ['POST']],
        ['masters', ['POST', 'DELETE']],
        ['matches/analyze', ['POST']],
    ]) {
        const route = mockedLoad(`src/app/api/${file}/route.ts`);
        for (const method of methods) {
            const result = await route[method]({ json: noWrite, url: 'https://example.invalid/api' });
            assert.equal(result.status, 401, `${method} ${file}`);
        }
    }
});

test('編集ロックは他の担当者を拒否し取得と解除を保持する（モック）', async () => {
    const writes = [];
    let existing = { matchId: 'test', editingBy: 'other@example.invalid', editingExpires: '2099-01-01T00:00:00Z' };
    const route = loader({
        'next-auth': { getServerSession: async () => ({ user: { email: 'test@example.invalid' } }) },
        '@/lib/auth': { authOptions: {} },
        '@/lib/sheets': { getMatches: async () => [existing], updateMatchLock: async (...args) => { writes.push(args); } },
        '@/lib/spreadsheet-config': { getGradeSpreadsheetId: () => 'test-sheet' },
    })('src/app/api/matches/lock/route.ts');
    const request = action => ({ json: async () => ({ grade: 'U12', matchId: 'test', action }) });
    assert.equal((await route.POST(request('acquire'))).status, 423);
    assert.equal(writes.length, 0);
    existing = { ...existing, editingExpires: '2000-01-01T00:00:00Z' };
    assert.equal((await route.POST(request('acquire'))).status, 200);
    assert.equal(writes[0][3], 'test@example.invalid');
    assert.equal((await route.POST(request('release'))).status, 200);
    assert.deepEqual(writes[1].slice(3), [null, null]);
});

test('ライブ入力のLIVE表示と前後半内訳の初期表示を保持する', () => {
    const renderLoad = loader({
        'next/navigation': { useRouter: () => ({}) },
        swr: { __esModule: true, default: () => ({ data: { settings: {}, masters: [] } }) },
    });
    const Form = renderLoad('src/components/MatchForm.tsx').default;
    const html = renderToStaticMarkup(React.createElement(Form, { initialMatch: { ...twoHalves, matchPhase: '2H', isLive: true }, gradeId: 'U12' }));
    assert.match(html, />LIVE<\/span>/);
    assert.match(html, /<details[^>]* open=""/);
    assert.match(html, /前後半・得点者の内訳/);
});

test('最終更新時刻は保存済みの時刻を日本時間へ変換し未記録や時差不明を推測しない', () => {
    const { formatMatchUpdatedAt } = load('src/lib/date.ts');
    assert.equal(formatMatchUpdatedAt('2026-12-26T15:00:01.000Z'), '2026/12/27 00:00:01');
    assert.equal(formatMatchUpdatedAt('2026-12-26T13:01:02+09:00'), '2026/12/26 13:01:02');
    assert.equal(formatMatchUpdatedAt('2026-12-26 12:00:00'), null);
    assert.equal(formatMatchUpdatedAt(''), null);
    assert.equal(formatMatchUpdatedAt(undefined), null);
    assert.equal(formatMatchUpdatedAt('not-a-date'), null);
});

test('ライブ一覧と試合詳細に実データの最終更新時刻を表示する', () => {
    const renderLoad = loader({
        '@/components/MatchAnalysis': { __esModule: true, default: () => null },
        'next/link': { __esModule: true, default: ({ children }) => React.createElement('a', null, children) },
    });
    const List = renderLoad('src/components/MatchList.tsx').default;
    const Detail = renderLoad('src/components/MatchDetailClient.tsx').default;
    const match = { ...twoHalves, matchDate: '2026-12-26', matchPhase: '2H', opponentName: 'TEST', result: 'win', isLive: true, lastUpdated: '2026-12-26T15:00:01.000Z' };
    for (const [Component, props] of [[List, { matches: [match], gradeId: 'U12' }], [Detail, { match, gradeId: 'U12', isLoggedIn: false }]]) {
        const html = renderToStaticMarkup(React.createElement(Component, props));
        assert.match(html, /最終更新.*2026\/12\/27 00:00:01/);
        assert.match(html, /dateTime="2026-12-26T15:00:01.000Z"/i);
    }
    const unknown = renderToStaticMarkup(React.createElement(Detail, { match: { ...match, lastUpdated: undefined, isLive: false }, gradeId: 'U12', isLoggedIn: false }));
    assert.match(unknown, /最終更新 不明/);
});

test('対戦相手別成績は表記差だけを統合し非ライブの勝敗・得失点・直近5試合を集計する', () => {
    const { summarizeOpponents } = load('src/lib/opponent-stats.ts');
    const fixture = [
        { matchId: 'older', matchDate: '2025-01-01', opponentName: 'Blue FC', result: 'win', ourScore: 2, opponentScore: 0 },
        { matchId: 'new', matchDate: '2026-12-26', opponentName: 'ＢＬＵＥ　ＦＣ', result: 'draw', ourScore: 1, opponentScore: 1, pkInfo: { isPk: true, ourPkScore: 4, opponentPkScore: 3 } },
        { matchId: 'second', matchDate: '2026-12-25', opponentName: 'blue fc', result: 'loss', ourScore: 0, opponentScore: 3 },
        { matchId: 'live', matchDate: '2026-12-27', opponentName: 'Blue FC', result: 'win', ourScore: 10, opponentScore: 0, isLive: true },
        { matchId: 'other', matchDate: '2026-12-26', opponentName: 'Blue FC Jr', result: 'win', ourScore: 5, opponentScore: 1 },
        { matchId: 'blank', matchDate: '2026-12-26', opponentName: '　', result: 'win', ourScore: 1, opponentScore: 0 },
        { matchId: 'unknown', matchDate: '2026-12-24', opponentName: 'blue fc', result: 'win', ourScore: NaN, opponentScore: 3 },
        { matchId: 'early1', matchDate: '2024-02-01', opponentName: 'blue fc', result: 'win', ourScore: 1, opponentScore: 0 },
        { matchId: 'early2', matchDate: '2024-01-01', opponentName: 'blue fc', result: 'win', ourScore: 1, opponentScore: 0 },
        { matchId: 'not-finished', matchDate: '2026-12-23', opponentName: 'blue fc', result: '', ourScore: 10, opponentScore: 0 },
    ];
    const before = fixture.map(match => match.matchId);
    const groups = summarizeOpponents(fixture);
    assert.equal(groups.length, 2);
    const blue = groups.find(group => group.key === 'bluefc');
    assert.equal(blue.name, 'ＢＬＵＥ　ＦＣ');
    assert.deepEqual([blue.total, blue.win, blue.draw, blue.loss, blue.scored, blue.conceded, blue.scoreCount, blue.winRate], [6, 4, 1, 1, 5, 4, 5, 67]);
    assert.deepEqual(blue.recent.map(match => match.matchId), ['new', 'second', 'unknown', 'older', 'early1']);
    assert.deepEqual(fixture.map(match => match.matchId), before);
    assert.deepEqual(summarizeOpponents([]), []);
});

test('対戦相手の別名は明示したグループだけを統合し、解除で元の成績に戻る', () => {
    const { parseOpponentAliases } = load('src/lib/opponent-aliases.ts');
    const { summarizeOpponents } = load('src/lib/opponent-stats.ts');
    const records = [
        { matchId: 'one', matchDate: '2026-12-20', opponentName: 'FC A', result: 'win', matchType: 'friendly', ourScore: 2, opponentScore: 0 },
        { matchId: 'two', matchDate: '2026-12-21', opponentName: 'Ａクラブ', result: 'draw', matchType: 'tournament', ourScore: 1, opponentScore: 1 },
        { matchId: 'three', matchDate: '2026-12-22', opponentName: 'Aジュニア', result: 'loss', matchType: 'friendly', ourScore: 0, opponentScore: 1 },
        { matchId: 'different', matchDate: '2026-12-23', opponentName: 'FC A B', result: 'loss', matchType: 'friendly', ourScore: 0, opponentScore: 3 },
    ];
    const original = JSON.stringify(records);
    const parsed = parseOpponentAliases('FC A = Ａクラブ、Aジュニア\nＦＣ Ａ = Aクラブ');
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.groups.length, 1);
    assert.deepEqual(parsed.groups[0].aliases, ['Ａクラブ', 'Aジュニア']);
    const groups = summarizeOpponents(records, 'all', parsed.groups);
    assert.equal(groups.length, 2);
    const grouped = groups.find(group => group.key === 'fca');
    assert.equal(grouped.name, 'FC A');
    assert.deepEqual([grouped.total, grouped.win, grouped.draw, grouped.loss, grouped.scored, grouped.conceded], [3, 1, 1, 1, 3, 2]);
    assert.equal(summarizeOpponents(records, 'tournament', parsed.groups)[0].total, 1);
    const friendly = summarizeOpponents(records, 'friendly', parsed.groups).find(group => group.key === 'fca');
    assert.deepEqual([friendly.total, friendly.win, friendly.loss], [2, 1, 1]);
    assert.equal(summarizeOpponents(records, 'all', parseOpponentAliases('').groups).length, 4);
    assert.equal(JSON.stringify(records), original);
});

test('別名設定の曖昧な重複・循環・不正形式は部分適用せず拒否する', () => {
    const { parseOpponentAliases } = load('src/lib/opponent-aliases.ts');
    for (const value of ['A = B\nC = B', 'A = B\nB = A', 'A = B\nB = C', 'A = B\n不正な行']) {
        const parsed = parseOpponentAliases(value);
        assert.ok(parsed.error);
        assert.deepEqual(parsed.groups, []);
    }
});

test('共通設定シートの旧ヘッダーを保持し別名設定だけを追加・取得・解除できる（モック）', async () => {
    const headers = ['teamName', 'teamLogoUrl', 'teamColor', 'gradesConfig', 'commonSpreadsheetId', 'lastUpdated', 'lastUpdatedBy'];
    let rowData = { teamName: '既存名', teamColor: '#00693E', gradesConfig: 'U12:existing', commonSpreadsheetId: 'existing', lastUpdated: 'old', lastUpdatedBy: 'old' };
    const row = { toObject: () => ({ ...rowData }), get: key => rowData[key], set: (key, value) => { rowData[key] = value; }, save: async () => {} };
    const sheet = { headerValues: [...headers], columnCount: 7, rowCount: 10, getRows: async () => [row],
        loadHeaderRow: async () => {}, resize: async options => { sheet.columnCount = options.columnCount; },
        setHeaderRow: async values => { sheet.headerValues = values; } };
    class Doc { sheetsByTitle = { GlobalSettings: sheet }; async loadInfo() {} }
    class JWT {}
    const sheets = loader({
        'google-spreadsheet': { GoogleSpreadsheet: Doc }, 'google-auth-library': { JWT },
        '@/lib/spreadsheet-config': { getCommonSpreadsheetId: () => 'test-only' },
    }, { env: { GOOGLE_SERVICE_ACCOUNT_EMAIL: 'test@example.invalid', GOOGLE_PRIVATE_KEY: 'test-placeholder' } })('src/lib/sheets.ts');
    assert.equal((await sheets.getSettingsBundle()).settings.opponentAliases, undefined);
    await sheets.updateGlobalSettings({ teamName: '既存名' }, 'test@example.invalid');
    assert.deepEqual(sheet.headerValues, headers);
    await sheets.updateGlobalSettings({ opponentAliases: 'A = B' }, 'test@example.invalid');
    assert.deepEqual(sheet.headerValues, [...headers, 'opponentAliases']);
    assert.equal((await sheets.getSettingsBundle()).settings.opponentAliases, 'A = B');
    assert.equal((await sheets.getGlobalSettings()).opponentAliases, 'A = B');
    await sheets.updateGlobalSettings({ teamColor: '#000000' }, 'test@example.invalid');
    assert.equal((await sheets.getSettingsBundle()).settings.opponentAliases, 'A = B');
    assert.equal(rowData.teamName, '既存名');
    assert.equal(rowData.gradesConfig, 'U12:existing');
    await sheets.updateGlobalSettings({ opponentAliases: '' }, 'test@example.invalid');
    assert.equal((await sheets.getGlobalSettings()).opponentAliases, '');
    assert.equal(rowData.commonSpreadsheetId, 'existing');
});

test('設定APIは不正な別名を保存せず、妥当な設定と解除のみを受け付ける', async () => {
    const writes = [];
    const route = loader({
        'next-auth': { getServerSession: async () => ({ user: { email: 'test@example.invalid' } }) },
        '@/lib/auth': { authOptions: {} },
        '@/lib/sheets': { updateGlobalSettings: async data => writes.push(data) },
        '@/lib/spreadsheet-config': { getCommonSpreadsheetId: () => 'test-only' },
        '@/lib/settings-cache': { invalidateSettingsBundle() {} },
    })('src/app/api/settings/route.ts');
    for (const value of ['A = B\nC = B', 42, null]) {
        const response = await route.POST({ json: async () => ({ opponentAliases: value }) });
        assert.equal(response.status, 400);
    }
    assert.equal(writes.length, 0);
    for (const value of ['A = B', '']) assert.equal((await route.POST({ json: async () => ({ opponentAliases: value }) })).status, 200);
    assert.deepEqual(writes, [{ opponentAliases: 'A = B' }, { opponentAliases: '' }]);
});

test('類似チーム候補は表記差を除き近い名称だけを提示する', () => {
    const { similarOpponentNames, uniqueOpponentNames } = load('src/lib/opponent-alias-candidates.ts');
    const names = ['カンテラ', 'カンテラFC十条', 'カンテラ十条', 'アミーゴ', 'アミーゴFC', 'アミーゴ ＦＣ', 'FCレパード', 'FCレパードJr'];
    assert.deepEqual(new Set(similarOpponentNames('カンテラ', names)), new Set(['カンテラFC十条', 'カンテラ十条']));
    assert.deepEqual(similarOpponentNames('アミーゴ', names), ['アミーゴFC']);
    assert.deepEqual(similarOpponentNames('FCレパード', names), ['FCレパードJr']);
    assert.equal(uniqueOpponentNames(names).length, 7);
});

test('類似チーム候補は全学年の履歴を読み取り一部失敗でも取得済み名称を保持する', async () => {
    const { loadOpponentHistoryNames } = load('src/lib/opponent-alias-candidates.ts');
    const requests = [];
    const result = await loadOpponentHistoryNames(async url => {
        requests.push(url);
        if (url === '/api/grades') return { ok: true, json: async () => [{ name: 'U12' }, { name: 'U10' }, { name: '低学年' }] };
        if (url === '/api/matches?grade=U12') return { ok: true, json: async () => ({ matches: [{ opponentName: 'アミーゴ' }, { opponentName: 'アミーゴFC' }] }) };
        if (url === '/api/matches?grade=U10') return { ok: true, json: async () => ({ matches: [{ opponentName: 'アミーゴ ＦＣ' }, { opponentName: '別チーム' }, {}] }) };
        return { ok: false };
    });
    assert.deepEqual(new Set(result.names), new Set(['アミーゴ', 'アミーゴFC', '別チーム']));
    assert.deepEqual(result.failedGrades, ['低学年']);
    assert.deepEqual(requests, ['/api/grades', '/api/matches?grade=U12', '/api/matches?grade=U10', '/api/matches?grade=' + encodeURIComponent('低学年')]);
});
