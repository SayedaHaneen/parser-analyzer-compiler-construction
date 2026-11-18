/* =====================================================================
   app.js  — Parser Analyzer Main Application Logic
   Maps to actual Flask API response structure
   ===================================================================== */

'use strict';

/* ─── State ─── */
const State = {
  currentData: null,
  traceSteps: [],
  traceIdx: 0,
  traceTimer: null,
  voiceOn: false,
  animSpeed: 1,
  bgScene: null,
  heroScene: null,
  welcomeScene: null,
  treeViz: null,
  dfaViz: null,
  stackViz: null,
  liveAnim: new LiveParseAnimator()
};
window.ANIM_SPEED = 1;

/* ─── Boot ─── */
document.addEventListener('DOMContentLoaded', () => {
  VoiceSystem.init();
  State.bgScene      = new BackgroundScene('bgCanvas');
  State.heroScene    = new HeroConstellation('hero3DContainer');
  State.welcomeScene = new WelcomeScene('welcome3d');
  // Init stack visualizer
  State.stackViz = new StackVisualizer('stackVizStage', 'inputTokenRow', 'saText');
  loadPresets();
  wireUI();
});

/* ─────────────────────────────────────────────────────────────────────
   PRESET GRAMMARS
   ───────────────────────────────────────────────────────────────────── */
async function loadPresets() {
  try {
    const res  = await fetch('/api/presets');
    const data = await res.json();
    // API returns { presets: { key: { title, grammar, default_input, ... } } }
    const presets = data.presets || data;
    const sel = document.getElementById('presetSelect');
    Object.entries(presets).forEach(([key, info]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = info.title || key;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => {
      if (!sel.value) return;
      const p = presets[sel.value];
      document.getElementById('grammarInput').value = p.grammar || '';
      document.getElementById('inputString').value  = p.default_input || p.input || '';
      const method = p.recommended_method;
      if (method) {
        const radio = document.querySelector(`input[name="method"][value="${method}"]`);
        if (radio) radio.checked = true;
      }
    });
  } catch (e) { console.error('Preset load failed:', e); }
}

/* ─────────────────────────────────────────────────────────────────────
   WIRE UI
   ───────────────────────────────────────────────────────────────────── */
function wireUI() {
  document.getElementById('analyzeBtn').addEventListener('click', runAnalysis);

  /* Tabs */
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.querySelector(`.tab-pane[data-tab="${tab}"]`).classList.add('active');
      if (State.currentData) {
        const capTab = tab.charAt(0).toUpperCase() + tab.slice(1);
        State.liveAnim.start(capTab, buildAnimData(tab));
        // Render 3D Tree / DFA AFTER tab is visible so dimensions are real and build animation plays live!
        if (tab === 'tree') {
          const is2d = document.getElementById('tree2dBtn')?.classList.contains('active');
          requestAnimationFrame(() => renderParseTree(State.currentData, is2d));
        } else if (tab === 'dfa') {
          const is2d = document.getElementById('dfa2dBtn')?.classList.contains('active');
          requestAnimationFrame(() => renderDFA(State.currentData, is2d));
        }
      }
    });
  });

  /* Theme (updates CSS + ALL 3D scenes seamlessly!) */
  document.getElementById('btnTheme').addEventListener('click', () => {
    const html = document.documentElement;
    const nextTheme = html.dataset.theme === 'light' ? 'dark' : 'light';
    html.dataset.theme = nextTheme;
    document.getElementById('btnTheme').textContent = nextTheme === 'light' ? '🌙 Dark' : '☀️ Light';

    if (State.bgScene?.setTheme)      State.bgScene.setTheme(nextTheme);
    if (State.heroScene?.setTheme)    State.heroScene.setTheme(nextTheme);
    if (State.welcomeScene?.setTheme) State.welcomeScene.setTheme(nextTheme);

    // Re-render active 3D Tree / DFA with matching theme colors
    if (State.currentData) {
      const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
      if (activeTab === 'tree' && !document.getElementById('tree2dBtn')?.classList.contains('active')) {
        renderParseTree(State.currentData, false);
      } else if (activeTab === 'dfa' && !document.getElementById('dfa2dBtn')?.classList.contains('active')) {
        renderDFA(State.currentData, false);
      }
    }
  });

  /* Visualizer Speed Level controls (synced across Trace, Tree & DFA) */
  document.querySelectorAll('.speed-btn[data-speed]').forEach(btn => {
    btn.addEventListener('click', () => {
      const spd = Number(btn.dataset.speed) || 1;
      State.animSpeed = spd;
      window.ANIM_SPEED = spd;
      document.querySelectorAll('.speed-btn[data-speed]').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.speed) === spd);
      });
      // If trace auto-play is running, seamlessly restart interval at new speed
      if (State.traceTimer) {
        clearInterval(State.traceTimer);
        State.traceTimer = setInterval(() => {
          if (State.traceIdx >= State.traceSteps.length - 1) { stopPlay(); return; }
          setTraceStep(State.traceIdx + 1);
        }, Math.round(950 / State.animSpeed));
      }
    });
  });

  /* Voice narration toggle */
  const voiceBtn = document.getElementById('btnVoice');
  if (voiceBtn) {
    voiceBtn.addEventListener('click', () => {
      State.voiceOn = !State.voiceOn;
      if (State.voiceOn) {
        voiceBtn.classList.add('nav-btn-active');
        voiceBtn.textContent = '🔊 Voice: ON';
        VoiceSystem.speak('Voice narration activated.');
      } else {
        voiceBtn.classList.remove('nav-btn-active');
        voiceBtn.textContent = '🔇 Voice: OFF';
        VoiceSystem.stop();
      }
    });
  }

  /* Share */
  document.getElementById('btnShare').addEventListener('click', () => {
    const g = encodeURIComponent(document.getElementById('grammarInput').value);
    const i = encodeURIComponent(document.getElementById('inputString').value);
    const m = document.querySelector('input[name="method"]:checked')?.value || 'll1';
    const url = `${location.origin}/?g=${g}&i=${i}&m=${m}`;
    if (navigator.share) { navigator.share({ title: 'Parser Analyzer', url }); }
    else { navigator.clipboard.writeText(url).then(() => showStatus('Link copied to clipboard!', 'ok')); }
  });

  /* Study */
  document.getElementById('btnStudy').addEventListener('click', () => window.StudyModule.openStudy());
  document.getElementById('heroStudyBtn') && document.getElementById('heroStudyBtn').addEventListener('click', () => window.StudyModule.openStudy());

  /* Inspector close */
  document.getElementById('inspectorClose').addEventListener('click', () => {
    document.getElementById('inspectorCard').style.display = 'none';
  });

  /* Trace player */
  document.getElementById('traceFirst').addEventListener('click',    () => setTraceStep(0));
  document.getElementById('tracePrev').addEventListener('click',     () => setTraceStep(State.traceIdx - 1));
  document.getElementById('traceNext').addEventListener('click',     () => setTraceStep(State.traceIdx + 1));
  document.getElementById('traceLast').addEventListener('click',     () => setTraceStep(State.traceSteps.length - 1));
  document.getElementById('tracePlay').addEventListener('click',     togglePlay);
  document.getElementById('traceReset').addEventListener('click',    () => { stopPlay(); setTraceStep(0); });
  document.getElementById('traceDownload').addEventListener('click', downloadTraceCSV);

  /* 3D/2D tree toggle & replay */
  document.getElementById('tree3dBtn').addEventListener('click', () => {
    setTreeMode('3d');
    if (State.currentData) renderParseTree(State.currentData, false);
  });
  document.getElementById('tree2dBtn').addEventListener('click', () => {
    setTreeMode('2d');
    if (State.currentData) renderParseTree(State.currentData, true);
  });
  document.getElementById('treeReplayBtn')?.addEventListener('click', () => {
    if (State.treeViz) State.treeViz.replay();
  });

  /* 3D/2D DFA toggle & replay */
  document.getElementById('dfa3dBtn').addEventListener('click', () => {
    setDfaMode('3d');
    if (State.currentData) renderDFA(State.currentData, false);
  });
  document.getElementById('dfa2dBtn').addEventListener('click', () => {
    setDfaMode('2d');
    if (State.currentData) renderDFA(State.currentData, true);
  });
  document.getElementById('dfaReplayBtn')?.addEventListener('click', () => {
    if (State.dfaViz) State.dfaViz.replay();
  });

  loadURLParams();
}

