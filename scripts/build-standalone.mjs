// vite build 결과(dist/)의 JS·CSS를 index.html 안에 그대로 넣어,
// 더블클릭(file://)으로도 열리는 단일 HTML 파일을 만든다.
// 사용: npm run build:html  →  standalone/dollyeo-nemonemo.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const outDir = join(root, 'standalone');
const outFile = join(outDir, 'dollyeo-nemonemo.html');

let html = readFileSync(join(dist, 'index.html'), 'utf8');
const read = (href) => readFileSync(join(dist, href.replace(/^\.?\//, '')), 'utf8');

// <link rel="stylesheet" href="/assets/x.css"> → <style>…</style>
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => {
  return `<style>\n${read(href)}\n</style>`;
});

// <script type="module" src="/assets/x.js"></script> → 인라인 모듈 스크립트
// 문자열 안의 "</script"가 태그를 닫지 않도록 이스케이프한다
html = html.replace(/<script\b([^>]*)\bsrc="([^"]+)"([^>]*)><\/script>/g, (_, pre, src, post) => {
  const attrs = `${pre}${post}`.replace(/\s*crossorigin(="[^"]*")?/g, '');
  const code = read(src).replace(/<\/script/gi, '<\\/script');
  return `<script${attrs}>\n${code}\n</script>`;
});

// 다른 파일을 가리키는 modulepreload 링크는 단일 파일에서 필요 없다
html = html.replace(/<link\b[^>]*rel="modulepreload"[^>]*>\s*/g, '');

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, html);
console.log(`단일 HTML 생성: ${outFile} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
