'use strict';
// 발표 시연용 TEST 문서 생성: node scripts/make-demo-docs.js → test-docs/12_시연자료_보온공사/
// 시나리오: 울산공장 보온공사 1건을 신규 등록 → 서류 → 기술지도 → 공기 연장 → 종결까지 시연한다.
// 모든 문서에는 'TEST용 가상 문서' 표시가 들어가며 실제 계약서·증명서가 아니다.
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'test-docs', '12_시연자료_보온공사');
const won = (n) => n.toLocaleString('ko-KR');
const dot = (d) => { const [y, m, dd] = d.split('-'); return `${y}. ${+m}. ${+dd}.`; };
const kor = (d) => { const [y, m, dd] = d.split('-'); return `${y}년 ${+m}월 ${+dd}일`; };
const KNUM = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
function korAmount(n) { // 200000000 → 이억
  const unit = (x) => { let s = ''; const d = String(x).padStart(4, '0'); ['천', '백', '십', ''].forEach((u, i) => { const v = +d[i]; if (v) s += (v === 1 && u ? '' : KNUM[v]) + u; }); return s; };
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
  return (eok ? unit(eok) + '억' : '') + (man ? unit(man) + '만' : '') + (rest ? unit(rest) : '');
}

// ── 시연 시나리오 ──
const S = {
  no: 'C-2026-1209',
  name: '한화솔루션 울산공장 보온공사',
  owner: '한화솔루션(주) 울산공장',
  co: '대한플랜트(주)', ceo: '김대한', site: '한소장', bizNo: '000-00-00001',
  start: '2026-12-09', end: '2027-02-05', amt: 200000000, contractDate: '2026-12-02',
  agency: '동남건설안전기술지도원', agPerson: '윤지도',
  tgDate: '2026-12-04', tgCount: 4, tgFee: 1080000,
  insNo: 'DEMO-2026-1209-0001', insDate: '2026-12-07',
  // 공기 연장(설계변경)
  newEnd: '2027-03-31', newAmt: 240000000, changeDate: '2027-01-20',
  insDate2: '2027-01-22', addDate: '2027-01-25', addCount: 4,
  reason: '보온 대상 배관 범위 추가(설계변경)에 따른 공사기간 연장',
};

const NOTICE = '※ 시스템 시연(TEST)용 가상 문서입니다. 실제 계약서·증명서가 아니며 법적 효력이 없습니다.';
const amtText = (n, vat = '부가가치세 포함') => `일금 ${korAmount(n)}원정 (₩${won(n)}, ${vat})`;