/* ─────────────────────────────────────────────────────────────────────
   MAIN ANALYSIS
   ───────────────────────────────────────────────────────────────────── */
async function runAnalysis() {
  const grammar = document.getElementById('grammarInput').value.trim();
  const input   = document.getElementById('inputString').value.trim();
  const method  = document.querySelector('input[name="method"]:checked')?.value || 'll1';

  if (!grammar) { showStatus('Please enter a grammar.', 'err'); return; }

  const btn = document.getElementById('analyzeBtn');
  btn.classList.add('loading');
  btn.querySelector('span:last-child').textContent = 'Analyzing…';
  hideStatus();
  State.liveAnim.stopAll();
  stopPlay();
  if (State.stackViz) State.stackViz.reset();

  try {
    const res  = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grammar, input, method })
    });
    const data = await res.json();
    State.currentData = data;

    if (data.error) {
      showStatus('Error: ' + data.error, 'err');
      btn.classList.remove('loading');
      btn.querySelector('span:last-child').textContent = 'Analyze Grammar';
      return;
    }

    document.getElementById('resultsWelcome').style.display = 'none';
    document.getElementById('resultsTabs').style.display = 'block';

    renderAll(data);

    btn.classList.remove('loading');
    btn.querySelector('span:last-child').textContent = 'Re-Analyze';

    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab || 'grammar';
    const capTab    = activeTab.charAt(0).toUpperCase() + activeTab.slice(1);
    setTimeout(() => State.liveAnim.start(capTab, buildAnimData(activeTab)), 100);

  } catch (e) {
    showStatus('Network error: ' + e.message, 'err');
    btn.classList.remove('loading');
    btn.querySelector('span:last-child').textContent = 'Analyze Grammar';
  }
}

/* Build data for the live animator per tab */
function buildAnimData(tab) {
  const d = State.currentData;
  if (!d) return {};
  switch (tab) {
    case 'grammar': return {
      original_rules: d.grammar?.original_text?.split('\n') || []
    };
    case 'sets': return {
      first:  d.sets?.first  || {},
      follow: d.sets?.follow || {}
    };
    case 'tables': return { ll1_table: d.tables?.ll1?.table };
    case 'trace':  return {
      steps: State.traceSteps
    };
    default: return {};
  }
}

/* ─────────────────────────────────────────────────────────────────────
   RENDER ALL
   ───────────────────────────────────────────────────────────────────── */
