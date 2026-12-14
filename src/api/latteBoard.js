// Client for the latte board (api/lattes.js). Both calls throw an Error whose message is
// safe to show. err.unavailable is true when the board is not set up, or when the site
// runs under `vite` alone, which has no /api.

async function call(url, init) {
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error("Couldn't reach the board. Check your connection.");
  }
  let data = null;
  if ((res.headers.get('content-type') || '').includes('application/json')) data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error || 'The board is closed right now.');
    err.unavailable = !data || res.status === 503 || res.status === 404;
    throw err;
  }
  return data;
}

export const fetchLattes = (view) => call(`/api/lattes?view=${view === 'recent' ? 'recent' : 'top'}`).then((d) => d.entries);

export const saveLatte = (entry) =>
  call('/api/lattes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });

// Shrinks the 320 px snapshot so each saved latte stays small. WebP keeps the clear
// corners; browsers that can't encode WebP give PNG, which is also fine at this size.
export function shrinkImage(dataUrl, size = 160) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d').drawImage(img, 0, 0, size, size);
      const webp = c.toDataURL('image/webp', 0.85);
      resolve(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
