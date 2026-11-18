"""
Parser Analyzer - Flask Web Application
Serves the local interactive web interface and REST API endpoints.
"""

from flask import Flask, render_template, request, jsonify
from parser_engine.analyzer import run_full_analysis

app = Flask(__name__, static_folder="static", template_folder="templates")


PRESET_GRAMMARS = {
    "expr_classic": {
        "title": "Arithmetic Expression (Classic Left-Recursive)",
        "description": "Standard expression grammar with operator precedence (+, *). Left-recursive, non-LL(1), but deterministic SLR(1).",
        "grammar": "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id",
        "default_input": "id + id * id",
        "recommended_method": "slr1"
    },
    "expr_ll1": {
        "title": "Transformed LL(1) Expression Grammar",
        "description": "Left recursion eliminated using E' and T'. Deterministic LL(1) predictive top-down parsing with 0 conflicts.",
        "grammar": "E -> T E'\nE' -> + T E' | e\nT -> F T'\nT' -> * F T' | e\nF -> ( E ) | id",
        "default_input": "id + id * id",
        "recommended_method": "ll1"
    },
    "dangling_else": {
        "title": "Dangling Else (Ambiguous / S-R Conflict)",
        "description": "Classic ambiguous statement grammar. Demonstrates Shift/Reduce conflict where 'else' can bind to the inner or outer 'if'.",
        "grammar": "S -> if ( E ) S else S | if ( E ) S | id\nE -> id",
        "default_input": "if ( id ) if ( id ) id else id",
        "recommended_method": "slr1"
    },
    "sr_conflict": {
        "title": "Grammar with Shift/Reduce Conflict",
        "description": "Compact grammar showing state conflict between shifting terminal 'a' and reducing rule A -> b.",
        "grammar": "S -> A a | b\nA -> a | b",
        "default_input": "a a",
        "recommended_method": "lr0"
    },
    "nullable_eps": {
        "title": "Nullable / Epsilon Rules Grammar",
        "description": "Grammar with multiple nullable non-terminals deriving empty string (ε). Tests multi-symbol FIRST and FOLLOW propagation.",
        "grammar": "S -> A B C\nA -> a | e\nB -> b | e\nC -> c",
        "default_input": "a c",
        "recommended_method": "ll1"
    }
}


QUIZ_QUESTIONS = [
    {
        "id": 1,
        "topic": "FIRST & FOLLOW Sets",
        "question": "For the production A -> α B β, when is FIRST(β) \\ {ε} added to FOLLOW(B)?",
        "options": [
            "Only when β is empty",
            "Always, whenever a non-terminal B is followed by a symbol sequence β",
            "Only when α is nullable",
            "Only when A is the start symbol"
        ],
        "answer_index": 1,
        "explanation": "By Rule 2 of FOLLOW computation, in any rule A -> α B β, whatever can appear first in β (except ε) immediately follows B in sentential forms.",
        "viva_tip": "Remember: FOLLOW sets never contain ε (epsilon). They only contain terminals and the input endmarker ($)."
    },
    {
        "id": 2,
        "topic": "LL(1) Condition",
        "question": "Why can an immediate left-recursive grammar (e.g. E -> E + T | T) NEVER be LL(1)?",
        "options": [
            "Because LL(1) cannot handle more than two non-terminals",
            "Because FIRST(E + T) and FIRST(T) share identical terminals, creating multiple productions in table cell M[E, id]",
            "Because left recursion requires bottom-up stacks",
            "Because ε-productions are mandatory in LL(1)"
        ],
        "answer_index": 1,
        "explanation": "Because E -> E + T starts with E, FIRST(E + T) contains everything in FIRST(E), which includes FIRST(T). Hence M[E, a] will contain both 'E -> E + T' and 'E -> T' for every a in FIRST(T), creating a fatal FIRST/FIRST conflict.",
        "viva_tip": "Viva rule of thumb: If a grammar is left-recursive, immediately state to the examiner that it cannot be LL(1)."
    },
    {
        "id": 3,
        "topic": "Operator Precedence",
        "question": "Which of the following is strictly FORBIDDEN in an Operator Grammar?",
        "options": [
            "Parentheses ( and )",
            "More than 3 productions",
            "Two adjacent non-terminals (e.g. A -> B C) and ε-productions",
            "Recursive rules"
        ],
        "answer_index": 2,
        "explanation": "An Operator Grammar requires that: 1) No production body contains ε, and 2) No two non-terminals appear consecutively on the right-hand side.",
        "viva_tip": "Operator Precedence relations are defined strictly between TERMINALS, which is why adjacent non-terminals are disallowed."
    },
    {
        "id": 4,
        "topic": "LR(0) vs SLR(1)",
        "question": "How does SLR(1) resolve Shift/Reduce conflicts present in LR(0)?",
        "options": [
            "By looking ahead at FOLLOW(A) and only placing reduction A -> α in columns belonging to FOLLOW(A)",
            "By eliminating left recursion in the grammar",
            "By converting the parser into a top-down model",
            "By deleting duplicate states in the DFA"
        ],
        "answer_index": 0,
        "explanation": "LR(0) places reductions across ALL terminals indiscriminately. SLR(1) restricts reduction A -> α to only those terminals that can legitimately follow A (FOLLOW(A)), avoiding conflicts with shifts on other terminals.",
        "viva_tip": "S in SLR stands for 'Simple' LR. It uses LR(0) states but adds 1-symbol lookahead via FOLLOW sets."
    },
    {
        "id": 5,
        "topic": "LR Parser Conflicts",
        "question": "What is a 'Reduce/Reduce Conflict' in an LR parser state?",
        "options": [
            "When the parser cannot decide whether to push or pop a token",
            "When a state contains two completed items [A -> α .] and [B -> β .] competing for the same lookahead terminal",
            "When the input string ends unexpectedly",
            "When the stack has too many states"
        ],
        "answer_index": 1,
        "explanation": "A Reduce/Reduce conflict occurs when a state has completed items for two different productions and both want to reduce on the same lookahead symbol.",
        "viva_tip": "Reduce/Reduce conflicts almost always indicate an ambiguous grammar or poor grammar design."
    }
]


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/presets", methods=["GET"])
def get_presets():
    return jsonify({"presets": PRESET_GRAMMARS})


@app.route("/api/quiz", methods=["GET"])
def get_quiz():
    return jsonify({"questions": QUIZ_QUESTIONS})


@app.route("/api/analyze", methods=["POST"])
def analyze():
    data = request.get_json(silent=True) or {}
    grammar_text = data.get("grammar", "")
    input_text = data.get("input", "")
    method = data.get("method", "slr1")

    if not grammar_text.strip():
        return jsonify({"error": "Please enter or paste a grammar."}), 400

    report = run_full_analysis(grammar_text, input_text, method=method)
    if "error" in report:
        return jsonify({"error": report["error"]}), 400

    return jsonify(report)


if __name__ == "__main__":
    print("=" * 60)
    print("  Parser Analyzer Server Running")
    print("  Local URL: http://localhost:5000")
    print("=" * 60)
    app.run(host="127.0.0.1", port=5000, debug=True, use_reloader=False)
