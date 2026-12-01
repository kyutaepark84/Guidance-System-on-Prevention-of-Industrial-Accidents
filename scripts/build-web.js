'use strict';
// 웹페이지(브라우저 단독 실행) 빌드: node scripts/build-web.js → web/dist/tg-demo.html
// server/ 의 판정·업무흐름 코드를 그대로 묶고, 저장소·PDF·API 처리부만 web/ 의 브라우저 구현으로 바꾼다.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const MODULES = {
  dates: 'server/dates.js',
  rules: 'server/rules.js',
  notify: 'server/notify.js',
  workflow: 'server/workflow.js',
  extract: 'server/extract.js',
  settlement: 'server/settlement.js',
  seed: 'server/seed.js',
  views: 'server/views.js',
  userimport: 'server/userimport.js',
  ocrprep: 'server/ocrprep.js',
  db: 'web/db.js',
  pdftext: 'web/pdftext.js',
  ocr: 'web/ocr.js',
  docmap: 'web/docmap.js',
  router: 'web/router.js',
  platform: 'web/platform.js',
};

const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
];

const defs = Object.entries(MODULES).map(([name, file]) => {
  const src = read(file).replace(/<\/script/gi, '<\\/script');
  return `__def(${JSON.stringify(name)}, function (module, exports, require) {\n${src}\n});`;
}).join('\n');

const bundle = `(function () {
'use strict';
var __mods = {}, __cache = {};
function __def(n, f) { __mods[n] = f; }
function __lib(name, key) {
  // CDN 라이브러리는 사용할 때 확인한다(불러오지 못해도 나머지 기능은 동작)
  return new Proxy({}, { get: function (t, k) {
    var L = window[key];
    if (!L) throw new Error(name + ' 기능을 불러오지 못했습니다. 네트워크 상태를 확인하거나 정보를 직접 입력해 주세요.');
    return L[k];
  } });
}
var EXT = {
  path: { extname: function (n) { var m = /\\.[^./\\\\]*$/.exec(n || ''); return m ? m[0] : ''; } },
  jszip: __lib('압축(DOCX/HWPX) 분석', 'JSZip'),
  exceljs: __lib('엑셀', 'ExcelJS'),
};
function __req(n) {
  var name = n.replace(/^\\.\\//, '');
  if (EXT[name]) return EXT[name];
  if (__cache[name]) return __cache[name].exports;
  if (!__mods[name]) throw new Error('module not found: ' + n);
  var m = { exports: {} };
  __cache[name] = m;
  __mods[name](m, m.exports, __req);
  return m.exports;
}
var Buffer = { from: function (s) { return new TextEncoder().encode(String(s)); } };
${defs}
__req('platform');
})();`;

const css = read('public/style.css');
const app = read('public/app.js').replace(/<\/script/gi, '<\\/script');

const html = `<title>재해예방 기술지도 관리시스템</title>
<style>
${css}
</style>
<div id="app"><div class="login"><div class="alert info">불러오는 중…</div></div></div>
<div id="modal-root"></div>
<div id="toast-root"></div>
${LIBS.map((u) => `<script src="${u}"></script>`).join('\n')}
<script>window.__TG_LOCAL_BUILD = true; window.__TG_OCR = { base: new URL('ocr/', location.href).href };</script>
<script>
${bundle}
</script>
<script>
${app}
</script>
`;

// OCR 엔진·학습데이터(페이지 옆 ocr/ 폴더로 함께 배포 — 외부 CDN 없이 같은 출처에서 불러온다)
const OCR_FILES = {
  'tesseract.min.js': 'node_modules/tesseract.js/dist/tesseract.min.js',
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
};
// 학습데이터(.gz)는 웹페이지 배포에서 쓸 수 없는 형식이라 base64 텍스트(.txt)로 바꿔 둔다(web/ocr.js가 풀어서 씀)
const OCR_LANGS = {
  kor: 'node_modules/@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz',
  eng: 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
};
function copyOcr(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, src] of Object.entries(OCR_FILES)) fs.copyFileSync(path.join(ROOT, src), path.join(dir, name));
  for (const [code, src] of Object.entries(OCR_LANGS)) fs.writeFileSync(path.join(dir, `${code}.traineddata.gz.txt`), fs.readFileSync(path.join(ROOT, src)).toString('base64'));
  fs.copyFileSync(path.join(ROOT, 'web', 'ocr-worker-shim.js'), path.join(dir, 'worker-shim.js'));
}

