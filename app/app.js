const REPO = 'smjeh79/blog-images', API = `https://api.github.com/repos/${REPO}`, KEY = 'blogPhotoToken';
const $ = id => document.getElementById(id);
const pics = []; let busy = false, lastPaths = [];
const token = () => localStorage.getItem(KEY) || '';
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const say = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : ''; };
const clean = s => s.normalize('NFC').trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

async function gh(path, opt = {}, tok = token()) {
  let r;
  try { r = await fetch(API + path, { cache: 'no-store', ...opt, headers: { Accept: 'application/vnd.github+json', ...(tok && { Authorization: `Bearer ${tok}` }) } }); }
  catch { throw Error('인터넷 연결을 확인하고 다시 눌러 주세요.'); }
  if (r.ok) return r.json();
  const e = Error(r.status === 401 ? '열쇠가 틀렸거나 기간이 끝났어요. 설정에서 새 열쇠를 넣어 주세요.'
    : r.status === 403 || r.status === 404 ? '저장 권한이 없어요. 열쇠를 만들 때 blog-images를 골랐는지 확인해 주세요.'
    : `깃허브 오류(${r.status})예요. 잠시 뒤 다시 눌러 주세요.`);
  e.status = r.status; throw e;
}

// 새로 그려서 저장하므로 위치 정보(EXIF)가 빠지고 용량이 줄어든다.
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9));
    if (!b) throw Error(); return b;
  } finally { URL.revokeObjectURL(url); }
}
const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });

function draw() {
  $('picked').replaceChildren(...pics.map(p => {
    const f = document.createElement('figure'), i = new Image(), b = document.createElement('button');
    i.src = p.url; i.alt = '고른 사진'; b.textContent = '✕'; b.setAttribute('aria-label', '이 사진 빼기'); b.disabled = busy;
    b.onclick = () => { pics.splice(pics.indexOf(p), 1); URL.revokeObjectURL(p.url); draw(); };
    f.append(i, b); return f;
  }));
  $('up').textContent = pics.length ? `${pics.length}장 깃허브에 저장` : '깃허브에 저장';
  $('up').disabled = busy || !pics.length;
  document.querySelectorAll('.file').forEach(e => e.classList.toggle('off', busy));
  $('cam').disabled = $('alb').disabled = $('name').disabled = $('gear').disabled = busy;
}
async function add(e) {
  const files = [...e.target.files]; e.target.value = ''; let bad = 0; busy = true; draw(); say('사진을 준비하고 있어요…');
  for (const f of files) try { const blob = await shrink(f); pics.push({ blob, url: URL.createObjectURL(blob) }); } catch { bad++; }
  busy = false; draw(); say(bad ? `${bad}장은 열 수 없는 사진이라 뺐어요.` : '', bad);
}
$('cam').onchange = $('alb').onchange = add;

$('up').onclick = async () => {
  const name = clean($('name').value);
  if (!name) { say('무슨 사진인지 먼저 적어 주세요.', true); return $('name').focus(); }
  busy = true; draw(); let n = 0, total = pics.length; const added = [];
  try {
    while (pics.length) {
      say(`저장하는 중이에요… ${n + 1}/${total}`);
      const p = pics[0], d = new Date(Date.now() + 9 * 36e5).toISOString();
      p.path ||= `my-photos/${name}/${d.slice(0, 10)}_${d.slice(11, 19).replace(/:/g, '')}_${Math.random().toString(36).slice(2, 6)}.jpg`;
      const body = JSON.stringify({ message: `사진 추가: ${name}`, branch: 'main', content: await b64(p.blob) });
      for (let t = 0; ; t++) try { await gh('/contents/' + enc(p.path), { method: 'PUT', body }); break; }
        catch (e) {
          // 422: 이전 시도가 실제로는 저장됐는데 응답만 끊긴 경우
          if (e.status === 422 && p.tried) break;
          p.tried = true;
          if (e.status !== 409 || t >= 3) throw e;
          await new Promise(r => setTimeout(r, 800 * (t + 1)));
        }
      added.push(p.path); pics.shift(); URL.revokeObjectURL(p.url); n++; draw();
    }
    say(`${n}장을 저장했어요.`);
  } catch (e) { say(`${n ? n + '장은 저장했어요. ' : ''}${e.message}`, true); }
  busy = false; draw(); show([...new Set([...lastPaths, ...added])]);
};

function show(paths) {
  lastPaths = paths;
  const key = p => p.split('/').pop(), list = [...paths].sort((a, b) => key(b).localeCompare(key(a)));
  $('names').replaceChildren(...[...new Set(list.map(p => p.split('/')[1]))].map(n => { const o = document.createElement('option'); o.value = n; return o; }));
  $('saved').replaceChildren(...list.slice(0, 30).map(p => {
    const f = document.createElement('figure'), i = new Image(), c = document.createElement('figcaption');
    i.loading = 'lazy'; i.src = `https://raw.githubusercontent.com/${REPO}/main/${enc(p)}`; i.alt = c.textContent = p.split('/')[1];
    f.append(i, c); return f;
  }));
  $('none').textContent = list.length ? '' : '아직 저장한 사진이 없어요.';
}
async function load() {
  try { const t = await gh('/git/trees/main?recursive=1'); show(t.tree.map(x => x.path).filter(p => /^my-photos\/[^/]+\/.+\.jpg$/.test(p))); }
  catch (e) { say(e.message, true); }
}
function screen(setup) { $('setup').hidden = !setup; $('home').hidden = setup; say(''); }
$('gear').onclick = () => token() ? screen($('setup').hidden) : screen(true);
$('save').onclick = async () => {
  const t = $('tok').value.trim(); if (!t) return say('열쇠를 붙여넣어 주세요.', true);
  $('save').disabled = true; say('확인하고 있어요…');
  try {
    const r = await gh('', {}, t);
    if (!r.permissions?.push) throw Error('저장 권한이 없어요. 열쇠를 만들 때 blog-images를 골랐는지 확인해 주세요.');
    localStorage.setItem(KEY, t); $('tok').value = ''; screen(false); load();
  } catch (e) { say(e.message, true); }
  $('save').disabled = false;
};
$('forget').onclick = () => { localStorage.removeItem(KEY); screen(true); say('이 휴대폰에서 열쇠를 지웠어요.'); };
draw(); if (token()) { screen(false); load(); } else screen(true);
