import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

test('リリース検証は必須テストの消失・skip・todo・失敗をすべて拒否する', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sharks-gate-test-'));
    try {
        mkdirSync(join(dir, 'scripts'));
        mkdirSync(join(dir, 'tests'));
        copyFileSync(new URL('../scripts/verify-regression.mjs', import.meta.url), join(dir, 'scripts/verify-regression.mjs'));
        writeFileSync(join(dir, 'tests/required-tests.json'), JSON.stringify(['required case']));
        const cases = [
            { source: "test('required case', () => {});", pass: true },
            { source: "test('different case', () => {});", pass: false },
            { source: "test.skip('required case', () => {});", pass: false },
            { source: "test.todo('required case');", pass: false },
            { source: "test('required case', () => { throw new Error('failure'); });", pass: false },
        ];
        const env = { ...process.env, REGRESSION_BASE_SHA: '' };
        delete env.NODE_TEST_CONTEXT;
        for (const scenario of cases) {
            writeFileSync(join(dir, 'tests/fixture.test.mjs'), "import { test } from 'node:test';\n" + scenario.source);
            const result = spawnSync(process.execPath, ['scripts/verify-regression.mjs'], {
                cwd: dir, encoding: 'utf8', env,
            });
            assert.equal(result.status === 0, scenario.pass, result.stdout + result.stderr);
        }

        // Even a passing replacement case cannot remove a test from the previous manifest.
        const git = (...args) => execFileSync('git', args, { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        git('init');
        // Isolate the fixture from user/global signing and identity settings.
        git('add', 'tests/required-tests.json');
        git('-c', 'user.name=Regression Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false',
            '-c', 'core.hooksPath=/dev/null', 'commit', '-m', 'baseline fixture');
        const sha = git('rev-parse', 'HEAD').trim();
        writeFileSync(join(dir, 'tests/required-tests.json'), JSON.stringify(['replacement case']));
        writeFileSync(join(dir, 'tests/fixture.test.mjs'), "import { test } from 'node:test';\ntest('replacement case', () => {});");
        const result = spawnSync(process.execPath, ['scripts/verify-regression.mjs'], {
            cwd: dir, encoding: 'utf8', env: { ...env, REGRESSION_BASE_SHA: sha },
        });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /Required regression tests removed from baseline/);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
