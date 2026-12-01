'use strict';
// 브라우저용 OCR: 스캔 PDF·이미지를 이 브라우저 안에서 읽는다(문서를 외부 서비스로 보내지 않음).
//  - OCR 모델: Tesseract(LSTM) 한국어+영어 — 엔진·학습데이터는 페이지와 함께 배포된 ocr/ 폴더에서 불러온다
//  - PDF 페이지 → 캔버스: pdf.js / 전처리: server/ocrprep.js (서버와 같은 코드)
const { preprocess } = require('./ocrprep');

const MAX_PAGES = 5;
const SCALE = 3;
let workerP = null;

function cfg() { return (typeof window !== 'undefined' && window.__TG_OCR) || null; }
function enabled() { return !!cfg(); }
const abs = (rel) => new URL(rel, cfg().base || location.href).href;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('OCR 엔진을 불러오지 못했습니다.'));
    document.head.appendChild(s);
  });
}

// 단일 HTML 파일 배포(scripts/build-web.js ③): 엔진·학습데이터가 페이지 안에 base64로 들어 있다.
// 로컬 파일(file://)로 열면 옆 파일을 불러올 수 없으므로, 작업자 스크립트 하나(blob)에 학습데이터·OCR 엔진·작업자 코드를 모두 담는다.
const inlineText = (id) => document.getElementById(id).textContent.trim();
const fromB64 = (id) => new TextDecoder().decode(Uint8Array.from(atob(inlineText(id)), (ch) => ch.charCodeAt(0)));
const blobUrl = (parts) => URL.createObjectURL(new Blob(parts, { type: 'text/javascript' }));

async function inlineWorker() {
  if (!window.Tesseract) {
    const u = blobUrl([fromB64('tg-ocr-tesseract')]);
    await loadScript(u);
  }
  const shim = 'self.__TG_LANG={kor:' + JSON.stringify(inlineText('tg-ocr-kor')) + ',eng:' + JSON.stringify(inlineText('tg-ocr-eng')) + '};\n'
    + 'var __of=self.fetch.bind(self);self.fetch=function(i,o){var u=String(i&&i.url?i.url:i);var m=/(\\w+)\\.traineddata\\.gz$/.exec(u);'
    + 'if(!m||!self.__TG_LANG[m[1]])return __of(i,o);var b=atob(self.__TG_LANG[m[1]]),a=new Uint8Array(b.length);'
    + 'for(var k=0;k<b.length;k++)a[k]=b.charCodeAt(k);return Promise.resolve(new Response(a,{status:200}));};\n';
  // OCR 엔진(TesseractCore)을 먼저 정의해 두면 작업자가 따로 불러오지 않는다
  const workerUrl = blobUrl([shim, fromB64('tg-ocr-core'), '\n', fromB64('tg-ocr-worker')]);
  return window.Tesseract.createWorker(['kor', 'eng'], 1, {
    workerPath: workerUrl,
    workerBlobURL: false,
    corePath: 'inline/tesseract-core-simd-lstm.wasm.js',
    langPath: 'https://inline.invalid',
    cacheMethod: 'none',
    gzip: true,
  });
}

async function worker() {
  if (!workerP) {
    workerP = (async () => {
      if (cfg().inline) {
        const w = await inlineWorker();
        await w.setParameters({ preserve_interword_spaces: '1' });
        return w;
      }
      if (!window.Tesseract) await loadScript(abs('tesseract.min.js'));
      // worker-shim.js: 학습데이터(.gz) 요청을 base64 텍스트(.gz.txt)로 받아 푼 뒤 원래 OCR 작업자를 실행
      // (웹페이지 배포에서 .gz 파일을 쓸 수 없어서 텍스트로 바꿔 둠 — scripts/build-web.js)
      const w = await window.Tesseract.createWorker(['kor', 'eng'], 1, {
        workerPath: abs('worker-shim.js'),
        workerBlobURL: false,
        corePath: abs('tesseract-core-simd-lstm.wasm.js'),
        langPath: abs('.').replace(/\/$/, ''),
        cacheMethod: 'none',
        gzip: true,
      });
      await w.setParameters({ preserve_interword_spaces: '1' });
      return w;
    })().catch((e) => { workerP = null; throw new Error(`OCR 엔진을 시작하지 못했습니다: ${e && e.message ? e.message : e}`); });
  }
  return workerP;
}

async function recognizeCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const out = preprocess(ctx.getImageData(0, 0, canvas.width, canvas.height));
  ctx.putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
  const w = await worker();
  const { data } = await w.recognize(canvas);
  return { text: data.text || '', confidence: data.confidence };
}

function whiteCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

async function ocrPdf(buf) {
  if (!enabled()) throw new Error('이 화면에서는 OCR을 사용할 수 없습니다.');
  const L = window.pdfjsLib;
  if (!L) throw new Error('PDF 분석 기능을 불러오지 못했습니다.');
  const t0 = Date.now();
  const doc = await L.getDocument({ data: new Uint8Array(buf).slice(0), isEvalSupported: false }).promise;
  const n = Math.min(doc.numPages, MAX_PAGES);
  const texts = [];
  const confs = [];
  for (let i = 1; i <= n; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: SCALE });
    const c = whiteCanvas(vp.width, vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const r = await recognizeCanvas(c);
    texts.push(r.text);
    confs.push(r.confidence);
  }
  const total = doc.numPages;
  await doc.destroy();
  return { text: texts.join('\n'), pages: n, totalPages: total, confidence: avg(confs), ms: Date.now() - t0 };
}

async function ocrImage(buf) {
  if (!enabled()) throw new Error('이 화면에서는 OCR을 사용할 수 없습니다.');
  const t0 = Date.now();
  const bmp = await createImageBitmap(new Blob([buf]));
  const k = Math.min(3, Math.max(1, 2400 / Math.max(bmp.width, bmp.height)));
  const c = whiteCanvas(bmp.width * k, bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const r = await recognizeCanvas(c);
  return { text: r.text, pages: 1, totalPages: 1, confidence: r.confidence, ms: Date.now() - t0 };
}

const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);

module.exports = { ocrPdf, ocrImage, enabled };
