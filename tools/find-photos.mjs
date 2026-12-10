// 사용법: node tools/find-photos.mjs [검색어 ...]   예) node tools/find-photos.mjs 김치전 kimchi-jeon
// 휴대폰 사진(my-photos)을 먼저, 블로그에 썼던 사진을 그다음에 보여 준다. 검색어가 없으면 휴대폰 사진 전체.
import { execFileSync } from 'node:child_process';
const REPO = 'smjeh79/blog-images';
const api = p => JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/${p}`], { encoding: 'utf8', maxBuffer: 5e7 }));
const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const words = process.argv.slice(2).map(norm).filter(Boolean);
const sha = api('commits/main').sha, tree = api(`git/trees/${sha}?recursive=1`);
if (tree.truncated) console.error('경고: 파일이 많아 목록 일부가 빠졌습니다.');
const hit = tree.tree.filter(f => f.type === 'blob' && /\.(jpe?g|png|webp)$/i.test(f.path) && /^(my-photos|\d{4}-)/.test(f.path)
  && (words.length ? words.some(w => norm(f.path).includes(w)) : f.path.startsWith('my-photos/')));
const row = f => ({ path: f.path, url: `https://raw.githubusercontent.com/${REPO}/${sha}/${f.path.split('/').map(encodeURIComponent).join('/')}` });
const mine = hit.filter(f => f.path.startsWith('my-photos/')), rest = hit.filter(f => !f.path.startsWith('my-photos/'));
console.log(JSON.stringify({ 내가찍은사진: mine.map(row), 블로그에쓴사진: rest.map(row) }, null, 2));
