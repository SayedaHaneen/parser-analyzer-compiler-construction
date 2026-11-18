 # Parser Analyzer

**Parser Analyzer** is an interactive, educational web application and parsing engine built from scratch in pure Python (Flask backend) and vanilla JavaScript / Three.js (frontend).

It was designed to help students master compiler design and parsing algorithms from first principles—with **zero third-party parsing libraries** (no PLY, no ANTLR, no Lark).

---

## Features

### 1. Interactive 3D & 2D Experience
- **3D Constellation (Three.js)**: Displays parsing methods as glowing celestial nodes in two distinct clusters:
  - **Top-Down (Cyan)**: Recursive Descent, LL(1)
  - **Bottom-Up (Amber)**: Operator Precedence, LR(0), SLR(1)
- **Camera Controls**: Orbit, drag to rotate, scroll to zoom. Clicking any node focuses the camera and displays an informative card with its time complexity and "Analyze with this method" button.
- **2D Mode Toggle**: Clean SVG / Canvas fallback for mobile or low-power devices.
- **3D / 2D Parse Tree**: Full hierarchical tree visualization of successfully parsed input strings.
- **3D / 2D LR DFA Graph**: Interactive state diagram of canonical LR item sets ($I_0 \dots I_n$) and transitions.

### 2. Comprehensive Parser Engine (Pure Python From Scratch)
- **Grammar Diagnostics & Transformations**:
  - Immediate and indirect Left Recursion elimination with before/after comparison.
  - Left Factoring for common prefixes.
- **Mathematical Sets with Viva Proofs**:
  - FIRST & FOLLOW sets with step-by-step derivation logs.
  - LEADING & TRAILING sets for operator precedence grammars.
- **Parsing Tables & Conflict Highlighting**:
  - LL(1) parsing table with FIRST/FIRST and FIRST/FOLLOW conflict identification in crimson.
  - Operator Precedence matrix with relation conflicts ($< \cdot, \doteq, \cdot >$).
  - LR(0) and SLR(1) ACTION/GOTO tables with Shift/Reduce ($S/R$) and Reduce/Reduce ($R/R$) conflict flags.
- **Step-by-Step Simulation**:
  - Interactive playback bar: Next, Previous, Auto-play, Pause, Reset, and adjustable speed slider.
  - Live animated stack visualization, remaining input buffer pointer, and active table cell highlight.
- **Parser Compatibility Report**:
  - Instant verdict on whether the grammar is compatible with LL(1), Operator Precedence, LR(0), SLR(1), or Recursive Descent, with clear reasons for viva exams.

### 3. Extra Tools & Study Aids
- **Voice Narration (EN)**: Browser Web Speech API reads diagnostics and speaks simulation actions aloud.
- **Share**: Encodes grammar and input into the URL, copies to clipboard, and uses the Web Share API when supported.
- **Study Hub & Quiz**: Revision notes on all algorithms and an interactive 5-question multiple choice viva quiz with immediate feedback and viva tips.
- **CSV Downloads**: Export parsing tables and step-by-step simulation traces as CSV files.
- **Theme**: Dark theme by default with light theme toggle.

---

## Quick Start & Setup

### Prerequisites
- Python 3.10+ (tested on Python 3.14)

### 1. Installation
Install the required dependencies (`flask` and `pytest`):
```bash
pip install flask pytest
```

### 2. Run the Application
Start the Flask server using the launcher script:
```powershell
.\run.ps1
# or double-click run.bat
# or directly:
& "$env:LOCALAPPDATA\Python\bin\python.exe" app.py
```

### 3. Open in Browser
Visit:
```
http://localhost:5000
```

---

## Running the Automated Test Suite

Run the full pytest suite:
```bash
pytest -v
```

The tests cover:
- $\text{FIRST}$ and $\text{FOLLOW}$ sets calculation on the standard arithmetic grammar:
  ```text
  E -> E + T | T
  T -> T * F | F
  F -> ( E ) | id
  ```
- Immediate and indirect Left Recursion elimination ($E \to T E'$, etc.).
- Left Factoring of common prefixes.
- LL(1) table construction and conflict detection.
- SLR(1) ACTION/GOTO table construction and parsing simulation of `id + id * id`.
- Operator precedence relation matrix and handle reductions.
- REST API endpoints (`/api/analyze`, `/api/presets`, `/api/quiz`).

---

## Project Structure

```text
├── app.py                      # Flask REST API server and routes
├── parser_engine/              # Pure Python parsing algorithms (from scratch)
│   ├── __init__.py
│   ├── grammar.py              # Grammar model, tokenizer, left recursion & factoring
│   ├── first_follow.py         # FIRST & FOLLOW sets with derivation steps
│   ├── leading_trailing.py     # LEADING, TRAILING & precedence relations
│   ├── ll1.py                  # LL(1) table, conflict detector & simulator
│   ├── recursive_descent.py    # Recursive descent tracer & call stack
│   ├── operator_precedence.py  # Bottom-up operator precedence simulator
│   ├── lr.py                   # LR(0) items, closure, GOTO, DFA, SLR(1) table & tracer
│   └── analyzer.py             # Master coordinator & compatibility report engine
├── templates/
│   └── index.html              # Frontend layout and markup
├── static/
│   ├── css/
│   │   └── style.css           # Modern design system, themes, and animations
│   └── js/
│       ├── three_visualizer.js # Three.js 3D Constellation, 3D Tree & 3D DFA
│       ├── study.js            # Web Speech narration, Study notes & 5-question quiz
│       └── app.js              # Application state, UI events, CSV exports & player
├── tests/
│   └── test_parsers.py         # Comprehensive pytest verification suite
└── README.md                   # Documentation and viva guide
```

---

## Viva & Exam Preparation Guide

### Quick Answers for Your Viva:
1. **Why can't an LL(1) parser handle left-recursive grammars?**
   - In a production like $E \to E + T \mid T$, $\text{FIRST}(E + T)$ contains all terminals in $\text{FIRST}(E)$, which includes $\text{FIRST}(T)$. Thus, the cell $M[E, \text{id}]$ receives both productions, causing an unsolvable **FIRST/FIRST conflict**.
2. **How does SLR(1) resolve LR(0) Shift/Reduce conflicts?**
   - LR(0) places reduce actions across all terminal columns unconditionally. SLR(1) looks ahead and only places reduce $A \to \alpha$ under terminals $a \in \text{FOLLOW}(A)$. If the terminal causing the shift is not in $\text{FOLLOW}(A)$, the conflict is resolved.
3. **What makes a grammar an Operator Grammar?**
   - It contains no $\epsilon$ (empty) productions and no adjacent non-terminals (e.g., $A \to B C$ is forbidden). Precedence relations ($< \cdot, \doteq, \cdot >$) are defined strictly between terminals.
4. **What is a Handle in bottom-up parsing?**
   - A handle is a substring that matches the right-hand side of a production rule, and whose reduction represents one step along the reverse of a rightmost derivation.
