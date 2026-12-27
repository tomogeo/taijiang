// 解開 tools/打包.py 壓好的模型：先解壓縮，再把「和前一個的差」加回來。形狀和原檔完全一樣
async function inflate(z) {
  if (typeof DecompressionStream === 'function') return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  return (await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js')).unzlibSync(z);   // 舊瀏覽器
}
export async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw Error(url);
  const {m, z} = await r.json(), raw = await inflate(Uint8Array.from(atob(z), c => c.charCodeAt(0))); let at = 0;
  // 一格一格讀回來；高位元組和低位元組分開放，壓得比較小
  const plane = (n, stride) => { const out = new Uint16Array(n * stride), low = at + n * stride; let k = 0; for (let c = 0; c < stride; c++) { let v = 0; for (let i = 0; i < n; i++, k++) { const d = raw[at + k] << 8 | raw[low + k]; v = v + (d >> 1 ^ -(d & 1)) & 65535; out[i * stride + c] = v; } } at += n * stride * 2; return out; };
  const mesh = d => {
    d.pos = plane(d.n, 3); if (d.uv) d.uv = plane(d.n, 2); if (d.part) { d.part = raw.slice(at, at + d.n); at += d.n; }
    const idx = new Uint16Array(d.t); let top = 0; for (let i = 0; i < d.t; i++) { const back = raw[at + i] << 8 | raw[at + d.t + i]; idx[i] = top - back; if (!back) top++; } at += d.t * 2; d.idx = idx;
  };
  for (const name in m) { const d = m[name]; if (name === 'height') d.z = plane(d.z, 1); else if (d.t) { mesh(d); if (d.shade) mesh(d.shade); } }
  return m;
}
