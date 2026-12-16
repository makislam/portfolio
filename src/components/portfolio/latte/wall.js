// Client side of the public latte wall (server: api/lattes.js).

const MINE_KEY = 'latteWallMine';

export async function fetchWall(sort = 'best') {
  const r = await fetch(`/api/lattes?sort=${sort}`);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Couldn’t load the latte wall.');
  return data.lattes ?? [];
}

export async function saveLatte({ name, image, parts }) {
  const r = await fetch('/api/lattes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, image, parts }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Couldn’t save your latte. Try again.');
  rememberMine(data.latte.id);
  localStorage.setItem('latteWallName', data.latte.name);
  return data;
}

// Ids of lattes saved from this browser, so the wall can mark them.
export function mine() {
  try {
    return new Set(JSON.parse(localStorage.getItem(MINE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}
function rememberMine(id) {
  const ids = [...mine(), id].slice(-50);
  localStorage.setItem(MINE_KEY, JSON.stringify(ids));
}
export const lastName = () => localStorage.getItem('latteWallName') || '';

// A portrait picture card of the latte, name and score, for sharing.
export async function makeCard({ image, name, score, verdict }) {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#F7F3EA';
  g.fillRect(0, 0, W, H);

  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = image;
  });
  const size = 760;
  g.save();
  g.shadowColor = 'rgba(60, 35, 20, 0.25)';
  g.shadowBlur = 60;
  g.shadowOffsetY = 24;
  g.drawImage(img, (W - size) / 2, 150, size, size);
  g.restore();

  g.textAlign = 'center';
  g.fillStyle = '#CC785C';
  g.font = '500 30px system-ui, sans-serif';
  g.fillText('LATTE SIMULATOR', W / 2, 96);

  g.fillStyle = '#1E1B18';
  g.font = '300 150px system-ui, sans-serif';
  const scoreText = String(score);
  const sw = g.measureText(scoreText).width;
  g.font = '300 52px system-ui, sans-serif';
  const ow = g.measureText(' / 100').width;
  g.textAlign = 'left';
  g.font = '300 150px system-ui, sans-serif';
  g.fillText(scoreText, (W - sw - ow) / 2, 1080);
  g.fillStyle = '#7A7268';
  g.font = '300 52px system-ui, sans-serif';
  g.fillText(' / 100', (W - sw - ow) / 2 + sw, 1080);

  g.textAlign = 'center';
  g.fillStyle = '#1E1B18';
  g.font = '500 46px system-ui, sans-serif';
  g.fillText(`${name}${verdict ? ` · ${verdict.replace(/\.$/, '')}` : ''}`, W / 2, 1160);
  g.fillStyle = '#7A7268';
  g.font = '400 30px system-ui, sans-serif';
  g.fillText(`${window.location.host}/about`, W / 2, 1270);

  return new Promise((res) => c.toBlob(res, 'image/png'));
}

// Shares the card through the device's share sheet where it can take files,
// otherwise downloads it. Returns 'shared', 'downloaded' or 'cancelled'.
export async function shareCard(card, { name, score }) {
  const file = new File([await makeCard(card)], `latte-${score}.png`, { type: 'image/png' });
  const text = `I scored ${score}/100 on the latte simulator. Think you can pour a better one?`;
  const url = `${window.location.origin}/about`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${name}'s latte`, text: `${text} ${url}` });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'downloaded';
}
