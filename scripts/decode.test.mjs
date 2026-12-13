import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { decodeSubtitle } = require('../src/decode.js');

const TURKISH = 'Şimdi Iğdır\'a gidiyoruz, değil mi? Çünkü İzmir çok sıcak, hâlâ öyle. Üzülme, yarın döneriz.';
const CP1254 = { Ğ: 0xD0, İ: 0xDD, Ş: 0xDE, ğ: 0xF0, ı: 0xFD, ş: 0xFE };
const windows1254 = text => Buffer.from(Array.from(text, char => CP1254[char] ?? char.charCodeAt(0)));
const utf16be = text => Buffer.from(text, 'utf16le').swap16();

test('UTF-8 is read as before, and a byte order mark stays', () => {
    assert.equal(decodeSubtitle(Buffer.from(TURKISH)), TURKISH);
    assert.equal(decodeSubtitle(Buffer.from(`\uFEFF${TURKISH}`)), `\uFEFF${TURKISH}`);
    assert.equal(decodeSubtitle(Buffer.alloc(0)), '');
});

test('reads UTF-16 with a byte order mark', () => {
    const text = `\uFEFF${TURKISH}`;
    assert.equal(decodeSubtitle(Buffer.from(text, 'utf16le')), text);
    assert.equal(decodeSubtitle(utf16be(text)), text);
});

test('reads Turkish windows-1254', () => {
    assert.equal(decodeSubtitle(windows1254(TURKISH)), TURKISH);
});

test('a damaged UTF-8 file loses only the damaged letter', () => {
    for (const text of [TURKISH, '“Don’t,” he said – ♪ la la ♪']) {
        const bytes = Buffer.from(text);
        const broken = Buffer.concat([bytes, Buffer.from([0xC5]), bytes]);
        assert.equal(decodeSubtitle(broken), broken.toString('utf8'));
    }
});

test('other legacy encodings are not mistaken for Turkish', () => {
    // "Привет, как дела" in windows-1251, "Grüße, schöne Mädchen" in windows-1252.
    const russian = Buffer.from('cff0e8e2e5f22c20eae0ea20e4e5ebe0', 'hex');
    const german = Buffer.from('Grüße, schöne Mädchen', 'latin1');
    for (const bytes of [russian, german]) assert.equal(decodeSubtitle(bytes), bytes.toString('utf8'));
});

test('wrap-srt --in-place keeps the letters of a windows-1254 file', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'decode-'));
    try {
        const file = path.join(folder, 'film.srt');
        writeFileSync(file, windows1254('1\n00:00:01,000 --> 00:00:03,000\nŞimdi bu uzun altyazı satırını ikiye böleceğiz çünkü ekrana sığmıyor.\n'));
        execFileSync(process.execPath, [fileURLToPath(new URL('./wrap-srt.mjs', import.meta.url)), '--in-place', file]);
        assert.equal(readFileSync(file, 'utf8').split('\n').slice(2).join(' ').trim(), 'Şimdi bu uzun altyazı satırını ikiye böleceğiz çünkü ekrana sığmıyor.');
    } finally {
        rmSync(folder, { recursive: true });
    }
});