// ① claude.ai 웹페이지(Artifact)용: 문서 골격 없이 본문만
const out = path.join(ROOT, 'web', 'dist', 'tg-demo.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
copyOcr(path.join(ROOT, 'web', 'dist', 'ocr'));
console.log(`웹페이지 빌드 완료: ${path.relative(ROOT, out)} (${(html.length / 1024).toFixed(0)} KB)`);

// ② GitHub Pages용: 완전한 HTML 문서 (docs/index.html). 데이터는 각 브라우저에 저장된다.
const icon = read('public/index.html').match(/<link rel="icon" href="[^"]*">/); // 속성값 안의 '>' 때문에 [^>]* 로 자르면 안 됨
const page = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${icon ? icon[0] : ''}
${html.split('\n')[0]}
</head>
<body>
${html.split('\n').slice(1).join('\n')}
</body>
</html>
`;
const pagesOut = path.join(ROOT, 'docs', 'index.html');
fs.writeFileSync(pagesOut, page);
fs.writeFileSync(path.join(ROOT, 'docs', '.nojekyll'), '');
copyOcr(path.join(ROOT, 'docs', 'ocr'));
console.log(`GitHub Pages 빌드 완료: ${path.relative(ROOT, pagesOut)}`);

// ③ 단일 HTML 파일(인터넷 없이 더블클릭으로 실행): 라이브러리·OCR 엔진·학습데이터를 모두 파일 안에 넣는다.
//    데이터는 이 브라우저(localStorage)에 저장된다.
const LOCAL_LIBS = [
  'node_modules/jszip/dist/jszip.min.js',
  'node_modules/exceljs/dist/exceljs.min.js',
  'node_modules/pdfjs-dist/build/pdf.min.js',
  'node_modules/pdfjs-dist/build/pdf.worker.min.js',
];
const inlineJs = (src) => src.replace(/<\/script/gi, '<\\/script');
const b64 = (p) => fs.readFileSync(path.join(ROOT, p)).toString('base64');
const ocrBlocks = [
  ['tg-ocr-tesseract', b64(OCR_FILES['tesseract.min.js'])],
  ['tg-ocr-worker', b64(OCR_FILES['worker.min.js'])],
  ['tg-ocr-core', b64(OCR_FILES['tesseract-core-simd-lstm.wasm.js'])],
  ['tg-ocr-kor', b64(OCR_LANGS.kor)],
  ['tg-ocr-eng', b64(OCR_LANGS.eng)],
].map(([id, data]) => `<script type="text/plain" id="${id}">${data}</script>`).join('\n');
const single = html
  .replace(LIBS.map((u) => `<script src="${u}"></script>`).join('\n'), () => LOCAL_LIBS.map((p) => `<script>\n${inlineJs(read(p))}\n</script>`).join('\n'))
  .replace("window.__TG_OCR = { base: new URL('ocr/', location.href).href };", 'window.__TG_OCR = { inline: true };');
if (single.includes('cdnjs.cloudflare.com') || !single.includes('__TG_OCR = { inline: true }')) throw new Error('단일 HTML 변환 실패');
const singlePage = page.replace(html.split('\n').slice(1).join('\n'), () => ocrBlocks + '\n' + single.split('\n').slice(1).join('\n'));
const singleOut = path.join(ROOT, 'materials', '재해예방_기술지도_관리시스템_DEMO.html');
fs.mkdirSync(path.dirname(singleOut), { recursive: true });
fs.writeFileSync(singleOut, singlePage);
console.log(`단일 HTML 빌드 완료: ${path.relative(ROOT, singleOut)} (${(singlePage.length / 1048576).toFixed(1)} MB)`);
