// 사용법: node tools/find-photos.mjs [검색어 ...]   예) node tools/find-photos.mjs 김치전 kimchi-jeon
// 1) 최신 사진을 내려받고 2) 설명이 없는 사진(아직안본사진)을 알려 주고 3) my-photos/catalog.json 설명으로 검색한다.
// catalog.json 형식: {"my-photos/2026-12-10/120000_abcd.jpg": "김치전, 접시, 초간장, 클로즈업, 밝음"}
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const REPO = 'smjeh79/blog-images', ROOT = resolve(import.meta.dirname, '..');
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: ROOT, encoding: 'utf8' }).trim();
git('pull', '-q', '--rebase', '--autostash');
const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const words = process.argv.slice(2).map(norm).filter(Boolean), sha = git('rev-parse', 'origin/main');
const cat = JSON.parse(readFileSync(resolve(ROOT, 'my-photos/catalog.json'), 'utf8'));
const all = git('ls-tree', '-r', '--name-only', 'origin/main').split('\n').filter(p => /^(my-photos|\d{4}-).*\.(jpe?g|png|webp)$/i.test(p));
const mine = all.filter(p => p.startsWith('my-photos/'));
const match = p => !words.length || words.some(w => norm(p + ' ' + (cat[p] ?? '')).includes(w));
const row = p => ({ file: resolve(ROOT, p), 설명: cat[p], url: `https://raw.githubusercontent.com/${REPO}/${sha}/${p.split('/').map(encodeURIComponent).join('/')}` });
console.log(JSON.stringify({ 아직안본사진: mine.filter(p => !cat[p]).map(row), 내가찍은사진: mine.filter(p => cat[p] && match(p)).map(row),
  블로그에쓴사진: words.length ? all.filter(p => !p.startsWith('my-photos/') && match(p)).map(row) : [] }, null, 2));
