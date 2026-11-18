"""
Master Parser Analyzer Coordinator.
Orchestrates grammar checks, set computations, table builds,
compatibility report generation, and selected simulation execution.
"""

from typing import Dict, List, Optional
from parser_engine.grammar import (
    parse_grammar_text, check_left_recursion, eliminate_left_recursion,
    check_left_factoring, eliminate_left_factoring, Grammar
)
from parser_engine.first_follow import FirstFollow
from parser_engine.leading_trailing import OperatorPrecedenceEngine
from parser_engine.ll1 import LL1Parser
from parser_engine.recursive_descent import RecursiveDescentParser
from parser_engine.operator_precedence import OperatorPrecedenceParser
from parser_engine.lr import LREngine


def run_full_analysis(grammar_text: str, input_text: str = "", method: str = "slr1") -> Dict:
    """
    Main entry point for analyzing a grammar and parsing an input string.
    """
    cleaned_grammar = grammar_text.strip()
    if not cleaned_grammar:
        return {"error": "Grammar text cannot be empty."}

    try:
        grammar = parse_grammar_text(cleaned_grammar)
    except Exception as e:
        return {"error": f"Failed to parse grammar: {str(e)}"}

    if not grammar.productions:
        return {"error": "No valid grammar productions found."}

    # 1. Grammar Checks & Transformations
    has_lr, lr_issues = check_left_recursion(grammar)
    grammar_no_lr, was_lr_eliminated, lr_steps = eliminate_left_recursion(grammar)

    has_lf, lf_issues = check_left_factoring(grammar)
    grammar_factored, was_lf_eliminated, lf_steps = eliminate_left_factoring(grammar)

    # 2. Compute Sets on Original Grammar
    first_follow = FirstFollow(grammar)
    op_engine = OperatorPrecedenceEngine(grammar)

    # 3. Build Tables & Engines
    ll1_parser = LL1Parser(grammar, first_follow)
    lr_engine = LREngine(grammar, first_follow)
    op_parser = OperatorPrecedenceParser(grammar)
    rd_parser = RecursiveDescentParser(grammar, first_follow)

    # If the original grammar has left recursion, also compute LL(1) on transformed grammar for educational comparison
    transformed_ll1 = None
    if has_lr or has_lf:
        t_ff = FirstFollow(grammar_no_lr)
        transformed_ll1 = LL1Parser(grammar_no_lr, t_ff).to_dict()

    # 4. Generate Compatibility & Viva Report
    compatibility = []

    # Recursive Descent
    if has_lr:
        rd_compat = {
            "method": "Recursive Descent",
            "compatible": False,
            "badge": "No",
            "reason": "Grammar has left recursion. A standard naive recursive descent parser will enter an infinite recursive loop on the left-recursive rule."
        }
    else:
        rd_compat = {
            "method": "Recursive Descent",
            "compatible": True,
            "badge": "Yes",
            "reason": "No left recursion detected. Top-down descent with lookahead can systematically process productions."
        }
    compatibility.append(rd_compat)

    # LL(1)
    if has_lr:
        ll1_compat = {
            "method": "LL(1)",
            "compatible": False,
            "badge": "No",
            "reason": "Grammar contains left recursion. Left-recursive grammars can NEVER be LL(1) because table cell M[A, a] will have multiple productions."
        }
    elif has_lf:
        ll1_compat = {
            "method": "LL(1)",
            "compatible": False,
            "badge": "No",
            "reason": "Grammar requires left factoring. Common prefixes cause FIRST/FIRST conflicts in the LL(1) table."
        }
    elif not ll1_parser.is_ll1:
        ll1_compat = {
            "method": "LL(1)",
            "compatible": False,
            "badge": "No",
            "reason": f"Parsing table has {len(ll1_parser.conflicts)} conflict(s) (FIRST/FIRST or FIRST/FOLLOW)."
        }
    else:
        ll1_compat = {
            "method": "LL(1)",
            "compatible": True,
            "badge": "Yes",
            "reason": "Every entry in table M[A, a] has at most one production. Deterministic top-down parsing is guaranteed."
        }
    compatibility.append(ll1_compat)

    # Operator Precedence
    if not op_engine.is_operator_grammar:
        op_compat = {
            "method": "Operator Precedence",
            "compatible": False,
            "badge": "No",
            "reason": "Grammar violates operator grammar rules: " + "; ".join(op_engine.grammar_issues)
        }
    elif op_engine.has_conflicts:
        op_compat = {
            "method": "Operator Precedence",
            "compatible": False,
            "badge": "No",
            "reason": f"Precedence relation table contains {len(op_engine.conflicts)} conflicting relation(s) between operators."
        }
    else:
        op_compat = {
            "method": "Operator Precedence",
            "compatible": True,
            "badge": "Yes",
            "reason": "Valid operator grammar with unambiguous precedence relations (<, =, >)."
        }
    compatibility.append(op_compat)

    # LR(0)
    if not lr_engine.is_lr0:
        lr0_compat = {
            "method": "LR(0)",
            "compatible": False,
            "badge": "No",
            "reason": f"LR(0) table contains {len(lr_engine.lr0_conflicts)} conflict(s) (Shift/Reduce or Reduce/Reduce)."
        }
    else:
        lr0_compat = {
            "method": "LR(0)",
            "compatible": True,
            "badge": "Yes",
            "reason": "No Shift/Reduce or Reduce/Reduce conflicts in the canonical LR(0) collection."
        }
    compatibility.append(lr0_compat)

    # SLR(1)
    if not lr_engine.is_slr1:
        slr1_compat = {
            "method": "SLR(1)",
            "compatible": False,
            "badge": "No",
            "reason": f"SLR(1) table contains {len(lr_engine.slr1_conflicts)} conflict(s) despite using FOLLOW sets for reduce actions."
        }
    else:
        slr1_compat = {
            "method": "SLR(1)",
            "compatible": True,
            "badge": "Yes",
            "reason": "FOLLOW sets successfully disambiguate all reduce actions. The grammar is deterministic SLR(1)."
        }
    compatibility.append(slr1_compat)

    # 5. Execute Simulation based on Selected Method
    sim_result = None
    if input_text.strip():
        m_lower = method.lower()
        if m_lower in ("ll1", "ll(1)"):
            sim_result = ll1_parser.parse(input_text)
        elif m_lower in ("recursive_descent", "rd"):
            sim_result = rd_parser.parse(input_text)
        elif m_lower in ("operator_precedence", "op"):
            sim_result = op_parser.parse(input_text)
        elif m_lower in ("lr0", "lr(0)"):
            sim_result = lr_engine.parse(input_text, use_slr1=False)
        else:  # Default to SLR(1)
            sim_result = lr_engine.parse(input_text, use_slr1=True)

    return {
        "grammar": {
            "original_text": grammar.to_text(),
            "start_symbol": grammar.start_symbol,
            "non_terminals": grammar.non_terminals,
            "terminals": grammar.terminals,
            "productions": [p.to_string() for p in grammar.productions]
        },
        "transformations": {
            "left_recursion": {
                "has_problem": has_lr,
                "issues": lr_issues,
                "steps": lr_steps,
                "eliminated": was_lr_eliminated,
                "transformed_grammar": grammar_no_lr.to_text() if was_lr_eliminated else None
            },
            "left_factoring": {
                "has_problem": has_lf,
                "issues": lf_issues,
                "steps": lf_steps,
                "eliminated": was_lf_eliminated,
                "transformed_grammar": grammar_factored.to_text() if was_lf_eliminated else None
            }
        },
        "sets": first_follow.to_dict(),
        "operator_sets": op_engine.to_dict(),
        "tables": {
            "ll1": ll1_parser.to_dict(),
            "transformed_ll1": transformed_ll1,
            "lr": lr_engine.to_dict(),
            "operator_precedence": op_engine.to_dict()
        },
        "compatibility": compatibility,
        "simulation": sim_result,
        "selected_method": method
    }
