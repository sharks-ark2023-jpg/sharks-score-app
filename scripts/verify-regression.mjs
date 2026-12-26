import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { run } from 'node:test';
import { fileURLToPath } from 'node:url';
// Keep the match-calendar fixtures aligned with the application's Japanese users.
process.env.TZ = 'Asia/Tokyo';

const inventoryURL = new URL('../tests/required-tests.json', import.meta.url);
const requiredTests = JSON.parse(readFileSync(inventoryURL, 'utf8'));

const baseline = process.env.REGRESSION_BASE_SHA;
if (baseline) {
    if (!/^[a-f0-9]{40}$/i.test(baseline)) throw new Error('Invalid regression baseline SHA');
    execFileSync('git', ['cat-file', '-e', baseline + '^{commit}']);
    const manifestPath = 'tests/required-tests.json';
    const exists = execFileSync('git', ['ls-tree', '--name-only', baseline, manifestPath], { encoding: 'utf8' }).trim();
    if (exists) {
        const previous = JSON.parse(execFileSync('git', ['show', baseline + ':' + manifestPath], { encoding: 'utf8' }));
        const removed = previous.filter(name => !requiredTests.includes(name));
        if (removed.length) {
            console.error('Required regression tests removed from baseline:', removed);
            process.exit(1);
        }
        console.log('Baseline inventory retained:', previous.length, 'tests');
    } else {
        console.log('Initial regression inventory: baseline predates manifest.');
    }
}

const files = readdirSync(new URL('../tests/', import.meta.url))
    .filter(name => name.endsWith('.test.mjs'))
    .sort()
    .map(name => new URL(`../tests/${name}`, import.meta.url));

if (!files.length || !Array.isArray(requiredTests) || !requiredTests.length || requiredTests.some(name => typeof name !== 'string' || !name.trim()) || new Set(requiredTests).size !== requiredTests.length) {
    console.error('Regression inventory or test files are missing or duplicated.');
    process.exit(1);
}

const passed = new Set();
let failures = 0;
let total = 0;
for await (const event of run({ files: files.map(fileURLToPath), timeout: 120_000 })) {
    if (event.type !== 'test:pass' && event.type !== 'test:fail') continue;
    const { name, details, skip, todo } = event.data;
    if (details?.type === 'suite') continue;
    if (event.type === 'test:fail' || skip || todo) {
        failures++;
        console.error(`FAIL ${name}`, details?.error ?? (skip ? 'skipped' : 'todo'));
        continue;
    }
    if (passed.has(name)) {
        failures++;
        console.error(`FAIL duplicate test name: ${name}`);
        continue;
    }
    total++;
    passed.add(name);
    console.log(`PASS ${name}`);
}

const missing = requiredTests.filter(name => !passed.has(name));
for (const name of missing) console.error(`MISSING required regression: ${name}`);
console.log(`Regression checks: ${total} passed; ${failures} failed/skipped; ${missing.length} required tests missing.`);
if (failures || missing.length) process.exitCode = 1;
