// Avatar Studio 前端。引擎與 V1 由 bundle.mjs 打包成 window.__AV。
(function () {
  const AV = window.__AV;
  const scene = AV['src/lib/avatar/v2/scene.ts'];
  const svgm = AV['src/lib/avatar/v2/svg.ts'];
  const params = AV['src/lib/avatar/v2/params.ts'];
  const matrix = AV['src/lib/avatar/v2/matrix.ts'];
  const classic = AV['src/lib/avatar/classic/ClassicAvatar.tsx'];
  const cap = AV['src/lib/capture.ts'];

  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) e.append(c && c.nodeType ? c : document.createTextNode(c ?? ''));
    return e;
  };

  // ───────── 狀態 ─────────
  const STYLES = [
    { id: 'us', name: '美式 V2', ready: true },
    { id: 'kr', name: '韓式 V2(Phase 5)', ready: false },
    { id: 'jp', name: '日式 V2(Phase 5)', ready: false },
  ];
  const state = {
    input: { ...scene.DEFAULT_INPUT, years: 25 },
    tab: 'compare',
    style: 'us',
    anchors: false,
    hide: new Set(),
    pointsPart: '',
    matrixId: 'gender',
    withV1: false,
    seed: 7,
    count: 24,
  };
  try {
    const saved = localStorage.getItem('avatar-studio-input');
    if (saved) Object.assign(state.input, JSON.parse(saved));
  } catch (e) {}

  // ───────── 參數定義 ─────────
  const CONTROLS = [
    ['gender', '性別(0 男 … 7 女)', 0, 7, 1],
    ['years', '年紀(歲)', 5, 80, 1],
    ['build', '體型(0–1,5 段)', 0, 1, 0.25],
    ['height', '身高(0–1)', 0, 1, 0.05],
    ['figure', '身材 0–3', 0, 3, 1],
    ['hair', '髮型 0–4', 0, 4, 1],
    ['hairTexture', '髮質(保留欄位)', 0, 1, 1],
    ['hairColor', '髮色 0–9', 0, 9, 1],
    ['outfit', '服裝索引 0–5', 0, 5, 1],
    ['topHue', '上衣色 0–14', 0, 14, 1],
    ['topLight', '上衣亮暗', 0, 1, 1],
    ['botHue', '下身色 0–14', 0, 14, 1],
    ['botLight', '下身亮暗', 0, 1, 1],
    ['skin', '膚色 0–10', 0, 10, 1],
  ];

  const faceOf = (inp) => ({ v: 2, gender: inp.gender, skin: inp.skin, hair: inp.hair, hairTexture: inp.hairTexture, hairColor: inp.hairColor, topHue: inp.topHue, topLight: inp.topLight, botHue: inp.botHue, botLight: inp.botLight, outfit: inp.outfit, figure: inp.figure, age: inp.age, years: inp.years });
  const norm = (patch) => {
    const inp = { ...scene.DEFAULT_INPUT, ...patch };
    if (inp.years != null) inp.age = cap.yearsToStage(inp.years);
    return inp;
  };

  let uid = 0;
  const v2svg = (inp, opts = {}) => {
    const full = norm(inp);
    const sc = scene.buildScene(full);
    const shown = state.hide.size ? { ...sc, parts: sc.parts.filter((p) => !state.hide.has(p.id)) } : sc;
    let s = svgm.sceneToSvg(shown, scene.paletteFor(full), { anchors: !!opts.anchors, background: opts.bg, idPrefix: 'u' + uid++ + '_' });
    if (opts.points) s = s.replace('</svg>', pointsOverlay(sc, opts.points) + '</svg>');
    return s;
  };
  const v1svg = (inp, size) => {
    const full = norm(inp);
    return classic.ClassicAvatar({ face: faceOf(full), size, build: full.build, height: full.height, region: 'asia', glasses: full.glasses });
  };
  const fit = (svg, w, h) => svg.replace(/<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 width="${w}" height="${h}"`);
  const v2sized = (inp, h, opts) => fit(v2svg(inp, opts), (h * 1000) / 1400, h);
  const v1sized = (inp, h) => v1svg(inp, h);

  function pointsOverlay(sc, partId) {
    const part = sc.parts.find((p) => p.id === partId);
    if (!part) return '';
    const dots = [];
    const walk = (n) => {
      if (n.k === 'g') return n.kids.forEach(walk);
      const nums = (n.d.match(/-?\d*\.?\d+/g) || []).map(Number);
      const tx = n.tf ? n.tf[0] : 0;
      const ty = n.tf ? n.tf[1] : 0;
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const isEnd = i === 0 || (i - 2) % 6 === 4;
        dots.push(`<circle cx="${nums[i] + tx}" cy="${nums[i + 1] + ty}" r="${isEnd ? 4.5 : 2}" fill="${isEnd ? '#ff2d55' : '#00b4ff'}" opacity="${isEnd ? 1 : 0.55}"/>`);
      }
    };
    walk(part.node);
    return `<g data-overlay="points">${dots.join('')}</g>`;
  }

  // ───────── 版面 ─────────
  const app = $('#app');
  const side = el('div', { class: 'side' });
  const main = el('div', { class: 'main' });
  app.append(side, main);

  function save() {
    try { localStorage.setItem('avatar-studio-input', JSON.stringify(state.input)); } catch (e) {}
  }

  function buildSide() {
    side.innerHTML = '';
    side.append(el('h1', {}, 'Avatar Studio'));
    const rows = [];
    for (const [key, label, lo, hi, step] of CONTROLS) {
      const val = state.input[key] ?? (key === 'years' ? 25 : 0);
      const out = el('output', {}, String(val));
      const inp = el('input', { type: 'range', min: lo, max: hi, step, value: val });
      inp.addEventListener('input', () => {
        state.input[key] = Number(inp.value);
        out.textContent = inp.value;
        if (key === 'years') state.input.age = cap.yearsToStage(Number(inp.value));
        save();
        renderMain();
        syncJson();
      });
      rows.push(el('label', { class: 'ctl' }, el('span', {}, label), inp, out));
    }
    const gl = el('input', { type: 'checkbox' });
    gl.checked = !!state.input.glasses;
    gl.addEventListener('change', () => { state.input.glasses = gl.checked; save(); renderMain(); syncJson(); });
    rows.push(el('label', { class: 'ctl chk' }, gl, '眼鏡'));
    const st = el('select', {}, ...STYLES.map((s) => el('option', { value: s.id, ...(s.ready ? {} : { disabled: 'disabled' }) }, s.name)));
    st.value = state.style;
    rows.push(el('label', { class: 'ctl' }, el('span', {}, '美術模板'), st));
    side.append(...rows);

    // JSON
    const ta = el('textarea', { id: 'json', rows: 9, spellcheck: 'false' });
    side.append(el('h2', {}, 'JSON 匯入 / 匯出'), ta);
    const btns = el('div', { class: 'btns' },
      el('button', { onclick: () => { try { Object.assign(state.input, JSON.parse(ta.value)); save(); buildSide(); renderMain(); } catch (e) { alert('JSON 格式錯誤:' + e.message); } } }, '套用'),
      el('button', { onclick: () => navigator.clipboard && navigator.clipboard.writeText(ta.value) }, '複製'),
      el('button', { onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([ta.value], { type: 'application/json' })), download: 'avatar-input.json' }); a.click(); } }, '下載'),
      el('button', { onclick: () => { state.input = { ...scene.DEFAULT_INPUT, years: 25 }; save(); buildSide(); renderMain(); } }, '重設'),
    );
    side.append(btns);
    syncJson();
  }
  function syncJson() {
    const ta = $('#json');
    if (ta) ta.value = JSON.stringify(state.input, null, 1);
  }

  const TABS = [['compare', 'V1 / V2 比較'], ['sizes', '縮圖 32/48/64'], ['matrix', '測試矩陣'], ['sheet', 'Contact Sheet'], ['debug', '骨架 / 控制點'], ['styles', '三種模板']];
  function tabs() {
    return el('div', { class: 'tabs' }, ...TABS.map(([id, name]) => el('button', { class: state.tab === id ? 'on' : '', onclick: () => { state.tab = id; renderMain(); } }, name)));
  }

  const tile = (html, label, cls = '') => el('figure', { class: 'tile ' + cls, html: `${html}<figcaption>${label}</figcaption>` });

  function renderMain() {
    main.innerHTML = '';
    main.append(tabs());
    const body = el('div', { class: 'body' });
    main.append(body);
    const inp = state.input;
    if (state.tab === 'compare') {
      const wrap = el('div', { class: 'row' });
      wrap.append(tile(v1sized(inp, 640), 'V1 經典小人(ClassicAvatar,未動)'), tile(v2sized(inp, 640, { bg: '#F4F1EC' }), 'V2 美式(分層向量 + 材質)'));
      body.append(wrap);
      const d = scene.buildScene(norm(inp)).derived;
      body.append(el('pre', { class: 'info' }, '推導參數 ' + JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.round(v * 1000) / 1000])))));
    }
    if (state.tab === 'sizes') {
      const list = [{ ...inp }, { ...inp, gender: 7 - Math.min(7, inp.gender) }, { ...inp, hair: (inp.hair + 2) % 5, years: 12 }, { ...inp, build: 1, years: 45 }];
      for (const it of list) {
        const row = el('div', { class: 'row sizes' });
        for (const px of [32, 48, 64, 128, 256]) {
          row.append(tile(v1sized(it, px), `V1 ${px}px`, 'sm'), tile(v2sized(it, px, { bg: '#F4F1EC' }), `V2 ${px}px`, 'sm'));
        }
        body.append(row);
      }
    }
    if (state.tab === 'matrix') {
      const sel = el('select', { onchange: (e) => { state.matrixId = e.target.value; renderMain(); } }, ...matrix.MATRICES.map((m) => el('option', { value: m.id }, m.title)));
      sel.value = state.matrixId;
      const v1 = el('input', { type: 'checkbox' });
      v1.checked = state.withV1;
      v1.addEventListener('change', () => { state.withV1 = v1.checked; renderMain(); });
      body.append(el('div', { class: 'bar' }, sel, el('label', {}, v1, ' 同時顯示 V1')));
      const m = matrix.MATRICES.find((x) => x.id === state.matrixId);
      for (const r of m.rows) {
        body.append(el('h3', {}, r.title));
        const row = el('div', { class: 'row wrap' });
        for (const c of r.cases) {
          const it = { ...inp, ...m.base, ...(r.base || {}), ...c.patch };
          row.append(tile(v2sized(it, 300, { bg: '#F4F1EC' }) + (state.withV1 ? v1sized(it, 300) : ''), c.label, 'mx'));
        }
        body.append(row);
      }
    }
    if (state.tab === 'sheet') {
      const seed = el('input', { type: 'number', value: state.seed, style: 'width:70px' });
      const cnt = el('input', { type: 'number', value: state.count, style: 'width:70px' });
      body.append(el('div', { class: 'bar' }, '種子', seed, '數量', cnt, el('button', { onclick: () => { state.seed = Number(seed.value); state.count = Number(cnt.value); renderMain(); } }, '產生')));
      const list = matrix.randomCharacters(state.count, state.seed);
      const row = el('div', { class: 'row wrap' });
      list.forEach((it, i) => row.append(tile(v2sized(it, 220, { bg: '#F4F1EC' }), `#${i + 1} g${it.gender} ${it.years}歲 o${it.outfit} h${it.hair}`, 'mx')));
      body.append(row);
    }
    if (state.tab === 'debug') {
      const sc = scene.buildScene(norm(inp));
      const ids = sc.parts.map((p) => p.id);
      const an = el('input', { type: 'checkbox' });
      an.checked = state.anchors;
      an.addEventListener('change', () => { state.anchors = an.checked; renderMain(); });
      const ps = el('select', { onchange: (e) => { state.pointsPart = e.target.value; renderMain(); } }, el('option', { value: '' }, '(不顯示控制點)'), ...ids.map((id) => el('option', { value: id }, id)));
      ps.value = state.pointsPart;
      body.append(el('div', { class: 'bar' }, el('label', {}, an, ' 骨架與錨點'), '控制點:', ps));
      const hides = el('div', { class: 'parts' }, ...ids.map((id) => {
        const c = el('input', { type: 'checkbox' });
        c.checked = !state.hide.has(id);
        c.addEventListener('change', () => { c.checked ? state.hide.delete(id) : state.hide.add(id); renderMain(); });
        return el('label', {}, c, id);
      }));
      body.append(hides);
      body.append(tile(v2sized(inp, 900, { bg: '#F4F1EC', anchors: state.anchors, points: state.pointsPart }), '紅點 = 路徑端點 / 錨點,藍點 = 貝茲控制柄'));
    }
    if (state.tab === 'styles') {
      const row = el('div', { class: 'row' });
      for (const s of STYLES) {
        row.append(s.ready ? tile(v2sized(inp, 560, { bg: '#F4F1EC' }), s.name) : tile('<div class="soon">尚未製作<br>(Phase 5)</div>', s.name));
      }
      body.append(row);
      body.append(el('p', { class: 'note' }, '三種風格共用同一套 Rig、參數與材質系統;韓、日在基礎人物通過驗收後才會製作。'));
    }
  }

  buildSide();
  renderMain();
})();
