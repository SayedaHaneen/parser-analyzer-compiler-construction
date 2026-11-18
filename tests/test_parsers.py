"""
Pytest suite for Parser Analyzer.
Verifies FIRST and FOLLOW sets, LL(1) parsing table, LR(0)/SLR(1) parsing table,
and parsing simulations using the standard expression grammar:
E -> E + T | T
T -> T * F | F
F -> ( E ) | id
"""

import pytest
from parser_engine.grammar import parse_grammar_text, eliminate_left_recursion, eliminate_left_factoring
from parser_engine.first_follow import FirstFollow
from parser_engine.ll1 import LL1Parser
from parser_engine.recursive_descent import RecursiveDescentParser
from parser_engine.operator_precedence import OperatorPrecedenceParser
from parser_engine.lr import LREngine
from parser_engine.analyzer import run_full_analysis


EXPR_GRAMMAR_TEXT = """
E -> E + T | T
T -> T * F | F
F -> ( E ) | id
"""

TRANSFORMED_LL1_GRAMMAR_TEXT = """
E -> T E'
E' -> + T E' | e
T -> F T'
T' -> * F T' | e
F -> ( E ) | id
"""


def test_first_and_follow_on_transformed_grammar():
    """
    Tests FIRST and FOLLOW sets for the LL(1)-transformed arithmetic grammar:
    E -> T E'
    E' -> + T E' | ε
    T -> F T'
    T' -> * F T' | ε
    F -> ( E ) | id
    """
    grammar = parse_grammar_text(TRANSFORMED_LL1_GRAMMAR_TEXT)
    ff = FirstFollow(grammar)

    # Check FIRST sets
    assert ff.first["F"] == {"(", "id"}
    assert ff.first["T'"] == {"*", "ε"}
    assert ff.first["T"] == {"(", "id"}
    assert ff.first["E'"] == {"+", "ε"}
    assert ff.first["E"] == {"(", "id"}

    # Check FOLLOW sets
    # FOLLOW(E) = {$, )}
    assert ff.follow["E"] == {"$", ")"}
    # FOLLOW(E') = FOLLOW(E) = {$, )}
    assert ff.follow["E'"] == {"$", ")"}
    # FOLLOW(T) = FIRST(E') \ {ε} U FOLLOW(E) = {+, $, )}
    assert ff.follow["T"] == {"+", "$", ")"}
    # FOLLOW(T') = FOLLOW(T) = {+, $, )}
    assert ff.follow["T'"] == {"+", "$", ")"}
    # FOLLOW(F) = FIRST(T') \ {ε} U FOLLOW(T) = {*, +, $, )}
    assert ff.follow["F"] == {"*", "+", "$", ")"}


def test_left_recursion_elimination():
    """
    Tests that eliminate_left_recursion converts:
    E -> E + T | T
    T -> T * F | F
    F -> ( E ) | id
    into an equivalent non-left-recursive grammar with E' and T'.
    """
    grammar = parse_grammar_text(EXPR_GRAMMAR_TEXT)
    new_grammar, transformed, steps = eliminate_left_recursion(grammar)

    assert transformed is True
    assert "E'" in new_grammar.non_terminals
    assert "T'" in new_grammar.non_terminals
    assert len(steps) >= 2


def test_ll1_table_and_conflicts():
    """
    Verifies that the original expression grammar is NOT LL(1) (due to left recursion),
    while the transformed grammar IS LL(1) with zero conflicts.
    """
    # Original grammar: has left recursion, fails LL(1)
    orig_grammar = parse_grammar_text(EXPR_GRAMMAR_TEXT)
    orig_parser = LL1Parser(orig_grammar)
    assert orig_parser.is_ll1 is False
    assert len(orig_parser.conflicts) > 0

    # Transformed grammar: valid LL(1) with 0 conflicts
    t_grammar = parse_grammar_text(TRANSFORMED_LL1_GRAMMAR_TEXT)
    t_parser = LL1Parser(t_grammar)
    assert t_parser.is_ll1 is True
    assert len(t_parser.conflicts) == 0

    # Test predictive parsing on valid input "id + id * id"
    result = t_parser.parse("id + id * id")
    assert result["accepted"] is True
    assert result["parse_tree"] is not None
    assert len(result["trace"]) > 0

    # Test error reporting on rejected input "id + *"
    err_result = t_parser.parse("id + *")
    assert err_result["accepted"] is False
    assert err_result["error_msg"] is not None
    assert err_result["error_pos"] is not None