function renderAll(data) {
  renderParseVerdict(data);
  renderCompatibility(data.compatibility || []);
  renderGrammarCheck(data);
  renderSets(data);
  renderParsingTables(data);
  renderSimulation(data);
  populateDFAItemsList(data.tables?.lr?.dfa);
  const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
  if (activeTab === 'tree') {
    const is2d = document.getElementById('tree2dBtn')?.classList.contains('active');
    renderParseTree(data, is2d);
  }
  if (activeTab === 'dfa') {
    const is2d = document.getElementById('dfa2dBtn')?.classList.contains('active');
    renderDFA(data, is2d);
  }
  renderReport(data);
}

/* ── Parse Verdict Banner (Immediately below Analyze Button) ── */
function renderParseVerdict(data) {
  const card = document.getElementById('parseVerdictCard');
  if (!card) return;

  const methodKey = data.selected_method || document.querySelector('input[name="method"]:checked')?.value || 'slr1';
  const methodNames = {
    'recursive_descent': 'Recursive Descent',
    'll1': 'LL(1)',
    'operator_precedence': 'Operator Precedence',
    'lr0': 'LR(0)',
    'slr1': 'SLR(1)'
  };
  const methodName = methodNames[methodKey] || methodKey;

  // Find compatibility info for the selected method
  const compats = Array.isArray(data.compatibility) ? data.compatibility : Object.values(data.compatibility || {});
  const compatInfo = compats.find(c => {
    const cName = (c.method || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const mName = methodName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return cName.includes(mName) || mName.includes(cName);
  }) || { compatible: true, reason: 'Grammar is compatible with the selected method.' };

  const canParse = compatInfo.compatible !== false && compatInfo.badge !== 'No';
  const sim = data.simulation || {};
  const isAccepted = sim.accepted === true;
  const isRejected = sim.accepted === false;

  // Update Verdict Header & Badge
  const banner = document.getElementById('verdictStatusBanner');
  const badge  = document.getElementById('vsBadge');
  const method = document.getElementById('vsMethod');
  const reason = document.getElementById('vsReason');

  if (banner) banner.className = `verdict-status-banner ${canParse ? 'can-parse' : 'cannot-parse'}`;
  if (badge) {
    badge.className = `vs-badge ${canParse ? 'pass' : 'fail'}`;
    badge.innerHTML = canParse ? '✓ CAN PARSE: YES' : '✗ CANNOT PARSE: NO';
  }
  if (method) method.textContent = `${methodName} Parser`;
  if (reason) reason.textContent = compatInfo.reason || (canParse ? 'This grammar meets all criteria for this parsing method.' : 'Grammar conflicts with this parsing method.');

  // Update Input String Status Row
  const inputRow  = document.getElementById('vsInputRow');
  const virIcon   = document.getElementById('virIcon');
  const virStatus = document.getElementById('virStatus');
  const virSteps  = document.getElementById('virSteps');
  const virDetail = document.getElementById('virDetail');

  const inStr = (document.getElementById('inputString')?.value || '').trim();
  const stepCount = (sim.trace && sim.trace.length) ? sim.trace.length : 0;

  if (isAccepted) {
    if (inputRow) inputRow.className = 'verdict-input-row accepted';
    if (virIcon) virIcon.textContent = '✓';
    if (virStatus) virStatus.textContent = 'Input Accepted';
    if (virSteps) virSteps.textContent = `${stepCount} steps`;
    if (virDetail) virDetail.textContent = `Input "${inStr || '(empty)'}" successfully derived and accepted by ${methodName}.`;
  } else if (isRejected) {
    if (inputRow) inputRow.className = 'verdict-input-row rejected';
    if (virIcon) virIcon.textContent = '✗';
    if (virStatus) virStatus.textContent = 'Input Rejected';
    if (virSteps) virSteps.textContent = stepCount ? `Failed at step ${stepCount}` : 'Syntax Error';
    if (virDetail) virDetail.textContent = sim.error_msg
      ? `Syntax Error: ${sim.error_msg}`
      : `String "${inStr}" cannot be parsed by this grammar — unexpected token or missing transition.`;
  } else {
    if (inputRow) inputRow.className = 'verdict-input-row neutral';
    if (virIcon) virIcon.textContent = 'ℹ️';
    if (virStatus) virStatus.textContent = 'No Input Simulated';
    if (virSteps) virSteps.textContent = '—';
    if (virDetail) virDetail.textContent = 'Enter an input string and click Analyze to test parsing.';
  }

  // Viva Recommendation if cannot parse
  const recBox  = document.getElementById('vsRecBox');
  const recText = document.getElementById('vrbText');
  const recBtn  = document.getElementById('vrbSwitchBtn');

  if (!canParse && recBox) {
    const alt = compats.find(c => c.compatible !== false && c.badge !== 'No');
    recBox.style.display = 'block';
    if (alt && recText && recBtn) {
      recText.textContent = `Viva note: ${compatInfo.reason} Recommended: Switch to ${alt.method}, which parses this grammar without conflict.`;
      recBtn.textContent = `Switch to ${alt.method} & Re-Analyze`;
      recBtn.style.display = 'inline-block';
      const altKey = Object.keys(methodNames).find(k => methodNames[k] === alt.method) || 'slr1';
      recBtn.onclick = () => {
        const rad = document.querySelector(`input[name="method"][value="${altKey}"]`);
        if (rad) {
          rad.checked = true;
          runAnalysis();
        }
      };
    } else if (recText && recBtn) {
      recText.textContent = `Viva note: ${compatInfo.reason} Check Transformations tab to eliminate left recursion or common prefixes.`;
      recBtn.style.display = 'none';
    }
  } else if (recBox) {
    recBox.style.display = 'none';
  }

  // Reveal card
  card.style.display = 'block';

  // Construct spoken summary for voice narration
  let speechSummary = `Grammar analysis verdict: ${canParse ? 'Can parse: Yes.' : 'Cannot parse: No.'} Selected parser is ${methodName}. `;
  if (!canParse) {
    speechSummary += `${compatInfo.reason} `;
  }
  if (isAccepted) {
    speechSummary += `Input string was accepted in ${stepCount} steps.`;
  } else if (isRejected) {
    speechSummary += `Input string was rejected. ${sim.error_msg || 'Syntax error encountered.'}`;
  }

  // Wire Listen button on verdict card
  const listenBtn = document.getElementById('verdictListenBtn');
  if (listenBtn) {
    listenBtn.onclick = () => {
      const lbl = listenBtn.querySelector('.vlb-text');
      if (VoiceSystem.isSpeaking()) {
        VoiceSystem.stop();
        listenBtn.classList.remove('is-speaking');
        if (lbl) lbl.textContent = 'Listen to Verdict';
      } else {
        listenBtn.classList.add('is-speaking');
        if (lbl) lbl.textContent = '⏹ Stop Listening';
        VoiceSystem.speak(speechSummary, () => {
          listenBtn.classList.remove('is-speaking');
          if (lbl) lbl.textContent = 'Listen to Verdict';
        });
      }
    };
  }

  // If top-bar voice is enabled, automatically speak verdict
  if (State.voiceOn) {
    VoiceSystem.speak(speechSummary);
  }
}

/* ── Compatibility ── */
function renderCompatibility(compat) {
  const grid = document.getElementById('compatGrid');
  if (!grid) return;
  document.getElementById('compatPanel').style.display = 'block';
  grid.innerHTML = '';

  const list = Array.isArray(compat) ? compat : Object.values(compat);
  list.forEach(info => {
    const ok  = info.compatible !== false && info.badge !== 'No';
    const card = document.createElement('div');
    card.className = `compat-card ${ok ? 'pass' : 'fail'}`;
    card.innerHTML = `
      <div class="compat-icon">${ok ? '✓' : '✗'}</div>
      <div>
        <div class="compat-method">${escHtml(info.method || '')}</div>
        <div class="compat-reason">${escHtml(info.reason || '')}</div>
      </div>
      <div class="compat-badge">${ok ? 'YES' : 'NO'}</div>`;
    grid.appendChild(card);
  });
}

/* ── Grammar Check ── */
function renderGrammarCheck(data) {
  const out = document.getElementById('grammarCheckOut');
  if (!out) return;
  const orig = data.grammar?.original_text || '';
  const tr   = data.transformations || {};
  const lrec = tr.left_recursion  || {};
  const lfac = tr.left_factoring  || {};

  let transformed = '';
  if (lrec.eliminated && lrec.transformed_grammar)  transformed = lrec.transformed_grammar;
  if (lfac.eliminated && lfac.transformed_grammar)  transformed = lfac.transformed_grammar || transformed;

  let html = '';
  if (transformed) {
    html += `<div class="transform-row">
      <div class="diff-block before">
        <div class="diff-label">Original</div>
        <pre>${escHtml(orig)}</pre>
      </div>
      <div class="diff-arrow">→</div>
      <div class="diff-block after">
        <div class="diff-label">After Transformations</div>
        <pre>${escHtml(transformed)}</pre>
      </div>
    </div>`;
  } else {
    html += `<div class="diff-block" style="margin-bottom:1rem">
      <div class="diff-label">Grammar</div>
      <pre>${escHtml(orig)}</pre>
    </div>`;
  }

  if (lrec.has_problem) {
    html += `<div class="info-pill pill-warn">⚠ Left recursion detected and eliminated</div>`;
    if (lrec.issues?.length) {
      html += `<details class="steps-details"><summary>Issues found</summary>
        <pre class="steps-pre">${escHtml(lrec.issues.join('\n'))}</pre></details>`;
    }
  }
  if (lfac.has_problem) {
    html += `<div class="info-pill pill-info" style="margin-left:.5rem">ℹ Left factoring applied</div>`;
  }
  if (!lrec.has_problem && !lfac.has_problem) {
    html += `<div class="info-pill pill-ok">✓ No transformations needed</div>`;
  }

  if (lrec.steps?.length) {
    html += `<details class="steps-details"><summary>Elimination steps</summary>
      <pre class="steps-pre">${escHtml(lrec.steps.join('\n'))}</pre></details>`;
  }

  out.innerHTML = html;
}

/* ── FIRST / FOLLOW Sets ── */
function renderSets(data) {
  const out = document.getElementById('setsOut');
  if (!out) return;
  const sets = data.sets || {};
  const ops  = data.operator_sets || {};
  let html = '<div class="sets-grid">';

  if (sets.first) {
    html += '<div class="set-panel">';
    html += '<div class="set-title neon-cyan">FIRST Sets</div>';
    Object.entries(sets.first).forEach(([nt, tokens]) => {
      const toks = Array.isArray(tokens) ? tokens : Object.keys(tokens);
      html += `<div class="set-row"><span class="set-nt">${escHtml(nt)}</span><span class="set-tokens">${toks.map(t => `<span class="set-tok">${escHtml(t)}</span>`).join('')}</span></div>`;
    });
    html += '</div>';
  }

  if (sets.follow) {
    html += '<div class="set-panel">';
    html += '<div class="set-title neon-amber">FOLLOW Sets</div>';
    Object.entries(sets.follow).forEach(([nt, tokens]) => {
      const toks = Array.isArray(tokens) ? tokens : Object.keys(tokens);
      html += `<div class="set-row"><span class="set-nt">${escHtml(nt)}</span><span class="set-tokens">${toks.map(t => `<span class="set-tok amber">${escHtml(t)}</span>`).join('')}</span></div>`;
    });
    html += '</div>';
  }

  if (ops.leading) {
    html += '<div class="set-panel">';
    html += '<div class="set-title neon-pink">LEADING Sets</div>';
    Object.entries(ops.leading).forEach(([nt, toks]) => {
      html += `<div class="set-row"><span class="set-nt">${escHtml(nt)}</span><span class="set-tokens">${(toks||[]).map(t => `<span class="set-tok pink">${escHtml(t)}</span>`).join('')}</span></div>`;
    });
    html += '</div>';
  }

  if (ops.trailing) {
    html += '<div class="set-panel">';
    html += '<div class="set-title neon-purple">TRAILING Sets</div>';
    Object.entries(ops.trailing).forEach(([nt, toks]) => {
      html += `<div class="set-row"><span class="set-nt">${escHtml(nt)}</span><span class="set-tokens">${(toks||[]).map(t => `<span class="set-tok purple">${escHtml(t)}</span>`).join('')}</span></div>`;
    });
    html += '</div>';
  }

  html += '</div>';

  // Computation step details
  if (sets.first_derivations || sets.follow_derivations) {
    html += `<details class="steps-details"><summary>Show Computation Steps</summary>`;
    if (sets.first_derivations)  html += `<pre class="steps-pre">${escHtml(JSON.stringify(sets.first_derivations, null, 2))}</pre>`;
    if (sets.follow_derivations) html += `<pre class="steps-pre">${escHtml(JSON.stringify(sets.follow_derivations, null, 2))}</pre>`;
    html += `</details>`;
  }

  out.innerHTML = html;
}

/* ── Parsing Tables ── */
function renderParsingTables(data) {
  const out = document.getElementById('tablesOut');
  if (!out) return;
  const tables = data.tables || {};
  let html = '';

  /* LL(1) */
  if (tables.ll1?.table) {
    html += buildLL1TableHTML(tables.ll1);
  }

  /* Operator Precedence */
  if (data.operator_sets?.table) {
    html += buildOpTableHTML(data.operator_sets);
  }

  /* LR ACTION/GOTO */
  if (tables.lr?.slr1_table || tables.lr?.lr0_table) {
    html += buildLRTableHTML(tables.lr, data.selected_method);
  }

  /* Conflicts */
  const conflicts = [
    ...(tables.ll1?.conflicts || []),
    ...(tables.lr?.slr1_conflicts || []),
    ...(tables.lr?.lr0_conflicts || []),
    ...(data.operator_sets?.conflicts || [])
  ];
  if (conflicts.length) {
    html += '<div class="conflicts-box">';
    html += '<div class="conflict-title">⚠ Conflicts Detected</div>';
    conflicts.forEach(c => { html += `<div class="conflict-item">${escHtml(typeof c === 'string' ? c : JSON.stringify(c))}</div>`; });
    html += '</div>';
  }

  out.innerHTML = html || '<div class="viz-empty">No parsing tables available for this method.</div>';
}

function buildLL1TableHTML(ll1Data) {
  const table = ll1Data.table || {};
  const nts   = ll1Data.non_terminals || Object.keys(table);
  const terms  = ll1Data.terminals    || [...new Set(nts.flatMap(nt => Object.keys(table[nt] || {})))].sort();

  let html = '<div class="table-wrap"><div class="table-title">LL(1) Parsing Table</div><div class="scroll-x"><table class="parse-table">';
  html += `<thead><tr><th>NT \\ Terminal</th>${terms.map(t => `<th>${escHtml(t)}</th>`).join('')}</tr></thead><tbody>`;
  nts.forEach(nt => {
    html += `<tr><th>${escHtml(nt)}</th>`;
    terms.forEach(t => {
      const cell = (table[nt] || {})[t];
      const entries = Array.isArray(cell) ? cell : (cell ? [cell] : []);
      const isConflict = entries.length > 1;
      const display = entries.join(' | ');
      html += `<td class="${isConflict ? 'conflict-cell' : ''}" title="${isConflict ? 'CONFLICT: ' + escHtml(display) : ''}">${escHtml(display)}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table></div></div>';
  return html;
}

function buildOpTableHTML(ops) {
  const table = ops.table || {};
  const syms = Object.keys(table);
  if (!syms.length) return '';
  let html = '<div class="table-wrap"><div class="table-title">Operator Precedence Table</div><div class="scroll-x"><table class="parse-table">';
  html += `<thead><tr><th></th>${syms.map(s => `<th>${escHtml(s)}</th>`).join('')}</tr></thead><tbody>`;
  syms.forEach(row => {
    html += `<tr><th>${escHtml(row)}</th>`;
    syms.forEach(col => {
      const cell = (table[row] || {})[col] || '';
      const isConflict = typeof cell === 'string' && cell.includes('/');
      html += `<td class="${isConflict ? 'conflict-cell' : ''}">${escHtml(cell)}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table></div></div>';
  return html;
}

function buildLRTableHTML(lr, selectedMethod) {
  const useSLR = selectedMethod !== 'lr0';
  const lrTable = useSLR ? lr.slr1_table : lr.lr0_table;
  if (!lrTable) return '';

  const title = useSLR ? 'SLR(1) ACTION / GOTO Table' : 'LR(0) ACTION / GOTO Table';
  const states = Object.keys(lrTable).sort((a, b) => Number(a) - Number(b));
  if (!states.length) return '';

  const terminals = lr.terminals || [];
  const nonTerminals = lr.non_terminals || [];

  let html = `<div class="table-wrap"><div class="table-title">${title}</div><div class="scroll-x"><table class="parse-table">`;
  html += `<thead><tr>
    <th rowspan="2">State</th>
    ${terminals.length ? `<th colspan="${terminals.length}" class="th-action">ACTION</th>` : ''}
    ${nonTerminals.length ? `<th colspan="${nonTerminals.length}" class="th-goto">GOTO</th>` : ''}
  </tr><tr>
    ${terminals.map(t => `<th>${escHtml(t)}</th>`).join('')}
    ${nonTerminals.map(n => `<th>${escHtml(n)}</th>`).join('')}
  </tr></thead><tbody>`;

  states.forEach(st => {
    const row = lrTable[st] || {};
    const actRow = row.action || {};
    const gotoRow = row.goto || {};
    html += `<tr><th>I${st}</th>`;
    terminals.forEach(t => {
      const raw = actRow[t];
      const entries = Array.isArray(raw) ? raw : (raw ? [raw] : []);
      const cell = entries.join(' / ');
      const isConflict = entries.length > 1;
      const cls = isConflict
        ? 'conflict-cell'
        : cell === 'acc'
          ? 'act-accept'
          : cell.startsWith('s')
            ? 'act-shift'
            : cell.startsWith('r')
              ? 'act-reduce'
              : '';
      html += `<td class="${cls}" title="${isConflict ? 'CONFLICT: ' + escHtml(cell) : ''}">${escHtml(cell)}</td>`;
    });
    nonTerminals.forEach(n => {
      const val = gotoRow[n];
      html += `<td>${val !== null && val !== undefined ? escHtml(String(val)) : ''}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table></div></div>';
  return html;
}

/* ── Simulation / Trace ── */
function renderSimulation(data) {
  State.traceSteps = [];
  State.traceIdx   = 0;

  // Remove old banners
  document.querySelectorAll('.result-banner').forEach(e => e.remove());

  const sim = data.simulation || {};
  State.traceSteps = sim.trace || [];

  // Show result banner
  if (sim.accepted === true) {
    document.getElementById('traceTable').insertAdjacentHTML('beforebegin',
      '<div class="result-banner accepted">✓ Input Accepted</div>');
  } else if (sim.accepted === false) {
    const msg = sim.error_msg || '';
    document.getElementById('traceTable').insertAdjacentHTML('beforebegin',
      `<div class="result-banner rejected">✗ Input Rejected${msg ? ': ' + escHtml(msg) : ''}</div>`);
  }

  updateTraceDisplay();
}

function updateTraceDisplay() {
  const steps = State.traceSteps;
  const idx   = State.traceIdx;
  document.getElementById('tracePos').textContent = `${steps.length ? idx + 1 : 0} / ${steps.length}`;

  // Update the big visual stack with REAL grammar data (including POPPED & PUSHED elements!)
  if (State.stackViz && steps[idx]) {
    State.stackViz.update(steps, idx);
  }

  let html = '<div class="scroll-x"><table class="parse-table trace-tbl">';
  html += '<thead><tr><th>#</th><th>Stack</th><th>Input</th><th>Action</th></tr></thead><tbody>';

  const start = Math.max(0, idx - 5);
  const end   = Math.min(steps.length - 1, idx + 5);

  steps.slice(start, end + 1).forEach((step, ri) => {
    const i = start + ri;
    const isActive = i === idx;
    const stack  = step.stack  || '';
    const input  = step.input  || '';
    const action = step.action || '';
    const low = action.toLowerCase();
    const cls = low.includes('accept')
      ? 'act-accept'
      : low.includes('shift') || low.includes('match')
        ? 'act-shift'
        : low.includes('reduce') || low.includes('expand')
          ? 'act-reduce'
          : '';
    html += `<tr class="${isActive ? 'active-step' : ''}" data-step-idx="${i}" style="cursor:pointer">
      <td>${i + 1}</td>
      <td class="mono">${escHtml(stack)}</td>
      <td class="mono">${escHtml(input)}</td>
      <td class="mono ${cls}">${escHtml(action)}</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  const tblEl = document.getElementById('traceTable');
  tblEl.innerHTML = html;

  // Clicking any trace row jumps directly to that step!
  tblEl.querySelectorAll('tr[data-step-idx]').forEach(tr => {
    tr.addEventListener('click', () => setTraceStep(Number(tr.dataset.stepIdx)));
  });

  if (State.voiceOn && steps[idx]) {
    speak(`Step ${idx + 1}: ${steps[idx].action}`);
  }
}

function setTraceStep(n) {
  State.traceIdx = Math.max(0, Math.min(State.traceSteps.length - 1, n));
  updateTraceDisplay();
}

function togglePlay() {
  if (State.traceTimer) { stopPlay(); return; }
  document.getElementById('tracePlay').textContent = '⏸ Pause';
  State.traceTimer = setInterval(() => {
    if (State.traceIdx >= State.traceSteps.length - 1) { stopPlay(); return; }
    setTraceStep(State.traceIdx + 1);
  }, Math.round(950 / (State.animSpeed || 1)));
}
function stopPlay() {
  if (State.traceTimer) { clearInterval(State.traceTimer); State.traceTimer = null; }
  document.getElementById('tracePlay').textContent = '▶️ Play';
}

function downloadTraceCSV() {
  if (!State.traceSteps.length) return;
  const rows = [['Step', 'Stack', 'Input', 'Action']];
  State.traceSteps.forEach((s, i) => { rows.push([i + 1, s.stack || '', s.input || '', s.action || '']); });
  const csv  = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a    = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'trace.csv'; a.click();
}

/* ── Parse Tree ── */
function renderParseTree(data, is2d = false) {
  if (State.treeViz) State.treeViz.destroy();
  State.treeViz = new ParseTreeVisualizer('treeViz3d');
  const tree = data.simulation?.parse_tree;
  const statusEl = document.getElementById('treeBuildStatus');
  if (tree) {
    State.treeViz.render(tree, is2d);
  } else {
    if (statusEl) statusEl.textContent = 'No parse tree generated for this run';
    document.getElementById('treeViz3d').innerHTML =
      '<div class="viz-empty">Parse tree not available — the input string was rejected (or the chosen parser could not accept it). Try a compatible parsing method or valid input!</div>';
    document.getElementById('treeViz2d').innerHTML =
      '<div class="viz-empty">Parse tree not available.</div>';
  }
}

/* ── LR DFA ── */
function normalizeDFA(rawDfa) {
  // API returns { nodes: [{id, label, items}], edges: [{from, to, symbol, is_non_terminal}] }
  if (!rawDfa) return null;
  return {
    states: (rawDfa.nodes || []).map(n => ({ id: n.id, label: n.label, items: n.items || [] })),
    transitions: (rawDfa.edges || []).map(e => ({
      from: e.from,
      to: e.to,
      symbol: e.symbol,
      is_non_terminal: !!e.is_non_terminal
    }))
  };
}

function populateDFAItemsList(rawDfa, highlightId = null) {
  const listEl = document.getElementById('dfaItemsList');
  if (!listEl) return;
  const norm = normalizeDFA(rawDfa);
  if (!norm || !norm.states.length) {
    listEl.innerHTML = '<div class="si-empty">No LR item sets available.</div>';
    return;
  }
  const transByFrom = {};
  norm.transitions.forEach(tr => {
    if (!transByFrom[tr.from]) transByFrom[tr.from] = [];
    transByFrom[tr.from].push(`${tr.symbol} → I${tr.to}`);
  });
  listEl.innerHTML = norm.states.map(st => {
    const isSel = highlightId !== null && st.id === highlightId;
    const outs = (transByFrom[st.id] || []).map(x => `<span class="si-edge-tag">${escHtml(x)}</span>`).join('');
    return `<div class="si-state-card ${isSel ? 'si-selected' : ''}" id="siState_${st.id}">
      <div class="si-state-head">State I${st.id} ${st.id === 0 ? '<span class="si-start-pill">START</span>' : ''}</div>
      <div class="si-items">
        ${(st.items || []).map((it, idx) => `<div class="state-item-line ${idx === 0 ? 'kernel' : ''}">${escHtml(it)}</div>`).join('')}
      </div>
      ${outs ? `<div class="si-edges">${outs}</div>` : ''}
    </div>`;
  }).join('');

  if (highlightId !== null) {
    const target = document.getElementById(`siState_${highlightId}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function renderDFA(data, is2d = false) {
  if (State.dfaViz) State.dfaViz.destroy();
  const rawDfa = data.tables?.lr?.dfa;
  State.dfaViz = new LRDfaVisualizer('dfaViz3d', (clickedState) => {
    populateDFAItemsList(rawDfa, clickedState.id);
  });
  const statusEl = document.getElementById('dfaBuildStatus');
  if (rawDfa && rawDfa.nodes && rawDfa.nodes.length) {
    populateDFAItemsList(rawDfa);
    State.dfaViz.render(normalizeDFA(rawDfa), is2d);
  } else {
    if (statusEl) statusEl.textContent = 'No LR DFA available';
    document.getElementById('dfaViz3d').innerHTML =
      '<div class="viz-empty">LR DFA is not available for this grammar.</div>';
  }
}

/* ── Report ── */
function renderReport(data) {
  const out  = document.getElementById('reportOut');
  if (!out) return;
  const compat = Array.isArray(data.compatibility) ? data.compatibility : [];
  let html = '<div class="report-grid">';

  compat.forEach(info => {
    const ok = info.compatible !== false && info.badge !== 'No';
    html += `<div class="report-card ${ok ? 'report-pass' : 'report-fail'}">
      <div class="report-header">
        <span class="report-name">${escHtml(info.method || '')}</span>
        <span class="report-verdict ${ok ? 'verdict-yes' : 'verdict-no'}">${ok ? 'YES' : 'NO'}</span>
      </div>
      <div class="report-reason">${escHtml(info.reason || '')}</div>
    </div>`;
  });

  html += '</div>';

  // Grammar summary
  const g = data.grammar || {};
  if (g.start_symbol) {
    html += `<div class="grammar-summary">
      <strong>Start symbol:</strong> ${escHtml(g.start_symbol)} ·
      <strong>Non-terminals:</strong> ${escHtml((g.non_terminals || []).join(', '))} ·
      <strong>Terminals:</strong> ${escHtml((g.terminals || []).join(', '))}
    </div>`;
  }
  out.innerHTML = html;
}

/* ─────────────────────────────────────────────────────────────────────
   HELPERS
   ───────────────────────────────────────────────────────────────────── */
function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function showStatus(msg, type) {
  const box = document.getElementById('statusBox');
  box.style.display = 'block';
  box.className = 'status-box ' + (type === 'err' ? 'status-err' : 'status-ok');
  box.textContent = msg;
}
function hideStatus() { document.getElementById('statusBox').style.display = 'none'; }

/* ─────────────────────────────────────────────────────────────────────
   VOICE SYSTEM (Pedagogical Web Speech API with clean pronunciation)
   ───────────────────────────────────────────────────────────────────── */
const VoiceSystem = {
  _speaking: false,
  _cachedVoice: null,

  init() {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        const vs = speechSynthesis.getVoices();
        if (!vs || !vs.length) return;
        VoiceSystem._cachedVoice = vs.find(v => v.lang.startsWith('en') && (
          v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') ||
          v.name.includes('David') || v.name.includes('Zira') || v.name.includes('Jenny')
        )) || vs.find(v => v.lang.startsWith('en')) || vs[0];
      } catch (e) {}
    };
    loadVoices();
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = loadVoices;
    }
  },

  isSpeaking() {
    return this._speaking || (window.speechSynthesis && speechSynthesis.speaking);
  },

  stop() {
    if (window.speechSynthesis) {
      try { speechSynthesis.cancel(); } catch (e) {}
    }
    this._speaking = false;
    document.getElementById('btnVoice')?.classList.remove('voice-speaking');
    document.querySelectorAll('.is-speaking').forEach(el => el.classList.remove('is-speaking'));
  },

  speak(text, onEnd) {
    if (!('speechSynthesis' in window) || !text) return;
    this.stop();

    // Clean up compiler & mathematical symbols for clear pedagogical audio
    const clean = String(text)
      .replace(/->/g, ' derives ')
      .replace(/=>/g, ' derives ')
      .replace(/\|/g, ' or ')
      .replace(/ε|e\b/g, ' epsilon ')
      .replace(/\$/g, ' end marker ')
      .replace(/\*/g, ' times ')
      .replace(/\+/g, ' plus ')
      .replace(/·/g, ' dot ')
      .replace(/\bNT\b/g, ' non-terminal ')
      .replace(/\bLR\(0\)/g, ' L R zero ')
      .replace(/\bSLR\(1\)/g, ' S L R one ')
      .replace(/\bLL\(1\)/g, ' L L one ');

    try {
      const utter = new SpeechSynthesisUtterance(clean);
      if (this._cachedVoice) utter.voice = this._cachedVoice;
      utter.lang = 'en-US';
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      utter.onstart = () => {
        this._speaking = true;
        document.getElementById('btnVoice')?.classList.add('voice-speaking');
      };

      const finish = () => {
        this._speaking = false;
        document.getElementById('btnVoice')?.classList.remove('voice-speaking');
        if (typeof onEnd === 'function') onEnd();
      };

      utter.onend = finish;
      utter.onerror = finish;

      speechSynthesis.speak(utter);
    } catch (err) {
      console.warn('SpeechSynthesis error:', err);
      if (typeof onEnd === 'function') onEnd();
    }
  }
};
window.VoiceSystem = VoiceSystem;

function speak(text, onEnd) {
  VoiceSystem.speak(text, onEnd);
}

function setTreeMode(mode) {
  document.getElementById('tree3dBtn').classList.toggle('active', mode === '3d');
  document.getElementById('tree2dBtn').classList.toggle('active', mode === '2d');
  document.getElementById('treeViz3d').style.display = mode === '3d' ? 'block' : 'none';
  document.getElementById('treeViz2d').style.display = mode === '2d' ? 'block' : 'none';
  const st = document.getElementById('treeBuildStatus');
  if (st) st.style.display = mode === '3d' ? 'block' : 'none';
}

function setDfaMode(mode) {
  document.getElementById('dfa3dBtn').classList.toggle('active', mode === '3d');
  document.getElementById('dfa2dBtn').classList.toggle('active', mode === '2d');
  document.getElementById('dfaViz3d').style.display = mode === '3d' ? 'block' : 'none';
  document.getElementById('dfaViz2d').style.display = mode === '2d' ? 'block' : 'none';
  const st = document.getElementById('dfaBuildStatus');
  if (st) st.style.display = mode === '3d' ? 'block' : 'none';
}

function loadURLParams() {
  const p = new URLSearchParams(location.search);
  const gEl = document.getElementById('grammarInput');
  const iEl = document.getElementById('inputString');
  if (p.get('g')) {
    gEl.value = decodeURIComponent(p.get('g'));
  } else if (!gEl.value.trim()) {
    gEl.value = "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id";
  }
  if (p.get('i')) iEl.value = decodeURIComponent(p.get('i'));
  if (p.get('m')) {
    const radio = document.querySelector(`input[name="method"][value="${p.get('m')}"]`);
    if (radio) radio.checked = true;
  }
}

/* ─── Study modal ─── */
function openStudy()  { window.StudyModule && window.StudyModule.openStudy(); }
function closeStudy() { window.StudyModule && window.StudyModule.closeStudy(); }
