// 누리전자 AX 정착 대시보드: 화면 동작

// 그룹(부서) 목록
var GROUPS = ['영업본부', '생산관리팀', '구매팀', '재무팀', '인사팀'];
var PLAN_GROUPS = ['전사'].concat(GROUPS);
var STATUSES = ['예정', '진행', '완료'];
var STORAGE_KEY = 'ax-dashboard:v1';

// 화면의 모든 데이터는 state 하나에 모은다
var state = {
  project: { name: '', owner: '', start: '', seats: '' },
  answers: {},
  plan: [],
  usage: []
};

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

// 화면에 글자를 넣을 때 특수문자를 안전하게 바꾼다
function esc(text) {
  return String(text).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}

// ---- 탭 ----
function showTab(name) {
  $$('.tab-panel').forEach(function (p) { p.classList.toggle('active', p.id === 'tab-' + name); });
  $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === name); });
}

// ---- 요약 탭 입력 칸 ----
var FIELDS = { name: '#f-name', owner: '#f-owner', start: '#f-start', seats: '#f-seats' };

function setFields() {
  Object.keys(FIELDS).forEach(function (key) { $(FIELDS[key]).value = state.project[key]; });
}

function bindFields() {
  Object.keys(FIELDS).forEach(function (key) {
    $(FIELDS[key]).addEventListener('input', function (e) {
      state.project[key] = e.target.value;
      onChange();
    });
  });
}

// 내용이 바뀔 때마다 부르는 함수
function onChange() {
  saveLocal();
}

// ---- 준비도 진단 ----
var Q = window.AX_QUESTIONS;

// 영역별 평균 (답한 문항만 계산, 없으면 null)
function areaAverage(areaId) {
  var vals = Q.questions
    .filter(function (q) { return q.area === areaId; })
    .map(function (q) { return state.answers[q.id]; })
    .filter(function (v) { return v; });
  if (!vals.length) return null;
  return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
}

// 평균으로 판정 찾기
function verdictOf(avg) {
  if (avg === null) return { label: '미응답', tone: 'none' };
  return Q.bands.find(function (b) { return avg >= b.min; });
}

function renderDiagnosis() {
  var html = '';
  Q.areas.forEach(function (area) {
    var avg = areaAverage(area.id), v = verdictOf(avg);
    html += '<section class="area"><h3>' + esc(area.label) + ' <span class="badge tone-' + v.tone + '">' +
      v.label + (avg === null ? '' : ' ' + avg.toFixed(1)) + '</span></h3>';
    Q.questions.filter(function (q) { return q.area === area.id; }).forEach(function (q) {
      html += '<div class="q"><p>' + q.id + '. ' + esc(q.text) + '</p><div class="scale">';
      for (var n = 1; n <= q.scale; n++) {
        html += '<label><input type="radio" name="' + q.id + '" value="' + n + '"' +
          (state.answers[q.id] === n ? ' checked' : '') + '> ' + n + '</label>';
      }
      html += '</div></div>';
    });
    html += '</section>';
  });
  $('#diag-body').innerHTML = html;
}

// 요약 탭의 영역별 판정 카드
function renderSummary() {
  $('#summary-verdicts').innerHTML = Q.areas.map(function (area) {
    var avg = areaAverage(area.id), v = verdictOf(avg);
    return '<div class="card tone-' + v.tone + '"><strong>' + esc(area.label) + '</strong>' +
      v.label + (avg === null ? '' : ' (평균 ' + avg.toFixed(1) + ')') + '</div>';
  }).join('');
  renderUsageSummary();
}

function bindDiagnosis() {
  $('#diag-body').addEventListener('change', function (e) {
    if (e.target.type !== 'radio') return;
    state.answers[e.target.name] = Number(e.target.value);
    renderDiagnosis();
    renderSummary();
    onChange();
  });
}

// ---- 실행 계획 ----
function renderPlan() {
  var rows = state.plan.map(function (p, i) {
    var options = STATUSES.map(function (s) {
      return '<option' + (s === p.status ? ' selected' : '') + '>' + s + '</option>';
    }).join('');
    return '<tr><td>' + esc(p.group) + '</td><td>' + esc(p.action) + '</td><td>' + esc(p.owner) +
      '</td><td>' + esc(p.due) + '</td><td><select data-status="' + i + '">' + options +
      '</select></td><td><button type="button" data-del="' + i + '">삭제</button></td></tr>';
  }).join('');
  $('#plan-body').innerHTML = rows || '<tr><td colspan="6" class="muted">아직 계획이 없습니다.</td></tr>';
}