def test_slr1_table_and_parsing():
    """
    Verifies that the classic expression grammar:
    E -> E + T | T
    T -> T * F | F
    F -> ( E ) | id
    is SLR(1) and successfully parses "id + id * id".
    """
    grammar = parse_grammar_text(EXPR_GRAMMAR_TEXT)
    lr_engine = LREngine(grammar)

    # Classic expression grammar is not LR(0) because of shift/reduce conflicts,
    # but IS SLR(1) because FOLLOW sets disambiguate reductions.
    assert lr_engine.is_lr0 is False
    assert len(lr_engine.lr0_conflicts) > 0

    assert lr_engine.is_slr1 is True
    assert len(lr_engine.slr1_conflicts) == 0

    # Parse "id + id * id" using SLR(1)
    result = lr_engine.parse("id + id * id", use_slr1=True)
    assert result["accepted"] is True
    assert result["parse_tree"] is not None
    assert result["parse_tree"]["label"] == "E"
    assert len(result["trace"]) > 0

    # Parse invalid string "id + +" -> must reject
    err_result = lr_engine.parse("id + +", use_slr1=True)
    assert err_result["accepted"] is False
    assert err_result["error_msg"] is not None


def test_operator_precedence_parsing():
    """
    Verifies operator precedence relation matrix and handle reduction on:
    E -> E + T | T
    T -> T * F | F
    F -> ( E ) | id
    """
    grammar = parse_grammar_text(EXPR_GRAMMAR_TEXT)
    op_parser = OperatorPrecedenceParser(grammar)

    assert op_parser.engine.is_operator_grammar is True
    assert op_parser.engine.has_conflicts is False

    # Check precedence relations
    # '*' has higher precedence than '+'
    table = op_parser.engine.table
    assert ">" in table[("*", "+")]
    assert "<" in table[("+", "*")]

    # Parse expression
    res = op_parser.parse("id + id * id")
    assert res["accepted"] is True
    assert res["parse_tree"] is not None


def test_full_analysis_report():
    """
    Tests master run_full_analysis function returns complete diagnostic report.
    """
    report = run_full_analysis(EXPR_GRAMMAR_TEXT, "id + id * id", method="slr1")

    assert "grammar" in report
    assert "transformations" in report
    assert "sets" in report
    assert "tables" in report
    assert "compatibility" in report
    assert "simulation" in report

    compat_dict = {c["method"]: c["compatible"] for c in report["compatibility"]}
    assert compat_dict["LL(1)"] is False  # Left recursive
    assert compat_dict["SLR(1)"] is True  # SLR(1) handles it!
    assert report["simulation"]["accepted"] is True


def test_left_factoring_elimination():
    """
    Tests detection and elimination of Left Factoring on dangling else / common prefix:
    S -> if ( E ) S else S | if ( E ) S | id
    """
    factoring_grammar_text = """
    S -> if ( E ) S else S | if ( E ) S | id
    E -> id
    """
    grammar = parse_grammar_text(factoring_grammar_text)
    new_grammar, transformed, steps = eliminate_left_factoring(grammar)

    assert transformed is True
    assert "S'" in new_grammar.non_terminals
    assert len(steps) >= 1


def test_recursive_descent_simulation():
    """
    Tests Recursive Descent parser on LL(1) arithmetic grammar.
    """
    grammar = parse_grammar_text(TRANSFORMED_LL1_GRAMMAR_TEXT)
    rd = RecursiveDescentParser(grammar)
    result = rd.parse("id + id * id")

    assert result["accepted"] is True
    assert result["parse_tree"] is not None
    assert len(result["trace"]) > 0


def test_epsilon_grammar_first_follow():
    """
    Tests FIRST and FOLLOW sets for a grammar with multiple nullable symbols:
    S -> A B C
    A -> a | e
    B -> b | e
    C -> c
    """
    eps_grammar_text = """
    S -> A B C
    A -> a | e
    B -> b | e
    C -> c
    """
    grammar = parse_grammar_text(eps_grammar_text)
    ff = FirstFollow(grammar)

    # FIRST(A) = {a, ε}, FIRST(B) = {b, ε}, FIRST(C) = {c}
    assert ff.first["A"] == {"a", "ε"}
    assert ff.first["B"] == {"b", "ε"}
    assert ff.first["C"] == {"c"}
    # Because A and B can derive ε, FIRST(S) = {a, b, c}
    assert ff.first["S"] == {"a", "b", "c"}

    # FOLLOW(A) should include FIRST(B)\{ε} = {b}, and because B is nullable, FIRST(C) = {c}
    assert "b" in ff.follow["A"]
    assert "c" in ff.follow["A"]


def test_flask_api_routes():
    """
    Tests Flask application endpoints: /, /api/presets, /api/quiz, /api/analyze.
    """
    from app import app
    client = app.test_client()

    # Presets route
    res = client.get("/api/presets")
    assert res.status_code == 200
    data = res.get_json()
    assert "expr_classic" in data["presets"]

    # Quiz route
    res = client.get("/api/quiz")
    assert res.status_code == 200
    quiz_data = res.get_json()
    assert len(quiz_data["questions"]) == 5

    # Analyze route
    res = client.post("/api/analyze", json={
        "grammar": EXPR_GRAMMAR_TEXT,
        "input": "id + id * id",
        "method": "slr1"
    })
    assert res.status_code == 200
    report = res.get_json()
    assert report["simulation"]["accepted"] is True


