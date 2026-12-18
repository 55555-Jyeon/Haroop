// Vercel Serverless Function — 구글 지도 짧은 주소(maps.app.goo.gl)가 가리키는 주소를 알려 준다
// 다음 주소만 읽고 Google 페이지 내용은 가져오지 않는다.

const SHORT = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w\-/?=&.%]+$/;
const GOOGLE_MAPS = /^https:\/\/((www|maps)\.)?google\.(com|co\.kr|co\.jp)\//;
const MAX_HOPS = 3;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });
  let url = typeof req.query?.url === 'string' ? req.query.url : '';
  if (url.length > 300 || !SHORT.test(url)) return res.status(400).json({ error: 'INVALID_LINK' });

  try {
    for (let hop = 0; hop < MAX_HOPS; hop += 1) {
      const found = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8_000) });
      const next = found.headers.get('location');
      if (!next) break;
      if (GOOGLE_MAPS.test(next)) return res.status(200).json({ url: next });
      // 다른 곳으로는 따라가지 않는다
      if (!SHORT.test(next)) break;
      url = next;
    }
    return res.status(404).json({ error: 'LINK_NOT_FOUND' });
  } catch {
    return res.status(502).json({ error: 'LINK_FAILED' });
  }
}