function bindPlan() {
  $('#p-group').innerHTML = PLAN_GROUPS.map(function (g) { return '<option>' + g + '</option>'; }).join('');
  $('#plan-form').addEventListener('submit', function (e) {
    e.preventDefault();
    state.plan.push({ group: $('#p-group').value, action: $('#p-action').value.trim(),
      owner: $('#p-owner').value.trim(), due: $('#p-due').value, status: '예정' });
    e.target.reset();
    renderPlan();
    onChange();
  });
  $('#plan-body').addEventListener('change', function (e) {
    if (e.target.dataset.status === undefined) return;
    state.plan[Number(e.target.dataset.status)].status = e.target.value;
    onChange();
  });
  $('#plan-body').addEventListener('click', function (e) {
    if (e.target.dataset.del === undefined) return;
    state.plan.splice(Number(e.target.dataset.del), 1);
    renderPlan();
    onChange();
  });
}

// ---- 성과 측정 표 ----
function percent(n, total) { return total ? Math.round(n / total * 100) + '%' : '-'; }

// 표 오른쪽 메모: 활성률을 보고 간단히 안내한다
function memoOf(u) {
  var rate = u.seats ? u.active / u.seats : 0;
  return rate >= 0.6 ? '정착 양호' : rate >= 0.4 ? '확산 중' : '활용 촉진 필요';
}

function renderUsage() {
  var rows = state.usage.map(function (u) {
    return '<tr><td>' + esc(u.month) + '</td><td>' + esc(u.group) + '</td><td class="num">' + u.seats +
      '</td><td class="num">' + u.active + '</td><td class="num">' + percent(u.active, u.seats) +
      '</td><td class="num">' + u.repeat + '</td><td class="num">' + percent(u.repeat, u.seats) +
      '</td><td>' + memoOf(u) + '</td></tr>';
  }).join('');
  $('#usage-body').innerHTML = rows || '<tr><td colspan="8" class="muted">아직 사용량이 없습니다.</td></tr>';
}

// ---- 저장과 불러오기 ----
// 저장하는 내용의 모양 (파일과 브라우저 저장이 같다)
function snapshot() {
  return { format: 'ax-dashboard', version: 1, savedAt: new Date().toISOString(),
    project: state.project, answers: state.answers, plan: state.plan, usage: state.usage };
}

function isValidFile(data) {
  return !!data && data.format === 'ax-dashboard' && data.version === 1;
}

// 읽은 내용을 화면 데이터에 넣는다
function applyData(data) {
  state.project = Object.assign({ name: '', owner: '', start: '', seats: '' }, data.project);
  state.answers = data.answers || {};
  state.plan = data.plan || [];
  state.usage = data.usage || [];
}

function saveLocal() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot())); } catch (err) { /* 저장이 막힌 브라우저는 건너뛴다 */ }
}

function loadLocal() {
  try {
    var data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (isValidFile(data)) applyData(data);
  } catch (err) { /* 저장된 내용이 없거나 깨졌으면 빈 상태로 시작 */ }
}

function saveFile() {
  var blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'ax-dashboard-' + new Date().toISOString().slice(0, 10) + '.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

function loadFile(file) {
  var reader = new FileReader();
  reader.onload = function () {
    var data = null;
    try { data = JSON.parse(reader.result); } catch (err) { /* 아래에서 안내 */ }
    if (!isValidFile(data)) {
      alert('이 대시보드에서 저장한 파일이 아닙니다. 불러오지 않았습니다.');
      return;
    }
    applyData(data);
    renderAll();
    saveLocal();
  };
  reader.readAsText(file);
}

function bindFiles() {
  $('#btn-save').addEventListener('click', saveFile);
  $('#btn-load').addEventListener('click', function () { $('#file-load').click(); });
  $('#file-load').addEventListener('change', function (e) {
    if (e.target.files[0]) loadFile(e.target.files[0]);
    e.target.value = '';
  });
}

// ---- 사용량 CSV ----
var pending = null; // 아직 반영하지 않은 부서별 집계 (사용자 이름은 들어 있지 않다)

// 따옴표 안의 쉼표와 줄바꿈을 처리하는 CSV 읽기 (BOM 제거 포함)
function parseCsv(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  var rows = [], row = [], cell = '', quoted = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.length > 1 || r[0] !== ''; });
}

