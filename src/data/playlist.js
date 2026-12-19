// What the site-wide music panel can play.
//
// Songs are self-hosted MP3s in /public/about/songs, so they play through the EQ. Their
// waveforms are measured ahead of time and stored in src/data/waveforms.json under `src`.
//
// To add a song: drop the MP3 and a square cover (240px WebP) in /public/about/songs, copy an
// entry, set `duration` to its length in seconds (shown before the file loads), and add its
// waveform to waveforms.json. Covers are the album art (Liszt: Nadar's 1886 portrait, public domain).

const song = (slug) => {
  const src = `/about/songs/${slug}.mp3`;
  return { id: src, kind: 'file', src, cover: `/about/songs/${slug}.webp` };
};

export const SONGS = [
  { ...song('in-christ-alone'), title: 'In Christ Alone', subtitle: 'Brian Littrell', duration: 216 },
  // A live set by Ordinary Worship.
  { ...song('grace-and-mercy'), title: 'Grace and Mercy', subtitle: 'Kindred Worship', duration: 781 },
  { ...song('liebestraum'), title: 'Liebestraum No. 3', subtitle: 'Franz Liszt (Viktor Chuchkov, piano)', duration: 360 },
  { ...song('iris'), title: 'Iris', subtitle: 'Goo Goo Dolls (live in Buffalo)', duration: 343 },
].map((s) => ({ ...s, list: 'songs' }));

// Self-hosted recordings in /public/about/gospel. Newest first, so they read on from the
// Spotify episode on the Gospel Sharing card (Fall 2026).
export const GOSPEL = [
  { n: 5, term: 'Fall 2025', duration: 1103 },
  { n: 4, term: 'Winter 2025', duration: 934 },
  { n: 3, term: 'Spring 2024', duration: 3161 },
  { n: 2, term: 'Fall 2023', duration: 984 },
  { n: 1, term: 'Spring 2023', duration: 902 },
].map(({ n, term, duration }) => {
  const src = `/about/gospel/gospel-sharing-${n}.m4a`;
  return {
    id: src,
    kind: 'file',
    list: 'gospel',
    n,
    title: `Gospel Sharing #${n}`,
    subtitle: `${term} · UWCCF`,
    duration,
    cover: '/about/gospel/cover.jpg',
    src,
  };
});
