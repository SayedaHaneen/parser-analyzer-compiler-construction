/* =====================================================================
   study.js  — Full-Page Study Mode: Notes + Quiz
   ===================================================================== */
'use strict';

const StudyModule = (() => {

  /* ── Notes content ── */
  const NOTES = {
    rd: {
      title: 'Recursive Descent Parsing',
      badge: 'Top-Down',
      badgeClass: 'td-tag',
      subtitle: 'Each non-terminal gets its own parsing function',
      useMethod: 'recursive_descent',
      body: `
<div class="note-section">
  <div class="note-section-title">What is it?</div>
  <p>Recursive Descent is a <strong>top-down</strong> parser where each non-terminal in the
  grammar maps to a function. Parsing starts from the start symbol and recursively calls
  each function to match the input string left-to-right.</p>
</div>
<div class="note-section">
  <div class="note-section-title">Key Facts</div>
  <ul>
    <li>Reads left-to-right, produces <strong>leftmost derivation</strong> (LL).</li>
    <li>May <strong>backtrack</strong> if a production fails (predictive version avoids this).</li>
    <li>Grammar must be <strong>free of left recursion</strong> — it causes infinite loops.</li>
    <li>Easy to implement manually — often used for hand-written compilers.</li>
  </ul>
</div>
<div class="note-section">
  <div class="note-section-title">Algorithm Sketch</div>
  <pre>function parseE():
    t = parseT()
    while lookahead == '+':
        consume('+')
        t2 = parseT()
        t = Node('+', t, t2)
    return t</pre>
</div>
<div class="note-section">
  <div class="note-section-title">When to Use</div>
  <div class="note-cards-row">
    <div class="note-card green">✓ Simple grammars</div>
    <div class="note-card green">✓ Hand-written parsers</div>
    <div class="note-card red">✗ Left-recursive grammars</div>
    <div class="note-card red">✗ Ambiguous grammars</div>
  </div>
</div>
<div class="note-section">
  <div class="note-section-title">💡 Viva Tips</div>
  <div class="viva-tip">Left recursion causes infinite recursion → must eliminate it first.</div>
  <div class="viva-tip">FIRST sets guide which production to choose in the predictive version.</div>
  <div class="viva-tip">Backtracking makes it exponential in worst case; predictive is linear O(n).</div>
</div>`
    },
    ll1: {
      title: 'LL(1) Parsing',
      badge: 'Top-Down',
      badgeClass: 'td-tag',
      subtitle: 'Table-driven predictive parser with 1 lookahead token',
      useMethod: 'll1',
      body: `
<div class="note-section">
  <div class="note-section-title">What is it?</div>
  <p><strong>LL(1)</strong> is a table-driven, top-down, predictive parser. It reads input
  <em>L</em>eft-to-right, produces <em>L</em>eftmost derivation, and uses <em>1</em> lookahead
  token. No backtracking needed.</p>
</div>
<div class="note-section">
  <div class="note-section-title">Required Sets</div>
  <div class="set-explainer">
    <div class="se-item cyan">
      <div class="se-name">FIRST(α)</div>
      <div class="se-desc">Terminals that can begin strings derived from α. If α ⟹* ε, include ε.</div>
    </div>
    <div class="se-item amber">
      <div class="se-name">FOLLOW(A)</div>
      <div class="se-desc">Terminals that can appear immediately to the right of A in any sentential form. Always includes $ for the start symbol.</div>
    </div>
  </div>
</div>
<div class="note-section">
  <div class="note-section-title">Table Construction Rules</div>
  <ul>
    <li>For A → α: add A→α to <code>M[A, t]</code> for every <code>t ∈ FIRST(α)</code></li>
    <li>If <code>ε ∈ FIRST(α)</code>: add A→α to <code>M[A, t]</code> for every <code>t ∈ FOLLOW(A)</code></li>
    <li>If two entries land in the same cell → <strong>Conflict! Grammar is not LL(1).</strong></li>
  </ul>
</div>
<div class="note-section">
  <div class="note-section-title">Parsing Algorithm</div>
  <pre>push $; push StartSymbol
while stack not empty:
  X = stack.top()
  if X == lookahead:  pop, advance input
  elif X is terminal: ERROR — unexpected token
  else: apply M[X, lookahead]; push RHS in reverse</pre>
</div>
<div class="note-section">
  <div class="note-section-title">💡 Viva Tips</div>
  <div class="viva-tip">Left-recursive grammars are NEVER LL(1) — eliminate left recursion first.</div>
  <div class="viva-tip">Ambiguous grammars always cause LL(1) table conflicts.</div>
  <div class="viva-tip">$ (dollar) is the end-of-input marker — always in FOLLOW(StartSymbol).</div>
</div>`
    },
    op: {
      title: 'Operator Precedence Parsing',
      badge: 'Bottom-Up',
      badgeClass: 'bu-tag',
      subtitle: 'Uses LEADING/TRAILING sets and precedence relations',
      useMethod: 'operator_precedence',
      body: `
<div class="note-section">
  <div class="note-section-title">What is it?</div>
  <p><strong>Operator Precedence</strong> is a bottom-up parser for <em>operator grammars</em>.
  It uses three precedence relations between terminals: ⋖ ≐ ⋗ to decide when to shift or reduce.
  No explicit state machine is needed.</p>
</div>
<div class="note-section">
  <div class="note-section-title">Required Sets</div>
  <div class="set-explainer">
    <div class="se-item pink">
      <div class="se-name">LEADING(A)</div>
      <div class="se-desc">Terminals that can appear as the leftmost terminal in strings derived from A.</div>
    </div>
    <div class="se-item purple">
      <div class="se-name">TRAILING(A)</div>
      <div class="se-desc">Terminals that can appear as the rightmost terminal in strings derived from A.</div>
    </div>
  </div>
</div>
<div class="note-section">
  <div class="note-section-title">Precedence Relation Rules</div>
  <ul>
    <li><strong>a ≐ b</strong>: if A → …ab… or A → …aBb… exists in grammar</li>
    <li><strong>a ⋖ b</strong>: if A → …aB… and b ∈ LEADING(B)  &nbsp;(a yields to b)</li>
    <li><strong>a ⋗ b</strong>: if A → …Bb… and a ∈ TRAILING(B) &nbsp;(a takes precedence)</li>
  </ul>
</div>
<div class="note-section">
  <div class="note-section-title">💡 Viva Tips</div>
  <div class="viva-tip">Only works for operator grammars — no two adjacent non-terminals, no ε.</div>
  <div class="viva-tip">If (a,b) has two different relations → conflict (grammar is ambiguous).</div>
  <div class="viva-tip">Simpler than LR parsers but handles fewer grammars.</div>
</div>`
    },
    lr0: {
      title: 'LR(0) Parsing',
      badge: 'Bottom-Up',
      badgeClass: 'bu-tag',
      subtitle: 'Item sets and DFA with no lookahead',
      useMethod: 'lr0',
      body: `
<div class="note-section">
  <div class="note-section-title">What is it?</div>
  <p><strong>LR(0)</strong> is a bottom-up, shift-reduce parser. It builds an <em>item-set DFA</em>
  using CLOSURE and GOTO, then fills ACTION/GOTO tables — with <em>no lookahead</em> for reductions.</p>
</div>
<div class="note-section">
  <div class="note-section-title">LR(0) Items</div>
  <p>An LR(0) item is a production with a <strong>dot (·)</strong> showing how far parsing has progressed:</p>
  <pre>E → E · + T    ← dot before +, expecting +
E → E + T ·    ← dot at end → REDUCE</pre>
</div>
<div class="note-section">
  <div class="note-section-title">CLOSURE and GOTO</div>
  <ul>
    <li><strong>CLOSURE(I)</strong>: for every item A → α · B β in I, add all items B → · γ</li>
    <li><strong>GOTO(I, X)</strong>: shift dot past X in every item with · X, then take closure</li>
    <li>Repeat until no new states are added → Canonical LR(0) Collection</li>
  </ul>
</div>
<div class="note-section">
  <div class="note-section-title">ACTION Table Rules</div>
  <ul>
    <li>Item A → α · a β in state I: <strong>Shift</strong> on terminal a → go to GOTO(I, a)</li>
    <li>Item A → α · in state I: <strong>Reduce</strong> by A→α on <em>ALL</em> terminals</li>
    <li>Conflict when both shift and reduce (or two reduces) apply to same state</li>
  </ul>
</div>
<div class="note-section">
  <div class="note-section-title">💡 Viva Tips</div>
  <div class="viva-tip">Always augment the grammar: add S′ → S to get a unique accept state.</div>
  <div class="viva-tip">LR(0) is the most restricted — most real grammars need at least SLR(1).</div>
  <div class="viva-tip">Accept: state has item S′ → S · and input symbol is $.</div>
</div>`
    },
    slr1: {
      title: 'SLR(1) Parsing',
      badge: 'Bottom-Up',
      badgeClass: 'bu-tag',
      subtitle: 'LR(0) + FOLLOW sets to resolve reduce conflicts',
      useMethod: 'slr1',
      body: `
<div class="note-section">
  <div class="note-section-title">What is it?</div>
  <p><strong>SLR(1)</strong> (<em>Simple LR(1)</em>) extends LR(0) by using FOLLOW sets to restrict
  when to reduce. Same DFA as LR(0) — only the ACTION table differs.</p>
</div>
<div class="note-section">
  <div class="note-section-title">Key Difference from LR(0)</div>
  <div class="set-explainer">
    <div class="se-item red">
      <div class="se-name">LR(0) reduces</div>
      <div class="se-desc">A → α · → Reduce on ALL terminals (causes many conflicts)</div>
    </div>
    <div class="se-item green">
      <div class="se-name">SLR(1) reduces</div>
      <div class="se-desc">A → α · → Reduce ONLY when lookahead ∈ FOLLOW(A)</div>
    </div>
  </div>
</div>
<div class="note-section">
  <div class="note-section-title">Construction Steps</div>
  <ol>
    <li>Augment grammar with S′ → S</li>
    <li>Compute canonical LR(0) item sets I₀, I₁, … Iₙ</li>
    <li>Build ACTION: Shift from GOTO edges; Reduce only on FOLLOW(A) tokens</li>
    <li>Build GOTO: state transitions on non-terminals</li>
    <li>If any cell has two entries → grammar is NOT SLR(1)</li>
  </ol>
</div>
<div class="note-section">
  <div class="note-section-title">Power Hierarchy</div>
  <pre>LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1)
(fewer conflicts as you go right)</pre>
</div>
<div class="note-section">
  <div class="note-section-title">💡 Viva Tips</div>
  <div class="viva-tip">SLR(1) ⊂ LALR(1) ⊂ LR(1) in power — SLR(1) is weakest of the LR family.</div>
  <div class="viva-tip">The classic expression grammar E→E+T|T is SLR(1) but NOT LR(0).</div>
  <div class="viva-tip">Remaining SLR(1) conflicts → try LALR(1) or full LR(1) parser.</div>
</div>`
    }
  };

  /* ── Quiz ── */
  const QUIZ = [
    {
      q: 'Which set do you use to fill the LL(1) parsing table for A → α when α ⟹* ε?',
      opts: ['FIRST(α)', 'FOLLOW(A)', 'LEADING(A)', 'TRAILING(A)'],
      ans: 1,
      vipa: 'When α derives ε, add A→α to M[A,t] for every t ∈ FOLLOW(A).'
    },
    {
      q: 'An LR(0) item with the dot at the END of a production means…',
      opts: ['Shift the next token', 'Reduce by that production', 'Start a new item set', 'Accept immediately'],
      ans: 1,
      vipa: 'A complete item (dot at end) triggers a Reduce action.'
    },
    {
      q: 'SLR(1) differs from LR(0) in that it restricts reductions using…',
      opts: ['FIRST sets', 'LEADING sets', 'FOLLOW sets', 'No restriction'],
      ans: 2,
      vipa: 'SLR(1) reduces A→α only when the lookahead ∈ FOLLOW(A).'
    },
    {
      q: 'Which transformation is required BEFORE LL(1) if grammar has E → E + T?',
      opts: ['Left factoring', 'Left recursion elimination', 'Right factoring', 'ε-removal'],
      ans: 1,
      vipa: 'E→E+T is left-recursive. LL parsers loop infinitely on left recursion.'
    },
    {
      q: 'In Operator Precedence parsing, the relation a ⋖ b means…',
      opts: ['a and b have equal precedence', 'a has lower precedence than b', 'a has higher precedence than b', 'a and b cannot appear adjacent'],
      ans: 1,
      vipa: 'a ⋖ b means "a yields precedence to b" — b\'s operator binds more tightly.'
    }
  ];

  let activeNote = 'rd';
  let quizAnswers = {};
  let inQuiz = false;

  /* ── Init (called each time study page opens) ── */
  function init() {
    wireAlgoButtons();
    wireQuizButton();
    wireCloseButton();
    if (!inQuiz) showNote(activeNote);
  }

  function wireAlgoButtons() {
    document.querySelectorAll('.study-algo-btn[data-note]').forEach(btn => {
      btn.onclick = () => {
        const note = btn.dataset.note;
        if (note === '__quiz__') return; // handled separately
        document.querySelectorAll('.study-algo-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        showNote(note);
      };
    });
  }

  function wireQuizButton() {
    const qBtn = document.getElementById('startQuizBtn');
    if (qBtn) {
      qBtn.onclick = () => {
        document.querySelectorAll('.study-algo-btn').forEach(b => b.classList.remove('active'));
        qBtn.classList.add('active');
        showQuiz();
      };
    }
  }

  function wireCloseButton() {
    const closeBtn = document.getElementById('studyClose');
    if (closeBtn) closeBtn.onclick = () => closeStudy();
  }

  function showNote(key) {
    activeNote = key;
    inQuiz = false;
    const note = NOTES[key];
    if (!note) return;

    document.getElementById('studyNotesView').style.display = 'block';
    document.getElementById('studyQuizView').style.display  = 'none';

    document.getElementById('noteAlgoTitle').textContent    = note.title;
    document.getElementById('noteAlgoSubtitle').textContent = note.subtitle || '';

    const badgeEl = document.getElementById('noteAlgoBadge');
    badgeEl.textContent = note.badge;
    badgeEl.className   = 'note-algo-badge ' + (note.badgeClass || '');

    document.getElementById('noteContent').innerHTML = note.body;

    const useBtn = document.getElementById('useMethodBtn');
    if (useBtn) {
      useBtn.textContent = `Analyze with ${note.title} →`;
      useBtn.onclick = () => {
        const radio = document.querySelector(`input[name="method"][value="${note.useMethod}"]`);
        if (radio) radio.checked = true;
        closeStudy();
        document.getElementById('workspaceSection').scrollIntoView({ behavior: 'smooth' });
      };
    }
  }

  function showQuiz() {
    inQuiz = true;
    document.getElementById('studyNotesView').style.display = 'none';
    document.getElementById('studyQuizView').style.display  = 'block';
    renderQuiz();
  }

  function renderQuiz() {
    const container = document.getElementById('quizContainer');
    if (!container) return;
    quizAnswers = {};

    let html = '';
    QUIZ.forEach((q, qi) => {
      html += `<div class="quiz-card" id="qcard${qi}">
        <div class="quiz-num">Question ${qi + 1} <span>of ${QUIZ.length}</span></div>
        <div class="quiz-question">${q.q}</div>
        <div class="quiz-options">
          ${q.opts.map((opt, oi) => `
            <button class="quiz-opt" data-qi="${qi}" data-oi="${oi}">
              <span class="quiz-opt-letter">${'ABCD'[oi]}</span>
              <span>${opt}</span>
            </button>`).join('')}
        </div>
        <div class="quiz-feedback" id="qfb${qi}" style="display:none"></div>
        <div class="quiz-vipa" id="qvipa${qi}" style="display:none">💡 ${q.vipa}</div>
      </div>`;
    });
    html += '<div class="quiz-score-box" id="quizScore" style="display:none"></div>';
    container.innerHTML = html;

    container.querySelectorAll('.quiz-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        const qi = Number(btn.dataset.qi);
        const oi = Number(btn.dataset.oi);
        if (quizAnswers[qi] !== undefined) return;
        quizAnswers[qi] = oi;

        const q = QUIZ[qi];
        const correct = oi === q.ans;
        const card = document.getElementById(`qcard${qi}`);
        card.querySelectorAll('.quiz-opt').forEach((b, i) => {
          b.disabled = true;
          if (i === q.ans) b.classList.add('quiz-correct');
          if (i === oi && !correct) b.classList.add('quiz-wrong');
        });

        const fb = document.getElementById(`qfb${qi}`);
        fb.style.display = 'block';
        fb.className = 'quiz-feedback ' + (correct ? 'fb-correct' : 'fb-wrong');
        fb.innerHTML  = correct ? '✓ Correct!' : '✗ Incorrect.';
        document.getElementById(`qvipa${qi}`).style.display = 'block';

        if (Object.keys(quizAnswers).length === QUIZ.length) showScore();
      });
    });
  }

  function showScore() {
    const correct = QUIZ.filter((q, i) => quizAnswers[i] === q.ans).length;
    const pct = Math.round((correct / QUIZ.length) * 100);
    const scoreEl = document.getElementById('quizScore');
    scoreEl.style.display = 'block';
    scoreEl.innerHTML = `
      <div class="score-ring">
        <div class="score-ring-inner">
          <div class="score-pct">${pct}%</div>
          <div class="score-fraction">${correct}/${QUIZ.length}</div>
        </div>
      </div>
      <div class="score-label">${pct >= 80 ? '🎉 Excellent!' : pct >= 60 ? '👍 Good job!' : '📖 Keep studying!'}</div>
      <button class="retake-btn" onclick="StudyModule.retakeQuiz()">↺ Retake Quiz</button>`;
  }

  function retakeQuiz() { renderQuiz(); }

  function closeStudy() {
    document.getElementById('studyPage').style.display = 'none';
    document.getElementById('pageMain').style.display  = 'block';
  }

  function openStudy() {
    document.getElementById('pageMain').style.display  = 'none';
    document.getElementById('studyPage').style.display = 'flex';
    init();
  }

  return { init, retakeQuiz, openStudy, closeStudy };
})();

window.StudyModule = StudyModule;