// 부서별 배포 석, 활성, 반복 사용을 센다
function analyzeCsv(text) {
  var rows = parseCsv(text), head = rows.shift() || [];
  var col = { date: head.indexOf('Report Refresh Date'), dept: head.indexOf('Department'),
    last: head.indexOf('Last Activity Date'), days: head.indexOf('Active Days (28 days)') };
  if (Object.keys(col).some(function (k) { return col[k] < 0; }) || !rows.length) {
    throw new Error('사용량 보고서 CSV 형식이 아닙니다. 열 이름을 확인하세요.');
  }
  var refDate = new Date(rows[0][col.date]), byGroup = {};
  rows.forEach(function (r) {
    var g = r[col.dept] || '(부서 없음)';
    var b = byGroup[g] = byGroup[g] || { group: g, seats: 0, active: 0, repeat: 0 };
    b.seats++;
    if (!r[col.last]) return; // 한 번도 안 쓴 사용자
    var gap = (refDate - new Date(r[col.last])) / 86400000;
    if (gap >= 0 && gap <= 27) { // 기준일 포함 28일 안
      b.active++;
      if (Number(r[col.days]) >= 4) b.repeat++;
    }
  });
  // 부서는 정해진 순서로 보여 주고, 모르는 부서는 맨 뒤에 둔다
  function rank(g) { var i = GROUPS.indexOf(g); return i < 0 ? 99 : i; }
  var groups = Object.keys(byGroup).map(function (g) { return byGroup[g]; });
  groups.sort(function (a, b) { return rank(a.group) - rank(b.group); });
  return { month: String(rows[0][col.date]).slice(0, 7), groups: groups };
}

function renderPreview() {
  var box = $('#csv-preview');
  if (!pending) { box.innerHTML = ''; return; }
  var rows = pending.groups.map(function (g) {
    return '<tr><td>' + esc(g.group) + '</td><td class="num">' + g.seats + '</td><td class="num">' +
      g.active + '</td><td class="num">' + g.repeat + '</td></tr>';
  }).join('');
  box.innerHTML = '<h3>' + pending.month + ' 집계 미리 보기</h3>' +
    '<table><thead><tr><th>부서</th><th>배포 석</th><th>활성</th><th>반복 사용</th></tr></thead><tbody>' +
    rows + '</tbody></table><p><button type="button" id="btn-apply">반영</button></p>';
  $('#btn-apply').addEventListener('click', applyPending);
}

// 기준일의 달로 저장한다 (같은 달이 있으면 바꾼다)
function applyPending() {
  var month = pending.month;
  state.usage = state.usage.filter(function (u) { return u.month !== month; });
  pending.groups.forEach(function (g) {
    state.usage.push({ month: month, group: g.group, seats: g.seats, active: g.active, repeat: g.repeat });
  });
  state.usage.sort(function (a, b) { return a.month < b.month ? -1 : a.month > b.month ? 1 : 0; });
  pending = null;
  renderPreview();
  renderUsage();
  renderSummary();
  onChange();
}

function renderUsageSummary() {
  var months = state.usage.map(function (u) { return u.month; }).sort();
  var last = months[months.length - 1], seats = 0, active = 0;
  if (!last) { $('#summary-usage').textContent = '아직 불러온 사용량이 없습니다.'; return; }
  state.usage.filter(function (u) { return u.month === last; }).forEach(function (u) {
    seats += u.seats; active += u.active;
  });
  $('#summary-usage').textContent = last + ' 활성 ' + active + '명 / 배포 ' + seats + '석 (' + percent(active, seats) + ')';
}

function bindCsv() {
  $('#btn-csv').addEventListener('click', function () { $('#file-csv').click(); });
  $('#file-csv').addEventListener('change', function (e) {
    var file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try { pending = analyzeCsv(reader.result); } catch (err) { pending = null; alert(err.message); }
      renderPreview();
    };
    reader.readAsText(file);
  });
}

// ---- 인쇄 ----
// A4 세로 종이 안쪽 폭(약 718px)에서 바깥 여백을 뺀 폭에 표가 들어가게 줄인다
var PAPER_WIDTH = 718;

function availableWidth(box) {
  var used = 0;
  for (var el = box.parentElement; el; el = el.parentElement) {
    var cs = getComputedStyle(el);
    used += parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
      parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    // 바깥 여백은 body와 html만 센다 (가운데 정렬용 auto 여백은 종이에서 0이다)
    if (el === document.body || el === document.documentElement) {
      used += parseFloat(cs.marginLeft) + parseFloat(cs.marginRight);
    }
  }
  return PAPER_WIDTH - used - 4;
}

function fitTables() {
  $$('.tab-panel.active .scroll').forEach(function (box) {
    box.style.zoom = '';
    var avail = availableWidth(box);
    if (box.scrollWidth > avail) box.style.zoom = avail / box.scrollWidth;
  });
}

function resetTables() {
  $$('.scroll').forEach(function (box) { box.style.zoom = ''; });
}

function printTab() {
  fitTables();
  window.print();
  resetTables();
}

window.addEventListener('beforeprint', fitTables);
window.addEventListener('afterprint', resetTables);

// ---- 시작 ----
function renderAll() {
  setFields();
  renderDiagnosis();
  renderSummary();
  renderPlan();
  renderUsage();
}

function init() {
  $('#tabs').addEventListener('click', function (e) {
    if (e.target.dataset.tab) showTab(e.target.dataset.tab);
  });
  $('#btn-print').addEventListener('click', printTab);
  bindFields();
  bindDiagnosis();
  bindPlan();
  bindFiles();
  loadLocal();
  bindCsv();
  renderAll();
}

init();