// 문서: [파일명, 제목, 표(라벨·값), 본문 문단, 서명란]
const DOCS = [
  ['01_신규계약서_공사도급계약서', '공 사 도 급 계 약 서', [
    ['계약번호', S.no], ['공사명', S.name], ['공사장소', '울산광역시 남구 (울산공장 내)'],
    ['계약기간', `${dot(S.start)} ~ ${dot(S.end)}`], ['계약금액', amtText(S.amt)], ['계약일자', kor(S.contractDate)], ['지체상금률', '0.1%'],
  ], ['발주자와 수급인은 상호 대등한 입장에서 위 공사에 대한 도급계약을 체결하고, 신의에 따라 성실히 계약상의 의무를 이행한다.'],
  [`발 주 자 (갑) : ${S.owner}`, `수 급 인 (을) : ${S.co}   대표이사 : ${S.ceo} (인)`, `사업자등록번호 : ${S.bizNo}`]],

  ['02_산재보험가입증명서', '산재보험 가입증명원', [
    ['관리번호', S.insNo], ['사업장명', S.co], ['대표자', S.ceo], ['사업자등록번호', S.bizNo],
    ['공사명', S.name], ['공사기간', `${dot(S.start)} ~ ${dot(S.end)}`], ['보험관계 성립일', dot(S.start)], ['증명 용도', '재해예방 기술지도 제출용'],
  ], ['위 사업장이 산업재해보상보험에 가입되어 있음을 증명합니다.'],
  [`발급일 : ${dot(S.insDate)}`, '발급기관 : (시연용 가상 발급기관)']],

  ['03_재해예방기술지도계약서', '재해예방 기술지도 계약서', [
    ['공사명', S.name], ['계약번호(공사)', S.no], ['건설공사 발주자', S.owner], ['건설공사 시공자', S.co], ['기술지도기관', S.agency],
    ['계약일자', kor(S.tgDate)], ['기술지도 기간', `${dot(S.start)} ~ ${dot(S.end)}`], ['기술지도 횟수', `총 ${S.tgCount}회 (15일에 1회 이상)`],
    ['기술지도 대가', `금 ${won(S.tgFee)}원 (부가세 별도)`],
  ], ['위 건설공사에 대하여 산업안전보건법 제73조에 따른 재해예방 기술지도 계약을 체결한다.'],
  [`기술지도기관 : ${S.agency}   지도요원 ${S.agPerson} (인)`, `시공자 : ${S.co}   대표 ${S.ceo} (인)`]],

  ['04_갱신변경계약서_공기연장', '변 경 계 약 서', [
    ['계약번호', `${S.no}-C1`], ['원 계약명', S.name], ['계약상대자', S.co],
    ['변경 전 계약기간', `${dot(S.start)} ~ ${dot(S.end)}`], ['변경 후 계약기간', `${dot(S.start)} ~ ${dot(S.newEnd)}`],
    ['변경 전 계약금액', `${won(S.amt)}원`], ['변경 후 계약금액', `${won(S.newAmt)}원`], ['변경 사유', S.reason], ['변경계약일', dot(S.changeDate)],
  ], ['위와 같이 원 계약의 계약기간 및 계약금액을 변경하며, 그 밖의 사항은 원 계약에 따른다.'],
  [`발주자(갑) : ${S.owner}`, `수급인(을) : ${S.co}   대표 ${S.ceo} (인)`]],

  ['05_산재보험가입증명서_갱신', '산재보험 가입증명원 (갱신)', [
    ['관리번호', S.insNo], ['사업장명', S.co], ['대표자', S.ceo], ['사업자등록번호', S.bizNo],
    ['공사명', S.name], ['공사기간', `${dot(S.start)} ~ ${dot(S.newEnd)}`], ['보험관계 성립일', dot(S.start)], ['증명 용도', '재해예방 기술지도 제출용 (공사기간 연장)'],
  ], ['위 사업장이 변경된 공사기간에 대하여 산업재해보상보험에 가입되어 있음을 증명합니다.'],
  [`발급일 : ${dot(S.insDate2)}`, '발급기관 : (시연용 가상 발급기관)']],

  ['06_기술지도추가계약서', '재해예방 기술지도 추가(변경) 계약서', [
    ['공사명', S.name], ['원 기술지도 계약일자', kor(S.tgDate)], ['계약일자', kor(S.addDate)],
    ['변경 전 기술지도 기간', `${dot(S.start)} ~ ${dot(S.end)}`], ['기술지도 기간', `${dot(S.start)} ~ ${dot(S.newEnd)}`],
    ['추가 기술지도 횟수', `${S.addCount}회 (총 ${S.tgCount + S.addCount}회)`], ['추가 기술지도 대가', `금 ${won(S.addCount * 270000)}원 (부가세 별도)`],
  ], ['공사기간 연장에 따라 재해예방 기술지도 기간을 위와 같이 연장한다.'],
  [`기술지도기관 : ${S.agency} (인)`, `시공자 : ${S.co} (인)`]],

  ['참고_기술지도결과보고서_1회차', '재해예방 기술지도 결과보고서 (1회차)', [
    ['공사명', S.name], ['시공자', S.co], ['지도일자', '2026. 12. 15. 10:00 ~ 12:00'], ['지도기관 / 지도요원', `${S.agency} / ${S.agPerson}`],
    ['공정률', '약 10%'], ['주요 위험작업', '고소작업(비계·이동식 사다리), 보온재 절단(공구), 밀폐 배관 랙 작업'],
  ], ['[지적사항 및 개선요구]', '1. 비계 작업발판 안전난간(중간난간) 일부 미설치 → 즉시 설치', '2. 보온재(유리섬유) 취급 시 방진마스크·보안경 착용 철저',
    '3. 배관 랙 상부 작업 시 안전대 부착설비 설치 및 사용 확인', '[종합 의견] 위 지적사항 보완 후 작업할 것을 권고함.'],
  ['작성일 : 2026. 12. 15.', `작성자 : ${S.agPerson}`]],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function html(title, rows, paras, sign, id) {
  return `<!doctype html><meta charset="utf-8"><style>
  @page { size: A4; margin: 18mm; }
  body { font-family: 'Malgun Gothic','Noto Sans CJK KR','Noto Sans KR','WenQuanYi Zen Hei',sans-serif; font-size: 13px; color: #222; }
  .notice { border: 1px solid #c33; color: #c33; padding: 6px 10px; font-size: 11px; margin-bottom: 18px; }
  h1 { text-align: center; font-size: 22px; letter-spacing: 2px; margin: 10px 0 24px; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0 20px; }
  th, td { border: 1px solid #888; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { width: 26%; background: #f2f2f2; font-weight: 600; }
  p { margin: 6px 0; line-height: 1.7; }
  .sign { margin-top: 28px; } .sign p { margin: 8px 0; }
  .wm { position: fixed; top: 40%; left: 10%; font-size: 96px; color: rgba(200,0,0,.07); transform: rotate(-28deg); font-weight: 700; }
  .foot { margin-top: 36px; font-size: 11px; color: #888; border-top: 1px solid #ddd; padding-top: 6px; }
  </style><div class="wm">TEST</div><div class="notice">${esc(NOTICE)}</div><h1>${esc(title)}</h1>
  <table>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
  ${paras.map((p) => `<p>${esc(p)}</p>`).join('')}
  <div class="sign">${sign.map((s) => `<p>${esc(s)}</p>`).join('')}</div>
  <div class="foot">${esc(id)} · 재해예방 기술지도 관리시스템 시연용 TEST 문서</div>`;
}

function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const base = '/opt/pw-browsers';
  const dir = fs.existsSync(base) ? fs.readdirSync(base).find((d) => /^chromium-\d+$/.test(d)) : null;
  if (!dir) return undefined;
  for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
    const p = path.join(base, dir, sub);
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function readme() {
  return `# 발표 시연용 TEST 자료 — ${S.name}

> ${NOTICE}

## 시연 공사 정보
| 항목 | 내용 |
|---|---|
| 공사명 | ${S.name} |
| 계약번호 | ${S.no} |
| 공사기간 | ${dot(S.start)} ~ ${dot(S.end)} |
| 공사금액 | ${won(S.amt)}원 |
| 협력업체 | ${S.co} (현장 담당: ${S.site}) |
| 기술지도기관 | ${S.agency} (지도요원: ${S.agPerson}) |
| 협력업체 관리부서 | 정비팀 공사담당 박정비 |
| 안전보건환경부서 | 안전보건환경팀 담당 최안전 |
| 구매부서 | 구매팀 계약담당 김구매 |

판정 예상: **기술지도 대상** (일반공사, 공사기간 1개월 이상 · 금액 1억 이상)

## 파일과 시연 순서
| 순서 | 로그인(역할) | 화면에서 할 일 | 올릴 파일 |
|---|---|---|---|
| ① | 김구매 (구매부서) | 공사 관리 → 신규 공사 등록 → 계약서 끌어다 놓기 → 관리부서 정비팀/박정비, 안전 최안전, 기관 동남건설안전기술지도원/윤지도, 협력업체 담당 한소장 지정 → 등록 | 01_신규계약서_공사도급계약서.pdf |
| ② | 한소장 (협력업체) | 알림함에서 안내 확인 → 산재보험 가입증명서 제출 | 02_산재보험가입증명서.pdf |
| ③ | 윤지도 (기술지도기관) | 기술지도 계약서 올리기 → 자동 추출값 확인(계약일 ${dot(S.tgDate)}, 기간, ${S.tgCount}회) → 노동부 제출 체크 → 제출 | 03_재해예방기술지도계약서.pdf |
| ④ | 한소장 (협력업체) | 월별 작업일 지정(‘월별 주중 모두 선택’) → 저장 | — |
| ⑤ | 윤지도 (기술지도기관) | 작업일 중 지도일 선택 → 지정 / 지도일이 지나면 결과보고서 제출 | 참고_기술지도결과보고서_1회차.pdf |
| ⑥ | 박정비 (협력업체 관리부서) | 기간 연장 요청 — 사유: ${S.reason} | — |
| ⑦ | 김구매 (구매부서) | 연장 ① 계약서 갱신 — 올리면 변경 종료일 ${S.newEnd}, 변경 금액 ${won(S.newAmt)}원이 자동 입력됨(확인 후 제출) | 04_갱신변경계약서_공기연장.pdf |
| ⑧ | 한소장 (협력업체) | 연장 ② 산재가입증명서 갱신 제출 — 공사기간을 읽어 구매부서 종료일(${S.newEnd})과 일치 여부 표시 | 05_산재보험가입증명서_갱신.pdf |
| ⑨ | 윤지도 (기술지도기관) | 연장 ③ 기술지도 추가계약서 제출 — 기간·추가 횟수(${S.addCount}회) 자동 확인 → 연장 완료 | 06_기술지도추가계약서.pdf |
| ⑩ | 박정비 (협력업체 관리부서) | 현장공사 완료일 입력 → 종결 | — |

## 시연 팁
- 시스템 화면 위쪽의 **사용자 선택**으로 역할을 바꿔 가며 진행합니다.
- 관리자 메뉴의 **데모 기준일**을 바꾸면 지도일 경과·종료 D-10 안내를 바로 보여줄 수 있습니다.
  예) 지도일 지정 후 기준일을 지도일 다음 날로 → 결과보고서 제출, 기준일 ${dot('2027-01-26')} → 종료 D-10 안내 확인.
- 계약서의 발주자(갑) 이름은 업체명에서 자동으로 제외됩니다(관리자 설정의 ‘발주사(당사) 명칭’에 ‘한화솔루션’이 들어 있어야 함).
- 시연 전 관리자 메뉴의 **시연 데이터로 초기화**로 깨끗한 상태에서 시작하세요.
`;
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const pw = require(process.env.TG_PLAYWRIGHT || 'playwright-core');
  const b = await pw.chromium.launch({ executablePath: chromiumPath() });
  const pg = await b.newPage();
  for (const [file, title, rows, paras, sign] of DOCS) {
    await pg.setContent(html(title, rows, paras, sign, `${S.no} · ${file}`), { waitUntil: 'load' });
    await pg.pdf({ path: path.join(OUT, `${file}.pdf`), format: 'A4', printBackground: true });
    console.log('생성', `${file}.pdf`);
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'README.md'), readme());
})().catch((e) => { console.error(e); process.exit(1); });
