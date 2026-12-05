import re
import math
from flask import Flask, render_template, redirect, url_for, request, jsonify
import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr,
    standard_transformations,
    implicit_multiplication_application,
    convert_xor,
)
from sympy.integrals.manualintegrate import integral_steps

app = Flask(__name__)

TRANSFORMATIONS = standard_transformations + (
    implicit_multiplication_application,
    convert_xor,
)


def build_local_dict():
    """Build a comprehensive mathematical dictionary supporting Calc 1, 2, and 3."""
    local = {
        "e": sp.E,
        "E": sp.E,
        "pi": sp.pi,
        "PI": sp.pi,
        "oo": sp.oo,
        "inf": sp.oo,
        "infinity": sp.oo,
        "ln": sp.log,
        "log": sp.log,
        "sqrt": sp.sqrt,
        "abs": sp.Abs,
        "Abs": sp.Abs,
        "sin": sp.sin,
        "cos": sp.cos,
        "tan": sp.tan,
        "sec": sp.sec,
        "csc": sp.csc,
        "cot": sp.cot,
        "asin": sp.asin,
        "acos": sp.acos,
        "atan": sp.atan,
        "asec": sp.asec,
        "acsc": sp.acsc,
        "acot": sp.acot,
        "arcsin": sp.asin,
        "arccos": sp.acos,
        "arctan": sp.atan,
        "arcsec": sp.asec,
        "arccsc": sp.acsc,
        "arccot": sp.acot,
        "sinh": sp.sinh,
        "cosh": sp.cosh,
        "tanh": sp.tanh,
        "sech": sp.sech,
        "csch": sp.csch,
        "coth": sp.coth,
        "asinh": sp.asinh,
        "acosh": sp.acosh,
        "atanh": sp.atanh,
        "arcsinh": sp.asinh,
        "arccosh": sp.acosh,
        "arctanh": sp.atanh,
        "exp": sp.exp,
    }
    for name in ["x", "y", "z", "t", "u", "v", "w", "r", "theta", "phi", "rho", "a", "b", "c", "k", "n"]:
        local[name] = sp.Symbol(name, real=True)
    return local


def preprocess_math_string(raw: str) -> str:
    """Normalize human-friendly math notation into SymPy-compatible syntax."""
    if not raw or not raw.strip():
        raise ValueError("Please enter a mathematical function.")

    s = raw.strip()
    s = s.replace("−", "-").replace("–", "-").replace("—", "-")
    s = s.replace("×", "*").replace("÷", "/")
    s = s.replace("π", "pi").replace("∞", "oo")
    s = s.replace("θ", "theta").replace("φ", "phi").replace("ρ", "rho")

    s = re.sub(r"\|([^|]+)\|", r"Abs(\1)", s)

    trig_funcs = r"(sin|cos|tan|sec|csc|cot|sinh|cosh|tanh)"
    s = re.sub(rf"\b{trig_funcs}\s*\^\s*(\d+)\s*\(([^()]+)\)", r"(\1(\3))**(\2)", s)
    s = re.sub(rf"\b{trig_funcs}\s*\^\s*\(?-1\)?\s*\(", r"a\1(", s)
    s = re.sub(r"\blog_?10\s*\(([^()]+)\)", r"log(\1, 10)", s)
    s = re.sub(r"\broot\s*\(([^,()]+),([^()]+)\)", r"(\2)**(1/(\1))", s)

    return s


def parse_math(raw: str, local_dict: dict):
    cleaned = preprocess_math_string(raw)
    return parse_expr(cleaned, local_dict=local_dict, transformations=TRANSFORMATIONS)


def get_symbol(var_name: str, local_dict: dict) -> sp.Symbol:
    clean = (var_name or "x").strip()
    clean = clean.replace("θ", "theta").replace("φ", "phi").replace("ρ", "rho")
    if not re.match(r"^[a-zA-Z][a-zA-Z0-9_]*$", clean):
        raise ValueError(f"Invalid variable name: '{var_name}'")
    if clean in local_dict and isinstance(local_dict[clean], sp.Symbol):
        return local_dict[clean]
    sym = sp.Symbol(clean, real=True)
    local_dict[clean] = sym
    return sym


# ==============================================================================
# INTEGRATION RULE WALKER
# ==============================================================================

def walk_manual_steps(rule, var, steps_out, depth=0):
    """Recursively translate SymPy's manualintegrate rule tree into animated steps."""
    if rule is None or depth > 14 or len(steps_out) >= 18:
        return

    rtype = type(rule).__name__
    ctx_expr = getattr(rule, "context", None)
    ctx_latex = f"\\int {sp.latex(ctx_expr)}\\,d{sp.latex(var)}" if ctx_expr is not None else ""

    if rtype == "AlternativeRule":
        alts = getattr(rule, "alternatives", [])
        if alts:
            walk_manual_steps(alts[0], var, steps_out, depth)
        return

    if rtype == "ConstantRule":
        c = getattr(rule, "constant", None)
        steps_out.append({
            "title": "Constant Integration Rule",
            "badge": "CALC 1 · BASIC RULE",
            "description": f"Integrate the constant {sp.latex(c)} with respect to {sp.latex(var)} by multiplying by {sp.latex(var)}.",
            "highlights": [
                {"label": "Constant", "latex": sp.latex(c)},
                {"label": "Antiderivative", "latex": sp.latex(c * var)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {sp.latex(c * var)}",
        })
        return

    if rtype == "ConstantTimesRule":
        c = getattr(rule, "constant", None)
        other = getattr(rule, "other", None)
        substep = getattr(rule, "substep", None)
        after_lx = f"{sp.latex(c)} \\int {sp.latex(other)}\\,d{sp.latex(var)}"
        steps_out.append({
            "title": "Constant Multiple Rule",
            "badge": "CALC 1 · LINEARITY",
            "description": "Factor the constant coefficient outside the integral sign.",
            "highlights": [
                {"label": "Factored Constant", "latex": sp.latex(c)},
                {"label": "Remaining Integrand", "latex": sp.latex(other)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {after_lx}",
        })
        walk_manual_steps(substep, var, steps_out, depth + 1)
        return

    if rtype == "AddRule":
        substeps = getattr(rule, "substeps", [])
        terms = [sp.latex(getattr(s, "context", "")) for s in substeps if getattr(s, "context", None) is not None]
        split_lx = " + ".join([f"\\int {t}\\,d{sp.latex(var)}" for t in terms[:4]])
        steps_out.append({
            "title": "Sum & Difference Rule",
            "badge": "CALC 1 · LINEARITY",
            "description": "Split the integral across each additive term and integrate independently.",
            "highlights": [
                {"label": "Split Terms", "latex": " \\; , \\; ".join(terms[:4])},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {split_lx}" if split_lx else ctx_latex,
        })
        for sub in substeps:
            walk_manual_steps(sub, var, steps_out, depth + 1)
        return

    if rtype == "PowerRule":
        base = getattr(rule, "base", var)
        exp = getattr(rule, "exp", 1)
        new_exp = sp.simplify(exp + 1)
        res_expr = sp.simplify(base**new_exp / new_exp)
        steps_out.append({
            "title": "Power Rule for Integration",
            "badge": "CALC 1 · POWER RULE",
            "description": "Increase the exponent by 1 and divide by the new exponent (n ≠ −1).",
            "highlights": [
                {"label": "Exponent n =", "latex": sp.latex(exp)},
                {"label": "New Exponent n + 1 =", "latex": sp.latex(new_exp)},
            ],
            "before_latex": f"\\int {sp.latex(base)}^{{{sp.latex(exp)}}}\\,d{sp.latex(var)}",
            "formula_latex": f"\\int {sp.latex(base)}^{{{sp.latex(exp)}}}\\,d{sp.latex(var)} = \\frac{{{sp.latex(base)}^{{{sp.latex(new_exp)}}}}}{{{sp.latex(new_exp)}}} = {sp.latex(res_expr)}",
        })
        return

    if rtype == "ExpRule":
        base = getattr(rule, "base", sp.E)
        exp = getattr(rule, "exp", var)
        steps_out.append({
            "title": "Exponential Integration Rule",
            "badge": "CALC 1 · EXPONENTIAL",
            "description": "Apply the exponential antiderivative rule, preserving the exponential base and exponent.",
            "highlights": [
                {"label": "Base", "latex": sp.latex(base)},
                {"label": "Exponent", "latex": sp.latex(exp)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {sp.latex(sp.integrate(ctx_expr, var))}" if ctx_expr is not None else ctx_latex,
        })
        return

    if rtype in ("ReciprocalRule", "LogRule"):
        base = getattr(rule, "base", var)
        steps_out.append({
            "title": "Logarithmic Integration Rule",
            "badge": "CALC 1 · LOGARITHMIC",
            "description": "The integral of 1/u with respect to u evaluates to the natural logarithm ln|u|.",
            "highlights": [
                {"label": "Denominator", "latex": sp.latex(base)},
                {"label": "Result", "latex": f"\\ln\\left|{sp.latex(base)}\\right|"},
            ],
            "before_latex": f"\\int \\frac{{1}}{{{sp.latex(base)}}}\\,d{sp.latex(var)}",
            "formula_latex": f"\\int \\frac{{1}}{{{sp.latex(base)}}}\\,d{sp.latex(var)} = \\ln\\left|{sp.latex(base)}\\right|",
        })
        return

    if rtype == "TrigRule":
        func = getattr(rule, "func", "trig")
        arg = getattr(rule, "arg", var)
        res_trig = sp.integrate(ctx_expr, var) if ctx_expr is not None else ""
        steps_out.append({
            "title": f"Trigonometric Rule ({func})",
            "badge": "CALC 1 · TRIGONOMETRY",
            "description": f"Apply the standard trigonometric antiderivative identity for {func}({sp.latex(arg)}).",
            "highlights": [
                {"label": "Trig Function", "latex": f"\\{func}({sp.latex(arg)})" if func in ["sin", "cos", "tan", "sec", "csc", "cot"] else sp.latex(ctx_expr)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {sp.latex(res_trig)}" if res_trig != "" else ctx_latex,
        })
        return

    if rtype in ("ArctanRule", "ArcsinRule"):
        label = "Inverse Tangent (arctan)" if "Arctan" in rtype else "Inverse Sine (arcsin)"
        res_inv = sp.integrate(ctx_expr, var) if ctx_expr is not None else ""
        steps_out.append({
            "title": f"{label} Pattern",
            "badge": "CALC 2 · INVERSE TRIG",
            "description": f"Recognize the standard rational/radical form that integrates directly to {label}.",
            "highlights": [
                {"label": "Pattern Form", "latex": sp.latex(ctx_expr)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = {sp.latex(res_inv)}" if res_inv != "" else ctx_latex,
        })
        return

    if rtype == "TrigSubstitutionRule":
        theta_sym = getattr(rule, "theta", sp.Symbol("theta"))
        func_sub = getattr(rule, "func", None)
        substep = getattr(rule, "substep", None)
        sub_ctx = getattr(substep, "context", None)
        steps_out.append({
            "title": "Trigonometric Substitution",
            "badge": "CALC 2 · TRIG SUBSTITUTION",
            "description": f"Eliminate the radical using the trigonometric substitution {sp.latex(var)} = {sp.latex(func_sub)}.",
            "highlights": [
                {"label": f"Substitute {sp.latex(var)} =", "latex": sp.latex(func_sub)},
                {"label": f"Differential d{sp.latex(var)} =", "latex": f"{sp.latex(sp.diff(func_sub, theta_sym))}\\,d{sp.latex(theta_sym)}"},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"\\int {sp.latex(sub_ctx)}\\,d{sp.latex(theta_sym)}" if sub_ctx is not None else ctx_latex,
        })
        walk_manual_steps(substep, theta_sym, steps_out, depth + 1)
        return

    if rtype == "ApartRule":
        substep = getattr(rule, "substep", None)
        rewritten = getattr(substep, "context", None)
        steps_out.append({
            "title": "Partial Fraction Decomposition",
            "badge": "CALC 2 · PARTIAL FRACTIONS",
            "description": "Factor the denominator and split the rational integrand into simpler partial fractions.",
            "highlights": [
                {"label": "Decomposed Form", "latex": sp.latex(rewritten)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"{ctx_latex} = \\int \\left({sp.latex(rewritten)}\\right) d{sp.latex(var)}" if rewritten is not None else ctx_latex,
        })
        walk_manual_steps(substep, var, steps_out, depth + 1)
        return

    if rtype == "URule":
        u_var = getattr(rule, "u_var", sp.Symbol("u"))
        u_func = getattr(rule, "u_func", None)
        substep = getattr(rule, "substep", None)
        du_expr = sp.diff(u_func, var) if u_func is not None else 1
        sub_ctx = getattr(substep, "context", None)
        steps_out.append({
            "title": "u-Substitution (Change of Variables)",
            "badge": "CALC 1 · SUBSTITUTION",
            "description": f"Substitute u = {sp.latex(u_func)} and differentiate to express d{sp.latex(var)} in terms of du.",
            "highlights": [
                {"label": "Let u =", "latex": sp.latex(u_func)},
                {"label": "Differentiate du =", "latex": f"{sp.latex(du_expr)}\\,d{sp.latex(var)}"},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"\\int {sp.latex(sub_ctx)}\\,d{sp.latex(u_var)}" if sub_ctx is not None else f"u = {sp.latex(u_func)}",
        })
        walk_manual_steps(substep, u_var, steps_out, depth + 1)
        steps_out.append({
            "title": "Back-Substitute Original Variable",
            "badge": "CALC 1 · SUBSTITUTION",
            "description": f"Replace {sp.latex(u_var)} back with {sp.latex(u_func)} to express the antiderivative in terms of {sp.latex(var)}.",
            "highlights": [
                {"label": "Back-Substitute", "latex": f"{sp.latex(u_var)} \\rightarrow {sp.latex(u_func)}"},
            ],
            "before_latex": f"{sp.latex(u_var)}",
            "formula_latex": f"{sp.latex(u_var)} = {sp.latex(u_func)}",
        })
        return

    if rtype == "PartsRule":
        u_part = getattr(rule, "u", None)
        dv_part = getattr(rule, "dv", None)
        second_step = getattr(rule, "second_step", None)
        du_part = sp.diff(u_part, var) if u_part is not None else 1
        try:
            v_part = sp.integrate(dv_part, var)
        except Exception:
            v_part = getattr(rule, "v_step", None)
        steps_out.append({
            "title": "Integration by Parts (LIATE Rule)",
            "badge": "CALC 2 · BY PARTS",
            "description": "Choose u (to differentiate) and dv (to integrate), then apply ∫ u dv = u·v − ∫ v du.",
            "highlights": [
                {"label": "u =", "latex": sp.latex(u_part)},
                {"label": "dv =", "latex": f"{sp.latex(dv_part)}\\,d{sp.latex(var)}"},
                {"label": "du =", "latex": f"{sp.latex(du_part)}\\,d{sp.latex(var)}"},
                {"label": "v =", "latex": sp.latex(v_part)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"({sp.latex(u_part)})({sp.latex(v_part)}) - \\int ({sp.latex(v_part)})({sp.latex(du_part)})\\,d{sp.latex(var)}",
        })
        walk_manual_steps(second_step, var, steps_out, depth + 1)
        return

    if rtype == "CyclicPartsRule":
        parts_rules = getattr(rule, "parts_rules", [])
        coeff = getattr(rule, "coefficient", None)
        steps_out.append({
            "title": "Cyclic Integration by Parts",
            "badge": "CALC 2 · CYCLIC BY PARTS",
            "description": "Apply Integration by Parts twice until the original integral reappears, then solve algebraically.",
            "highlights": [
                {"label": "Cycle Count", "latex": f"{len(parts_rules)} \\text{{ passes}}"},
                {"label": "Loop Factor", "latex": sp.latex(coeff)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": ctx_latex,
        })
        for pr in parts_rules[:2]:
            u_p = getattr(pr, "u", None)
            dv_p = getattr(pr, "dv", None)
            if u_p is not None and dv_p is not None:
                steps_out.append({
                    "title": "Cyclic Pass Decomposition",
                    "badge": "CALC 2 · BY PARTS PASS",
                    "description": "Differentiate u and integrate dv for this pass of the cycle.",
                    "highlights": [
                        {"label": "u =", "latex": sp.latex(u_p)},
                        {"label": "dv =", "latex": f"{sp.latex(dv_p)}\\,d{sp.latex(var)}"},
                    ],
                    "before_latex": f"\\int ({sp.latex(u_p)})({sp.latex(dv_p)})\\,d{sp.latex(var)}",
                    "formula_latex": f"du = {sp.latex(sp.diff(u_p, var))}\\,d{sp.latex(var)} \\; , \\; v = {sp.latex(sp.integrate(dv_p, var))}",
                })
        return

    if rtype == "RewriteRule":
        rewritten = getattr(rule, "rewritten", None)
        substep = getattr(rule, "substep", None)
        steps_out.append({
            "title": "Algebraic / Trigonometric Identity Rewrite",
            "badge": "CALC 2 · IDENTITY REWRITE",
            "description": "Rewrite the integrand using algebraic simplification or trigonometric identities.",
            "highlights": [
                {"label": "Original", "latex": sp.latex(ctx_expr)},
                {"label": "Rewritten", "latex": sp.latex(rewritten)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": f"\\int {sp.latex(rewritten)}\\,d{sp.latex(var)}",
        })
        walk_manual_steps(substep, var, steps_out, depth + 1)
        return

    if rtype == "DontKnowRule":
        steps_out.append({
            "title": "Symbolic Risch / Special Function Evaluation",
            "badge": "ADVANCED SYMBOLIC ENGINE",
            "description": "Apply the Risch algorithm and special-function identities (such as erf, Si, Ei, or Gamma) to obtain the closed-form antiderivative.",
            "highlights": [
                {"label": "Target Integrand", "latex": sp.latex(ctx_expr)},
            ],
            "before_latex": ctx_latex,
            "formula_latex": ctx_latex,
        })


# ==============================================================================
# DIFFERENTIATION RULE WALKER (CALC 1, 2 & 3)
# ==============================================================================

def walk_diff_steps(expr, var, steps_out, depth=0):
    """Recursively decompose derivative rules (Power, Product, Quotient, Chain, Trig, Exp, Log)."""
    if depth > 10 or len(steps_out) >= 14:
        return

    d_op = f"\\frac{{d}}{{d{sp.latex(var)}}}"
    target_lx = f"{d_op}\\left[{sp.latex(expr)}\\right]"
    deriv_res = sp.simplify(sp.diff(expr, var))

    # 1. Constant with respect to var
    if not expr.has(var):
        steps_out.append({
            "title": "Constant Rule for Differentiation",
            "badge": "CALC 1 · CONSTANT RULE",
            "description": f"Since {sp.latex(expr)} does not depend on {sp.latex(var)}, its rate of change is 0.",
            "highlights": [{"label": "Constant Term", "latex": sp.latex(expr)}],
            "before_latex": target_lx,
            "formula_latex": f"{target_lx} = 0",
        })
        return

    # 2. Identity variable d/dx(x) = 1
    if expr == var:
        steps_out.append({
            "title": "Identity Variable Rule",
            "badge": "CALC 1 · BASIC RULE",
            "description": f"The derivative of {sp.latex(var)} with respect to itself is 1.",
            "highlights": [{"label": "Variable", "latex": sp.latex(var)}],
            "before_latex": target_lx,
            "formula_latex": f"{target_lx} = 1",
        })
        return

    # 3. Sum / Difference Rule
    if isinstance(expr, sp.Add):
        terms = list(expr.args)
        split_lx = " + ".join([f"{d_op}\\left[{sp.latex(t)}\\right]" for t in terms[:5]])
        steps_out.append({
            "title": "Sum & Difference Rule",
            "badge": "CALC 1 · LINEARITY",
            "description": "Differentiate term-by-term across addition and subtraction.",
            "highlights": [{"label": "Terms Count", "latex": f"{len(terms)} \\text{{ terms}}"}],
            "before_latex": target_lx,
            "formula_latex": f"{target_lx} = {split_lx}",
        })
        for t in terms[:4]:
            if t.has(var):
                walk_diff_steps(t, var, steps_out, depth + 1)
        return

    # 4. Multiplication: Constant Multiple, Quotient, or Product Rule
    if isinstance(expr, sp.Mul):
        const_factors = [a for a in expr.args if not a.has(var)]
        var_factors = [a for a in expr.args if a.has(var)]

        if const_factors and len(var_factors) >= 1:
            c_part = sp.Mul(*const_factors)
            u_part = sp.Mul(*var_factors)
            steps_out.append({
                "title": "Constant Multiple Rule",
                "badge": "CALC 1 · LINEARITY",
                "description": f"Pull the constant factor {sp.latex(c_part)} outside the derivative operator.",
                "highlights": [
                    {"label": "Constant Factor", "latex": sp.latex(c_part)},
                    {"label": "Function Part", "latex": sp.latex(u_part)},
                ],
                "before_latex": target_lx,
                "formula_latex": f"{target_lx} = {sp.latex(c_part)} \\cdot {d_op}\\left[{sp.latex(u_part)}\\right]",
            })
            walk_diff_steps(u_part, var, steps_out, depth + 1)
            return

        # Check Quotient Rule (numerator / denominator)
        numer, denom = expr.as_numer_denom()
        if denom != 1 and denom.has(var) and numer.has(var):
            du = sp.simplify(sp.diff(numer, var))
            dv = sp.simplify(sp.diff(denom, var))
            steps_out.append({
                "title": "Quotient Rule",
                "badge": "CALC 1 · QUOTIENT RULE",
                "description": "Apply (u/v)' = (u'·v − u·v') / v² to the rational expression.",
                "highlights": [
                    {"label": "Top u =", "latex": sp.latex(numer)},
                    {"label": "Bottom v =", "latex": sp.latex(denom)},
                    {"label": "u' =", "latex": sp.latex(du)},
                    {"label": "v' =", "latex": sp.latex(dv)},
                ],
                "before_latex": target_lx,
                "formula_latex": f"\\frac{{({sp.latex(du)})({sp.latex(denom)}) - ({sp.latex(numer)})({sp.latex(dv)})}}{{({sp.latex(denom)})^2}} = {sp.latex(deriv_res)}",
            })
            return

        # General Product Rule u * v
        if len(var_factors) >= 2:
            u_part = var_factors[0]
            v_part = sp.Mul(*var_factors[1:])
            du = sp.simplify(sp.diff(u_part, var))
            dv = sp.simplify(sp.diff(v_part, var))
            steps_out.append({
                "title": "Product Rule",
                "badge": "CALC 1 · PRODUCT RULE",
                "description": "Apply (u·v)' = u'·v + u·v' to differentiate the product of two functions.",
                "highlights": [
                    {"label": "u =", "latex": sp.latex(u_part)},
                    {"label": "v =", "latex": sp.latex(v_part)},
                    {"label": "u' =", "latex": sp.latex(du)},
                    {"label": "v' =", "latex": sp.latex(dv)},
                ],
                "before_latex": target_lx,
                "formula_latex": f"({sp.latex(du)})({sp.latex(v_part)}) + ({sp.latex(u_part)})({sp.latex(dv)}) = {sp.latex(deriv_res)}",
            })
            return

    # 5. Power & Exponential Rules (Pow)
    if isinstance(expr, sp.Pow):
        base, exponent = expr.as_base_exp()
        # Case A: Exponential base^g(x)
        if not base.has(var) and exponent.has(var):
            d_exp = sp.simplify(sp.diff(exponent, var))
            ln_factor = "" if base == sp.E else f"\\ln({sp.latex(base)}) \\cdot "
            steps_out.append({
                "title": "Exponential + Chain Rule" if exponent != var else "Exponential Derivative Rule",
                "badge": "CALC 1 · EXPONENTIAL",
                "description": "Differentiate the exponential function and multiply by the derivative of the exponent.",
                "highlights": [
                    {"label": "Base", "latex": sp.latex(base)},
                    {"label": "Exponent g", "latex": sp.latex(exponent)},
                    {"label": "g'", "latex": sp.latex(d_exp)},
                ],
                "before_latex": target_lx,
                "formula_latex": f"{target_lx} = {ln_factor}{sp.latex(expr)} \\cdot ({sp.latex(d_exp)}) = {sp.latex(deriv_res)}",
            })
            return

        # Case B: Power [g(x)]^n
        if base.has(var) and not exponent.has(var):
            if base == var:
                steps_out.append({
                    "title": "Power Rule",
                    "badge": "CALC 1 · POWER RULE",
                    "description": "Bring the exponent to the front as a coefficient and subtract 1 from the exponent.",
                    "highlights": [
                        {"label": "Exponent n =", "latex": sp.latex(exponent)},
                        {"label": "New Exponent n − 1 =", "latex": sp.latex(exponent - 1)},
                    ],
                    "before_latex": target_lx,
                    "formula_latex": f"{target_lx} = {sp.latex(exponent)}{sp.latex(var)}^{{{sp.latex(exponent - 1)}}} = {sp.latex(deriv_res)}",
                })
            else:
                d_inner = sp.simplify(sp.diff(base, var))
                steps_out.append({
                    "title": "Generalized Power Rule (Chain Rule)",
                    "badge": "CALC 1 · CHAIN RULE",
                    "description": "Differentiate the outer power uⁿ as n·uⁿ⁻¹, then multiply by the inner derivative u'.",
                    "highlights": [
                        {"label": "Inner u =", "latex": sp.latex(base)},
                        {"label": "Inner u' =", "latex": sp.latex(d_inner)},
                    ],
                    "before_latex": target_lx,
                    "formula_latex": f"{sp.latex(exponent)}\\left({sp.latex(base)}\\right)^{{{sp.latex(exponent - 1)}}} \\cdot ({sp.latex(d_inner)}) = {sp.latex(deriv_res)}",
                })
            return

    # 6. Composite Elementary Functions (Chain Rule on sin, cos, ln, etc.)
    if isinstance(expr, sp.Function) and len(expr.args) == 1:
        inner = expr.args[0]
        fname = type(expr).__name__
        d_inner = sp.simplify(sp.diff(inner, var))
        u_sym = sp.Symbol("u")
        outer_deriv = sp.diff(expr.func(u_sym), u_sym).subs(u_sym, inner)

        if inner == var:
            steps_out.append({
                "title": f"Standard {fname} Derivative Rule",
                "badge": "CALC 1 · ELEMENTARY RULE",
                "description": f"Apply the standard derivative identity for {fname}({sp.latex(var)}).",
                "highlights": [{"label": "Function", "latex": sp.latex(expr)}],
                "before_latex": target_lx,
                "formula_latex": f"{target_lx} = {sp.latex(deriv_res)}",
            })
        else:
            steps_out.append({
                "title": f"Chain Rule on {fname}(u)",
                "badge": "CALC 1 · CHAIN RULE",
                "description": f"Differentiate the outer function {fname}(u) and multiply by the derivative of the inner function u = {sp.latex(inner)}.",
                "highlights": [
                    {"label": "Inner u =", "latex": sp.latex(inner)},
                    {"label": "Outer f'(u) =", "latex": sp.latex(outer_deriv)},
                    {"label": "Inner u' =", "latex": sp.latex(d_inner)},
                ],
                "before_latex": target_lx,
                "formula_latex": f"\\left({sp.latex(outer_deriv)}\\right) \\cdot \\left({sp.latex(d_inner)}\\right) = {sp.latex(deriv_res)}",
            })
        return

    # Fallback symbolic step
    steps_out.append({
        "title": "Symbolic Differentiation",
        "badge": "SYMBOLIC ENGINE",
        "description": f"Differentiate the expression with respect to {sp.latex(var)} and simplify.",
        "highlights": [{"label": "Derivative", "latex": sp.latex(deriv_res)}],
        "before_latex": target_lx,
        "formula_latex": f"{target_lx} = {sp.latex(deriv_res)}",
    })


# ==============================================================================
# 1D PLOT SAMPLERS (INTEGRAL & DERIVATIVE)
# ==============================================================================

def sample_1d_plot(integrand, var, mode, lower_val=None, upper_val=None, integrand_g=None):
    """Generate clean (x, y) sample points for single or dual-curve area visualization."""
    if len(integrand.free_symbols) > 1:
        return None
    if integrand.free_symbols and var not in integrand.free_symbols:
        return None

    try:
        f_num = sp.lambdify(var, integrand, modules=["math"])
        g_num = sp.lambdify(var, integrand_g, modules=["math"]) if integrand_g is not None else None
    except Exception:
        return None

    a_float = None
    b_float = None
    if lower_val is not None and upper_val is not None:
        try:
            if lower_val.is_finite:
                a_float = float(lower_val.evalf())
        except Exception:
            a_float = None
        try:
            if upper_val.is_finite:
                b_float = float(upper_val.evalf())
        except Exception:
            b_float = None

    if a_float is not None and b_float is not None and math.isfinite(a_float) and math.isfinite(b_float):
        span = abs(b_float - a_float)
        if span < 1e-6:
            span = 4.0
        lo = min(a_float, b_float) - 0.22 * span
        hi = max(a_float, b_float) + 0.22 * span
        shade_a, shade_b = min(a_float, b_float), max(a_float, b_float)
    elif a_float is not None and b_float is None:
        lo, hi = a_float - 0.5, a_float + 6.0
        shade_a, shade_b = a_float, hi
    elif a_float is None and b_float is not None:
        lo, hi = b_float - 6.0, b_float + 0.5
        shade_a, shade_b = lo, b_float
    elif mode == "improper":
        lo, hi = -4.5, 4.5
        shade_a, shade_b = -4.5, 4.5
    else:
        lo, hi = -3.5, 3.5
        shade_a, shade_b = -2.0, 2.0

    points = []
    n_samples = 110
    step = (hi - lo) / n_samples
    for i in range(n_samples + 1):
        xv = lo + i * step
        yv = None
        ygv = None
        try:
            val = float(f_num(xv))
            if math.isfinite(val) and abs(val) < 1e4:
                yv = round(val, 5)
        except Exception:
            pass
        if g_num is not None:
            try:
                gval = float(g_num(xv))
                if math.isfinite(gval) and abs(gval) < 1e4:
                    ygv = round(gval, 5)
            except Exception:
                pass
        points.append({"x": round(xv, 5), "y": yv, "yg": ygv})

    valid_y = [p["y"] for p in points if p["y"] is not None]
    if len(valid_y) < 10:
        return None

    return {
        "x_min": round(lo, 4),
        "x_max": round(hi, 4),
        "shade_a": round(shade_a, 4),
        "shade_b": round(shade_b, 4),
        "has_dual": g_num is not None,
        "points": points,
    }


def sample_diff_plot(func_expr, secondary_expr, var, point_a=None, point_fa=None, is_tangent=False):
    """Generate (x, y) sample points for f(x) vs f'(x) or f(x) vs Tangent Line."""
    if len(func_expr.free_symbols) > 1:
        return None
    if func_expr.free_symbols and var not in func_expr.free_symbols:
        return None

    try:
        f_num = sp.lambdify(var, func_expr, modules=["math"])
        s_num = sp.lambdify(var, secondary_expr, modules=["math"]) if secondary_expr is not None else None
    except Exception:
        return None

    center = 0.0
    if point_a is not None and math.isfinite(point_a):
        center = point_a

    lo = center - 3.5
    hi = center + 3.5
    points = []
    n_samples = 110
    step = (hi - lo) / n_samples

    for i in range(n_samples + 1):
        xv = lo + i * step
        yv = None
        ysv = None
        try:
            val = float(f_num(xv))
            if math.isfinite(val) and abs(val) < 1e4:
                yv = round(val, 5)
        except Exception:
            pass
        if s_num is not None:
            try:
                sval = float(s_num(xv))
                if math.isfinite(sval) and abs(sval) < 1e4:
                    ysv = round(sval, 5)
            except Exception:
                pass
        points.append({"x": round(xv, 5), "y": yv, "ys": ysv})

    valid_y = [p["y"] for p in points if p["y"] is not None]
    if len(valid_y) < 10:
        return None

    return {
        "x_min": round(lo, 4),
        "x_max": round(hi, 4),
        "point_a": round(point_a, 4) if (point_a is not None and math.isfinite(point_a)) else None,
        "point_fa": round(point_fa, 4) if (point_fa is not None and math.isfinite(point_fa)) else None,
        "is_tangent": is_tangent,
        "points": points,
    }


# ==============================================================================
# FLASK ROUTES
# ==============================================================================

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/calculator")
def calculator():
    return render_template("calculator.html")


@app.route("/hub")
def hub_redirect():
    return redirect(url_for("calculator"))


@app.route("/calculator/basic")
def basic_calculator():
    return render_template("basic_calculator.html")


@app.route("/calculator/integration")
def integration_tool():
    return render_template("integral.html")


@app.route("/calculator/differentiation")
def differentiation_tool():
    return render_template("differential.html")

@app.route("/calculator/geogebra")
def geogebra():
    return render_template("geogebra.html")


@app.route("/api/integrate", methods=["POST"])
def api_integrate():
    data = request.get_json(silent=True) or {}
    mode = (data.get("mode") or "indefinite").strip().lower()
    raw_expr = data.get("expr") or ""

    local_dict = build_local_dict()

    try:
        integrand = parse_math(raw_expr, local_dict)
    except Exception as exc:
        return jsonify({
            "ok": False,
            "error": f"Could not parse function: {str(exc)}. Check parentheses and multiplication (*)."
        }), 400

    try:
        v1 = get_symbol(data.get("var1") or "x", local_dict)
        steps = []
        convergence = None
        verified = False
        approx_str = None
        plot_data = None

        if mode == "indefinite":
            problem_latex = f"\\int {sp.latex(integrand)}\\,d{sp.latex(v1)}"
            steps.append({
                "title": "Problem Setup",
                "badge": "INDEFINITE INTEGRAL",
                "description": f"Find the general antiderivative of the integrand with respect to {sp.latex(v1)}.",
                "highlights": [
                    {"label": f"Integrand f({sp.latex(v1)})", "latex": sp.latex(integrand)},
                    {"label": "Variable", "latex": f"d{sp.latex(v1)}"},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            try:
                rule_tree = integral_steps(integrand, v1)
                walk_manual_steps(rule_tree, v1, steps)
            except Exception:
                pass

            antideriv = sp.integrate(integrand, v1)
            if isinstance(antideriv, sp.Integral):
                return jsonify({
                    "ok": False,
                    "error": "This function has no elementary closed-form antiderivative. Switch to Definite Integral mode to compute its exact numerical area!"
                }), 400

            antideriv_simp = sp.simplify(antideriv)
            if len(sp.latex(antideriv_simp)) > len(sp.latex(antideriv)) * 1.35:
                antideriv_simp = antideriv

            try:
                diff_check = sp.simplify(sp.diff(antideriv_simp, v1) - integrand)
                if diff_check == 0:
                    verified = True
                    steps.append({
                        "title": "Differentiation Proof (Verification)",
                        "badge": f"VERIFIED BY d/d{v1}",
                        "description": f"Differentiate the result with respect to {sp.latex(v1)} to confirm it recovers the original integrand.",
                        "highlights": [
                            {"label": f"d/d{sp.latex(v1)} [Result]", "latex": sp.latex(sp.simplify(sp.diff(antideriv_simp, v1)))},
                        ],
                        "before_latex": f"\\frac{{d}}{{d{sp.latex(v1)}}}\\left[{sp.latex(antideriv_simp)}\\right]",
                        "formula_latex": f"\\frac{{d}}{{d{sp.latex(v1)}}}\\left[{sp.latex(antideriv_simp)} + C\\right] = {sp.latex(integrand)} \\; \\checkmark",
                    })
            except Exception:
                pass

            steps.append({
                "title": "Append Constant of Integration (+ C)",
                "badge": "FINAL ANTIDERIVATIVE",
                "description": "Because the derivative of any constant is zero, append + C to represent the entire family of antiderivatives.",
                "highlights": [
                    {"label": "Family of Solutions", "latex": f"{sp.latex(antideriv_simp)} + C"},
                ],
                "before_latex": sp.latex(antideriv_simp),
                "formula_latex": f"{problem_latex} = {sp.latex(antideriv_simp)} + C",
            })

            result_latex = f"{sp.latex(antideriv_simp)} + C"
            result_text = f"{str(antideriv_simp)} + C"
            plot_data = sample_1d_plot(integrand, v1, mode)

        elif mode in ("definite", "improper"):
            raw_a = (data.get("a") or "0").strip()
            raw_b = (data.get("b") or ("oo" if mode == "improper" else "1")).strip()

            lower = parse_math(raw_a, local_dict)
            upper = parse_math(raw_b, local_dict)

            is_improper = (
                mode == "improper"
                or not getattr(lower, "is_finite", True)
                or not getattr(upper, "is_finite", True)
            )

            badge_label = "CALC 2 · IMPROPER INTEGRAL" if is_improper else "CALC 1 · DEFINITE INTEGRAL"
            problem_latex = f"\\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)}"
            steps.append({
                "title": "Definite Integral Setup" if not is_improper else "Improper Integral Setup",
                "badge": badge_label,
                "description": f"Evaluate the net signed area of {sp.latex(integrand)} from {sp.latex(lower)} to {sp.latex(upper)}.",
                "highlights": [
                    {"label": "Lower Limit a =", "latex": sp.latex(lower)},
                    {"label": "Upper Limit b =", "latex": sp.latex(upper)},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            antideriv = None
            try:
                antideriv_try = sp.integrate(integrand, v1)
                if not isinstance(antideriv_try, sp.Integral):
                    antideriv = sp.simplify(antideriv_try)
                    rule_tree = integral_steps(integrand, v1)
                    walk_manual_steps(rule_tree, v1, steps)
            except Exception:
                pass

            exact_val = sp.integrate(integrand, (v1, lower, upper))

            if exact_val in (sp.oo, -sp.oo, sp.zoo, sp.nan) or getattr(exact_val, "is_infinite", False):
                convergence = "Divergent"
                result_latex = sp.latex(exact_val)
                result_text = str(exact_val)
                steps.append({
                    "title": "Limit Evaluation — Divergent",
                    "badge": "CONVERGENCE TEST",
                    "description": "Taking the limit yields an unbounded value; therefore, the integral diverges.",
                    "highlights": [
                        {"label": "Status", "latex": "\\text{Divergent (Does Not Converge)}"},
                    ],
                    "before_latex": problem_latex,
                    "formula_latex": f"{problem_latex} = {sp.latex(exact_val)}",
                })
            else:
                if is_improper:
                    convergence = "Convergent"
                verified = True

                if isinstance(exact_val, sp.Integral):
                    num_val = exact_val.evalf(12)
                    result_latex = sp.latex(num_val)
                    result_text = str(num_val)
                    approx_str = str(round(float(num_val), 8))
                    steps.append({
                        "title": "High-Precision Numerical Quadrature",
                        "badge": "NUMERIC EVALUATION",
                        "description": "Evaluate the definite integral to high numerical precision.",
                        "highlights": [{"label": "Numerical Value", "latex": result_latex}],
                        "before_latex": problem_latex,
                        "formula_latex": f"{problem_latex} \\approx {result_latex}",
                    })
                else:
                    exact_simp = sp.simplify(exact_val)
                    result_latex = sp.latex(exact_simp)
                    result_text = str(exact_simp)
                    try:
                        f_approx = float(exact_simp.evalf())
                        if math.isfinite(f_approx):
                            approx_str = f"{f_approx:.8g}"
                    except Exception:
                        pass

                    if antideriv is not None:
                        steps.append({
                            "title": "Fundamental Theorem of Calculus (Part 2)",
                            "badge": "EVALUATE BOUNDS F(b) − F(a)",
                            "description": "Evaluate the antiderivative F at the upper limit and subtract its value at the lower limit.",
                            "highlights": [
                                {"label": "Antiderivative F", "latex": sp.latex(antideriv)},
                                {"label": "Exact Result", "latex": result_latex},
                            ],
                            "before_latex": f"\\Big[{sp.latex(antideriv)}\\Big]_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}}",
                            "formula_latex": f"\\Big[{sp.latex(antideriv)}\\Big]_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} = {result_latex}",
                        })
                    else:
                        steps.append({
                            "title": "Exact Definite Evaluation",
                            "badge": badge_label,
                            "description": "Evaluate the definite integral across the specified domain.",
                            "highlights": [{"label": "Exact Value", "latex": result_latex}],
                            "before_latex": problem_latex,
                            "formula_latex": f"{problem_latex} = {result_latex}",
                        })

            plot_data = sample_1d_plot(integrand, v1, mode, lower, upper)

        elif mode in ("area_between", "arc_length", "volume_disk", "volume_shell", "average_value"):
            raw_a = (data.get("a") or "0").strip()
            raw_b = (data.get("b") or "1").strip()
            lower = parse_math(raw_a, local_dict)
            upper = parse_math(raw_b, local_dict)
            integrand_g = None

            if mode == "area_between":
                raw_g = (data.get("expr_g") or "0").strip()
                integrand_g = parse_math(raw_g, local_dict)
                target_integrand = sp.Abs(integrand - integrand_g)
                problem_latex = f"\\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} \\left|{sp.latex(integrand)} - ({sp.latex(integrand_g)})\\right| d{sp.latex(v1)}"
                app_title = "Area Between Two Curves"
                app_desc = "Integrate the vertical distance |f(x) − g(x)| between the two curves over [a, b]."
            elif mode == "arc_length":
                df = sp.diff(integrand, v1)
                target_integrand = sp.sqrt(1 + df**2)
                problem_latex = f"\\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} \\sqrt{{1 + \\left({sp.latex(df)}\\right)^2}}\\,d{sp.latex(v1)}"
                app_title = "Arc Length Formula"
                app_desc = f"Differentiate f({sp.latex(v1)}) to get f'({sp.latex(v1)}) = {sp.latex(df)}, then integrate √(1 + [f']²)."
            elif mode == "volume_disk":
                target_integrand = sp.pi * (integrand**2)
                problem_latex = f"\\pi \\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} \\left({sp.latex(integrand)}\\right)^2 d{sp.latex(v1)}"
                app_title = "Volume of Revolution (Disk Method)"
                app_desc = "Revolve the region around the horizontal axis using cross-sectional disks A = π·[f(x)]²."
            elif mode == "volume_shell":
                target_integrand = 2 * sp.pi * v1 * integrand
                problem_latex = f"2\\pi \\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} {sp.latex(v1)}\\left({sp.latex(integrand)}\\right) d{sp.latex(v1)}"
                app_title = "Volume of Revolution (Cylindrical Shells)"
                app_desc = "Revolve the region around the vertical axis using cylindrical shells V = 2π ∫ x·f(x) dx."
            else:
                span_expr = sp.simplify(upper - lower)
                target_integrand = integrand / span_expr
                problem_latex = f"\\frac{{1}}{{{sp.latex(upper)} - ({sp.latex(lower)})}} \\int_{{{sp.latex(lower)}}}^{{{sp.latex(upper)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)}"
                app_title = "Average Value of a Function"
                app_desc = "Divide the definite integral by the interval width (b − a)."

            steps.append({
                "title": app_title,
                "badge": "CALC 1 & 2 · APPLICATION",
                "description": app_desc,
                "highlights": [
                    {"label": "Interval", "latex": f"[{sp.latex(lower)},\\; {sp.latex(upper)}]"},
                    {"label": "Constructed Integrand", "latex": sp.latex(target_integrand)},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            try:
                rule_tree = integral_steps(target_integrand, v1)
                walk_manual_steps(rule_tree, v1, steps)
            except Exception:
                pass

            exact_val = sp.integrate(target_integrand, (v1, lower, upper))
            if isinstance(exact_val, sp.Integral):
                num_val = exact_val.evalf(12)
                result_latex = sp.latex(num_val)
                result_text = str(num_val)
                approx_str = str(round(float(num_val), 8))
            else:
                exact_simp = sp.simplify(exact_val)
                result_latex = sp.latex(exact_simp)
                result_text = str(exact_simp)
                try:
                    f_approx = float(exact_simp.evalf())
                    if math.isfinite(f_approx):
                        approx_str = f"{f_approx:.8g}"
                except Exception:
                    pass

            verified = True
            steps.append({
                "title": "Evaluate Application Integral",
                "badge": "FINAL GEOMETRIC MEASURE",
                "description": "Compute the exact symbolic value across the interval bounds.",
                "highlights": [{"label": "Exact Value", "latex": result_latex}],
                "before_latex": problem_latex,
                "formula_latex": f"{problem_latex} = {result_latex}",
            })

            plot_data = sample_1d_plot(integrand, v1, "definite", lower, upper, integrand_g=integrand_g)

        elif mode == "double":
            v2 = get_symbol(data.get("var2") or "y", local_dict)
            a = parse_math(data.get("a") or "0", local_dict)
            b = parse_math(data.get("b") or "1", local_dict)
            c = parse_math(data.get("c") or "0", local_dict)
            d = parse_math(data.get("d") or "1", local_dict)

            problem_latex = f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} \\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)}\\,d{sp.latex(v2)}"

            steps.append({
                "title": "Iterated Double Integral Setup (Fubini's Theorem)",
                "badge": "CALC 3 · MULTIVARIABLE",
                "description": f"Integrate from the inside out: first with respect to {sp.latex(v1)}, then with respect to {sp.latex(v2)}.",
                "highlights": [
                    {"label": f"Inner ({sp.latex(v1)})", "latex": f"[{sp.latex(a)},\\; {sp.latex(b)}]"},
                    {"label": f"Outer ({sp.latex(v2)})", "latex": f"[{sp.latex(c)},\\; {sp.latex(d)}]"},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            inner_res = sp.simplify(sp.integrate(integrand, (v1, a, b)))
            steps.append({
                "title": f"Step 1: Evaluate Inner Integral (d{sp.latex(v1)})",
                "badge": "CALC 3 · INNER INTEGRAL",
                "description": f"Treat {sp.latex(v2)} as a constant and integrate with respect to {sp.latex(v1)}.",
                "highlights": [{"label": "Inner Result", "latex": sp.latex(inner_res)}],
                "before_latex": f"\\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)}",
                "formula_latex": f"\\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)} = {sp.latex(inner_res)}",
            })

            outer_res = sp.simplify(sp.integrate(inner_res, (v2, c, d)))
            steps.append({
                "title": f"Step 2: Evaluate Outer Integral (d{sp.latex(v2)})",
                "badge": "CALC 3 · OUTER INTEGRAL",
                "description": f"Now integrate the resulting expression with respect to {sp.latex(v2)}.",
                "highlights": [{"label": "Final Volume / Value", "latex": sp.latex(outer_res)}],
                "before_latex": f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} \\left({sp.latex(inner_res)}\\right) d{sp.latex(v2)}",
                "formula_latex": f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} \\left({sp.latex(inner_res)}\\right) d{sp.latex(v2)} = {sp.latex(outer_res)}",
            })

            result_latex = sp.latex(outer_res)
            result_text = str(outer_res)
            verified = True
            try:
                f_approx = float(outer_res.evalf())
                if math.isfinite(f_approx):
                    approx_str = f"{f_approx:.8g}"
            except Exception:
                pass

        elif mode == "triple":
            v2 = get_symbol(data.get("var2") or "y", local_dict)
            v3 = get_symbol(data.get("var3") or "z", local_dict)
            a = parse_math(data.get("a") or "0", local_dict)
            b = parse_math(data.get("b") or "1", local_dict)
            c = parse_math(data.get("c") or "0", local_dict)
            d = parse_math(data.get("d") or "1", local_dict)
            e_lim = parse_math(data.get("e") or "0", local_dict)
            f_lim = parse_math(data.get("f") or "1", local_dict)

            problem_latex = (
                f"\\int_{{{sp.latex(e_lim)}}}^{{{sp.latex(f_lim)}}} "
                f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} "
                f"\\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} "
                f"{sp.latex(integrand)}\\,d{sp.latex(v1)}\\,d{sp.latex(v2)}\\,d{sp.latex(v3)}"
            )

            steps.append({
                "title": "Iterated Triple Integral Setup",
                "badge": "CALC 3 · 3D INTEGRATION",
                "description": f"Evaluate sequentially from innermost ({sp.latex(v1)}) to middle ({sp.latex(v2)}) to outermost ({sp.latex(v3)}).",
                "highlights": [
                    {"label": f"Inner ({sp.latex(v1)})", "latex": f"[{sp.latex(a)}, {sp.latex(b)}]"},
                    {"label": f"Middle ({sp.latex(v2)})", "latex": f"[{sp.latex(c)}, {sp.latex(d)}]"},
                    {"label": f"Outer ({sp.latex(v3)})", "latex": f"[{sp.latex(e_lim)}, {sp.latex(f_lim)}]"},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            res_1 = sp.simplify(sp.integrate(integrand, (v1, a, b)))
            steps.append({
                "title": f"Step 1: Innermost Integral (d{sp.latex(v1)})",
                "badge": "CALC 3 · PASS 1 OF 3",
                "description": f"Integrate with respect to {sp.latex(v1)} while holding {sp.latex(v2)} and {sp.latex(v3)} fixed.",
                "highlights": [{"label": f"After d{sp.latex(v1)}", "latex": sp.latex(res_1)}],
                "before_latex": f"\\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)}",
                "formula_latex": f"\\int_{{{sp.latex(a)}}}^{{{sp.latex(b)}}} {sp.latex(integrand)}\\,d{sp.latex(v1)} = {sp.latex(res_1)}",
            })

            res_2 = sp.simplify(sp.integrate(res_1, (v2, c, d)))
            steps.append({
                "title": f"Step 2: Middle Integral (d{sp.latex(v2)})",
                "badge": "CALC 3 · PASS 2 OF 3",
                "description": f"Integrate with respect to {sp.latex(v2)} while holding {sp.latex(v3)} fixed.",
                "highlights": [{"label": f"After d{sp.latex(v2)}", "latex": sp.latex(res_2)}],
                "before_latex": f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} \\left({sp.latex(res_1)}\\right) d{sp.latex(v2)}",
                "formula_latex": f"\\int_{{{sp.latex(c)}}}^{{{sp.latex(d)}}} \\left({sp.latex(res_1)}\\right) d{sp.latex(v2)} = {sp.latex(res_2)}",
            })

            res_3 = sp.simplify(sp.integrate(res_2, (v3, e_lim, f_lim)))
            steps.append({
                "title": f"Step 3: Outermost Integral (d{sp.latex(v3)})",
                "badge": "CALC 3 · PASS 3 OF 3",
                "description": f"Complete the triple integral by integrating with respect to {sp.latex(v3)}.",
                "highlights": [{"label": "Final Result", "latex": sp.latex(res_3)}],
                "before_latex": f"\\int_{{{sp.latex(e_lim)}}}^{{{sp.latex(f_lim)}}} \\left({sp.latex(res_2)}\\right) d{sp.latex(v3)}",
                "formula_latex": f"\\int_{{{sp.latex(e_lim)}}}^{{{sp.latex(f_lim)}}} \\left({sp.latex(res_2)}\\right) d{sp.latex(v3)} = {sp.latex(res_3)}",
            })

            result_latex = sp.latex(res_3)
            result_text = str(res_3)
            verified = True
            try:
                f_approx = float(res_3.evalf())
                if math.isfinite(f_approx):
                    approx_str = f"{f_approx:.8g}"
            except Exception:
                pass
        else:
            return jsonify({"ok": False, "error": "Unsupported integration mode."}), 400

        return jsonify({
            "ok": True,
            "mode": mode,
            "raw_expr": raw_expr,
            "problem_latex": problem_latex,
            "result_latex": result_latex,
            "result_text": result_text,
            "approx": approx_str,
            "convergence": convergence,
            "verified": verified,
            "steps": steps,
            "plot": plot_data,
        })

    except Exception as exc:
        return jsonify({
            "ok": False,
            "error": f"Integration error: {str(exc)}"
        }), 400


# ==============================================================================
# DIFFERENTIATION API ENDPOINT (CALC 1, 2 & 3)
# ==============================================================================

@app.route("/api/differentiate", methods=["POST"])
def api_differentiate():
    data = request.get_json(silent=True) or {}
    mode = (data.get("mode") or "first").strip().lower()
    raw_expr = data.get("expr") or ""

    local_dict = build_local_dict()

    try:
        v1 = get_symbol(data.get("var1") or "x", local_dict)
        steps = []
        verified = True
        approx_str = None
        extra_badge = None
        plot_data = None

        # ---------------------------------------------------
        # MODE 1: FIRST DERIVATIVE d/dx
        # ---------------------------------------------------
        if mode == "first":
            func_expr = parse_math(raw_expr, local_dict)
            problem_latex = f"\\frac{{d}}{{d{sp.latex(v1)}}}\\left[{sp.latex(func_expr)}\\right]"

            steps.append({
                "title": "Derivative Setup",
                "badge": "CALC 1 · FIRST DERIVATIVE",
                "description": f"Find the instantaneous rate of change of f({sp.latex(v1)}) with respect to {sp.latex(v1)}.",
                "highlights": [
                    {"label": f"Function f({sp.latex(v1)})", "latex": sp.latex(func_expr)},
                    {"label": "Operator", "latex": f"\\frac{{d}}{{d{sp.latex(v1)}}}"},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            walk_diff_steps(func_expr, v1, steps)

            deriv_simp = sp.simplify(sp.diff(func_expr, v1))
            steps.append({
                "title": "Simplified Final Derivative",
                "badge": "FINAL RESULT",
                "description": "Combine like terms and simplify the resulting derivative expression.",
                "highlights": [{"label": f"f'({sp.latex(v1)}) =", "latex": sp.latex(deriv_simp)}],
                "before_latex": problem_latex,
                "formula_latex": f"{problem_latex} = {sp.latex(deriv_simp)}",
            })

            result_latex = sp.latex(deriv_simp)
            result_text = str(deriv_simp)
            plot_data = sample_diff_plot(func_expr, deriv_simp, v1, is_tangent=False)

        # ---------------------------------------------------
        # MODE 2: HIGHER-ORDER DERIVATIVE d^n / dx^n
        # ---------------------------------------------------
        elif mode == "higher":
            func_expr = parse_math(raw_expr, local_dict)
            order = max(1, min(10, int(data.get("order") or 2)))
            problem_latex = f"\\frac{{d^{{{order}}}}}{{d{sp.latex(v1)}^{{{order}}}}}\\left[{sp.latex(func_expr)}\\right]"

            steps.append({
                "title": f"Order-{order} Derivative Setup",
                "badge": f"CALC 1 · ORDER {order}",
                "description": f"Differentiate f({sp.latex(v1)}) repeatedly {order} times with respect to {sp.latex(v1)}.",
                "highlights": [
                    {"label": "Order n =", "latex": str(order)},
                    {"label": "Initial f", "latex": sp.latex(func_expr)},
                ],
                "before_latex": problem_latex,
                "formula_latex": problem_latex,
            })

            curr = func_expr
            for k in range(1, order + 1):
                nxt = sp.simplify(sp.diff(curr, v1))
                prime_str = "'" * k if k <= 3 else f"^{{({k})}}"
                steps.append({
                    "title": f"Pass {k} of {order}: Compute f{prime_str}({sp.latex(v1)})",
                    "badge": f"DERIVATIVE PASS {k}",
                    "description": f"Differentiate the previous expression with respect to {sp.latex(v1)}.",
                    "highlights": [{"label": f"f{prime_str}({sp.latex(v1)})", "latex": sp.latex(nxt)}],
                    "before_latex": f"\\frac{{d}}{{d{sp.latex(v1)}}}\\left[{sp.latex(curr)}\\right]",
                    "formula_latex": f"f{prime_str}({sp.latex(v1)}) = {sp.latex(nxt)}",
                })
                curr = nxt

            result_latex = sp.latex(curr)
            result_text = str(curr)
            plot_data = sample_diff_plot(func_expr, curr, v1, is_tangent=False)

        # ---------------------------------------------------
        # MODE 3: PARTIAL DERIVATIVE (CALC 3)
        # ---------------------------------------------------
        elif mode == "partial":
            func_expr = parse_math(raw_expr, local_dict)
            partial_order = (data.get("partial_order") or "first").strip()
            v2 = get_symbol(data.get("var2") or "y", local_dict)
            other_vars = [str(s) for s in func_expr.free_symbols if s != v1]
            const_note = ", ".join(other_vars) if other_vars else "other variables"

            if partial_order == "mixed":
                problem_latex = f"\\frac{{\\partial^2}}{{\\partial {sp.latex(v2)} \\partial {sp.latex(v1)}}}\\left[{sp.latex(func_expr)}\\right]"
                first_p = sp.simplify(sp.diff(func_expr, v1))
                steps.append({
                    "title": f"Step 1: First Partial with Respect to {sp.latex(v1)}",
                    "badge": "CALC 3 · PARTIAL ∂/∂" + str(v1),
                    "description": f"Hold {sp.latex(v2)} (and any other variables) constant while differentiating with respect to {sp.latex(v1)}.",
                    "highlights": [{"label": f"∂f/∂{sp.latex(v1)}", "latex": sp.latex(first_p)}],
                    "before_latex": f"\\frac{{\\partial}}{{\\partial {sp.latex(v1)}}}\\left[{sp.latex(func_expr)}\\right]",
                    "formula_latex": f"\\frac{{\\partial f}}{{\\partial {sp.latex(v1)}}} = {sp.latex(first_p)}",
                })

                second_p = sp.simplify(sp.diff(first_p, v2))
                steps.append({
                    "title": f"Step 2: Mixed Partial with Respect to {sp.latex(v2)}",
                    "badge": "CALC 3 · MIXED PARTIAL",
                    "description": f"Now hold {sp.latex(v1)} constant and differentiate ∂f/∂{sp.latex(v1)} with respect to {sp.latex(v2)}.",
                    "highlights": [{"label": "Mixed Partial", "latex": sp.latex(second_p)}],
                    "before_latex": f"\\frac{{\\partial}}{{\\partial {sp.latex(v2)}}}\\left[{sp.latex(first_p)}\\right]",
                    "formula_latex": f"{problem_latex} = {sp.latex(second_p)}",
                })
                result_latex = sp.latex(second_p)
                result_text = str(second_p)
            else:
                problem_latex = f"\\frac{{\\partial}}{{\\partial {sp.latex(v1)}}}\\left[{sp.latex(func_expr)}\\right]"
                steps.append({
                    "title": f"Partial Differentiation Setup (Hold {const_note} Constant)",
                    "badge": "CALC 3 · PARTIAL DERIVATIVE",
                    "description": f"Treat {const_note} as fixed constants and differentiate only with respect to {sp.latex(v1)}.",
                    "highlights": [
                        {"label": "Active Variable", "latex": sp.latex(v1)},
                        {"label": "Held Constant", "latex": f"\\text{{{const_note}}}"},
                    ],
                    "before_latex": problem_latex,
                    "formula_latex": problem_latex,
                })
                walk_diff_steps(func_expr, v1, steps)
                res_p = sp.simplify(sp.diff(func_expr, v1))
                steps.append({
                    "title": "Final Partial Derivative",
                    "badge": "CALC 3 · RESULT",
                    "description": f"Simplified partial derivative with respect to {sp.latex(v1)}.",
                    "highlights": [{"label": f"∂f/∂{sp.latex(v1)}", "latex": sp.latex(res_p)}],
                    "before_latex": problem_latex,
                    "formula_latex": f"{problem_latex} = {sp.latex(res_p)}",
                })
                result_latex = sp.latex(res_p)
                result_text = str(res_p)

        # ---------------------------------------------------
        # MODE 4: IMPLICIT DIFFERENTIATION dy/dx
        # ---------------------------------------------------
        elif mode == "implicit":
            v_dep = get_symbol(data.get("var2") or "y", local_dict)
            if "=" in raw_expr:
                lhs_raw, rhs_raw = raw_expr.split("=", 1)
                lhs_expr = parse_math(lhs_raw, local_dict)
                rhs_expr = parse_math(rhs_raw, local_dict)
                F_expr = sp.simplify(lhs_expr - rhs_expr)
                eq_latex = f"{sp.latex(lhs_expr)} = {sp.latex(rhs_expr)}"
            else:
                F_expr = parse_math(raw_expr, local_dict)
                eq_latex = f"{sp.latex(F_expr)} = 0"

            problem_latex = f"\\frac{{d{sp.latex(v_dep)}}}{{d{sp.latex(v1)}}} \\quad \\text{{for}} \\quad {eq_latex}"
            Fx = sp.simplify(sp.diff(F_expr, v1))
            Fy = sp.simplify(sp.diff(F_expr, v_dep))
            if Fy == 0:
                return jsonify({"ok": False, "error": f"∂F/∂{v_dep} = 0, so d{v_dep}/d{v1} is undefined."}), 400

            dydx = sp.simplify(-Fx / Fy)

            steps.append({
                "title": "Implicit Function Form F(x, y) = 0",
                "badge": "CALC 1 · IMPLICIT DIFF",
                "description": f"Move all terms to one side to define F({sp.latex(v1)}, {sp.latex(v_dep)}) = 0.",
                "highlights": [{"label": "F =", "latex": sp.latex(F_expr)}],
                "before_latex": eq_latex,
                "formula_latex": f"F({sp.latex(v1)}, {sp.latex(v_dep)}) = {sp.latex(F_expr)} = 0",
            })

            steps.append({
                "title": "Compute Partial Derivatives ∂F/∂x and ∂F/∂y",
                "badge": "CHAIN RULE COMPONENTS",
                "description": f"Differentiate F with respect to {sp.latex(v1)} and {sp.latex(v_dep)} separately.",
                "highlights": [
                    {"label": f"∂F/∂{sp.latex(v1)} =", "latex": sp.latex(Fx)},
                    {"label": f"∂F/∂{sp.latex(v_dep)} =", "latex": sp.latex(Fy)},
                ],
                "before_latex": f"-\\frac{{\\partial F / \\partial {sp.latex(v1)}}}{{\\partial F / \\partial {sp.latex(v_dep)}}}",
                "formula_latex": f"\\frac{{d{sp.latex(v_dep)}}}{{d{sp.latex(v1)}}} = -\\frac{{{sp.latex(Fx)}}}{{{sp.latex(Fy)}}}",
            })

            steps.append({
                "title": "Solve Algebraically for dy/dx",
                "badge": "FINAL IMPLICIT SLOPE",
                "description": "Simplify the ratio to obtain the explicit slope formula.",
                "highlights": [{"label": f"d{sp.latex(v_dep)}/d{sp.latex(v1)} =", "latex": sp.latex(dydx)}],
                "before_latex": f"-\\frac{{{sp.latex(Fx)}}}{{{sp.latex(Fy)}}}",
                "formula_latex": f"\\frac{{d{sp.latex(v_dep)}}}{{d{sp.latex(v1)}}} = {sp.latex(dydx)}",
            })

            result_latex = sp.latex(dydx)
            result_text = str(dydx)

        # ---------------------------------------------------
        # MODE 5 & 6: EVALUATE AT POINT / TANGENT & NORMAL LINES
        # ---------------------------------------------------
        elif mode in ("evaluate", "tangent_normal"):
            func_expr = parse_math(raw_expr, local_dict)
            pt_expr = parse_math(data.get("point_a") or "1", local_dict)
            deriv_expr = sp.simplify(sp.diff(func_expr, v1))

            fa_val = sp.simplify(func_expr.subs(v1, pt_expr))
            slope_val = sp.simplify(deriv_expr.subs(v1, pt_expr))
            tangent_eq = sp.simplify(fa_val + slope_val * (v1 - pt_expr))

            problem_latex = f"f'\\left({sp.latex(pt_expr)}\\right) \\quad \\text{{where}} \\quad f({sp.latex(v1)}) = {sp.latex(func_expr)}"

            steps.append({
                "title": "Step 1: Find Symbolic Derivative f'(x)",
                "badge": "DIFFERENTIATE",
                "description": f"First differentiate f({sp.latex(v1)}) with respect to {sp.latex(v1)}.",
                "highlights": [{"label": f"f'({sp.latex(v1)}) =", "latex": sp.latex(deriv_expr)}],
                "before_latex": f"\\frac{{d}}{{d{sp.latex(v1)}}}\\left[{sp.latex(func_expr)}\\right]",
                "formula_latex": f"f'({sp.latex(v1)}) = {sp.latex(deriv_expr)}",
            })

            steps.append({
                "title": f"Step 2: Evaluate Point ({sp.latex(pt_expr)}, f({sp.latex(pt_expr)})) & Slope",
                "badge": "INSTANTANEOUS SLOPE",
                "description": f"Substitute {sp.latex(v1)} = {sp.latex(pt_expr)} into both f({sp.latex(v1)}) and f'({sp.latex(v1)}).",
                "highlights": [
                    {"label": f"f({sp.latex(pt_expr)}) =", "latex": sp.latex(fa_val)},
                    {"label": f"Slope m = f'({sp.latex(pt_expr)}) =", "latex": sp.latex(slope_val)},
                ],
                "before_latex": f"f'({sp.latex(pt_expr)})",
                "formula_latex": f"m = f'({sp.latex(pt_expr)}) = {sp.latex(slope_val)}",
            })

            steps.append({
                "title": "Step 3: Construct Tangent Line Equation",
                "badge": "TANGENT LINE y = f(a) + f'(a)(x − a)",
                "description": "Use point-slope form y − y₁ = m(x − x₁) at the point of tangency.",
                "highlights": [{"label": "Tangent Line", "latex": f"y = {sp.latex(tangent_eq)}"}],
                "before_latex": f"y = {sp.latex(fa_val)} + ({sp.latex(slope_val)})({sp.latex(v1)} - {sp.latex(pt_expr)})",
                "formula_latex": f"y_{{\\text{{tan}}}} = {sp.latex(tangent_eq)}",
            })

            if mode == "tangent_normal":
                if slope_val != 0:
                    normal_slope = sp.simplify(-1 / slope_val)
                    normal_eq = sp.simplify(fa_val + normal_slope * (v1 - pt_expr))
                    normal_lx = f"y_{{\\text{{norm}}}} = {sp.latex(normal_eq)}"
                else:
                    normal_lx = f"{sp.latex(v1)} = {sp.latex(pt_expr)} \\text{{ (Vertical Line)}}"

                steps.append({
                    "title": "Step 4: Construct Normal Line (Perpendicular)",
                    "badge": "NORMAL LINE m_⊥ = −1/m",
                    "description": "The normal line is perpendicular to the tangent line with negative reciprocal slope.",
                    "highlights": [{"label": "Normal Line", "latex": normal_lx}],
                    "before_latex": f"m_{{\\perp}} = -\\frac{{1}}{{{sp.latex(slope_val)}}}",
                    "formula_latex": normal_lx,
                })
                result_latex = f"y_{{\\text{{tan}}}} = {sp.latex(tangent_eq)} \\;,\\quad {normal_lx}"
                result_text = f"Tangent: y = {tangent_eq} | Normal: {normal_lx}"
            else:
                result_latex = f"f'({sp.latex(pt_expr)}) = {sp.latex(slope_val)} \\quad (y_{{\\text{{tan}}}} = {sp.latex(tangent_eq)})"
                result_text = f"f'({pt_expr}) = {slope_val} | Tangent: y = {tangent_eq}"

            try:
                f_slp = float(slope_val.evalf())
                if math.isfinite(f_slp):
                    approx_str = f"Slope m ≈ {f_slp:.8g}"
            except Exception:
                pass

            try:
                pa_f = float(pt_expr.evalf())
                fa_f = float(fa_val.evalf())
                plot_data = sample_diff_plot(func_expr, tangent_eq, v1, point_a=pa_f, point_fa=fa_f, is_tangent=True)
            except Exception:
                plot_data = sample_diff_plot(func_expr, tangent_eq, v1, is_tangent=True)

        # ---------------------------------------------------
        # MODE 7: CRITICAL POINTS & EXTREMA (SECOND DERIVATIVE TEST)
        # ---------------------------------------------------
        elif mode == "critical_points":
            func_expr = parse_math(raw_expr, local_dict)
            f1 = sp.simplify(sp.diff(func_expr, v1))
            f2 = sp.simplify(sp.diff(f1, v1))
            problem_latex = f"\\text{{Extrema of }} f({sp.latex(v1)}) = {sp.latex(func_expr)}"

            steps.append({
                "title": "Step 1: Compute First & Second Derivatives",
                "badge": "CALC 1 · EXTREMA ANALYSIS",
                "description": "Find f'(x) to locate stationary points and f''(x) to classify concavity.",
                "highlights": [
                    {"label": "f'(x) =", "latex": sp.latex(f1)},
                    {"label": "f''(x) =", "latex": sp.latex(f2)},
                ],
                "before_latex": f"f({sp.latex(v1)}) = {sp.latex(func_expr)}",
                "formula_latex": f"f'({sp.latex(v1)}) = {sp.latex(f1)} = 0",
            })

            crits = sp.solve(sp.Eq(f1, 0), v1)
            real_crits = [c for c in crits if c.is_real is not False]

            if not real_crits:
                result_latex = "\\text{No real stationary points } (f'(x) \\neq 0)"
                result_text = "No real critical points"
                extra_badge = "Monotonic"
            else:
                classifications = []
                for cp in real_crits[:5]:
                    y_cp = sp.simplify(func_expr.subs(v1, cp))
                    conc = sp.simplify(f2.subs(v1, cp))
                    if conc.is_positive:
                        kind = "Local Min"
                    elif conc.is_negative:
                        kind = "Local Max"
                    else:
                        kind = "Inflection / Test Inconclusive"
                    classifications.append(f"({sp.latex(cp)},\\, {sp.latex(y_cp)}) \\; [\\text{{{kind}}}]")

                steps.append({
                    "title": "Step 2: Apply Second Derivative Test",
                    "badge": "CONCAVITY CLASSIFICATION",
                    "description": "Evaluate f''(c) at each critical point: f''(c) > 0 implies Local Min; f''(c) < 0 implies Local Max.",
                    "highlights": [{"label": "Critical x-values", "latex": ",\\; ".join([sp.latex(c) for c in real_crits[:5]])}],
                    "before_latex": f"f'({sp.latex(v1)}) = 0",
                    "formula_latex": " \\;,\\quad ".join(classifications),
                })

                result_latex = " \\;,\\quad ".join(classifications)
                result_text = "; ".join([f"x={c}" for c in real_crits[:5]])
                extra_badge = f"{len(real_crits)} Critical Point(s)"

            plot_data = sample_diff_plot(func_expr, f1, v1, is_tangent=False)

        # ---------------------------------------------------
        # MODE 8: GRADIENT VECTOR ∇f (CALC 3)
        # ---------------------------------------------------
        elif mode == "gradient":
            func_expr = parse_math(raw_expr, local_dict)
            x_sym, y_sym, z_sym = local_dict["x"], local_dict["y"], local_dict["z"]
            vars_used = [v for v in (x_sym, y_sym, z_sym) if func_expr.has(v)]
            if not vars_used:
                vars_used = [x_sym, y_sym]

            partials = [sp.simplify(sp.diff(func_expr, v)) for v in vars_used]
            mag = sp.simplify(sp.sqrt(sum(p**2 for p in partials)))
            problem_latex = f"\\nabla f \\quad \\text{{for}} \\quad f({', '.join(str(v) for v in vars_used)}) = {sp.latex(func_expr)}"

            steps.append({
                "title": "Compute Partial Derivatives for Each Coordinate",
                "badge": "CALC 3 · GRADIENT VECTOR",
                "description": "The gradient vector collects all first-order partial derivatives and points in the direction of steepest ascent.",
                "highlights": [
                    {"label": f"∂f/∂{sp.latex(v)}", "latex": sp.latex(p)}
                    for v, p in zip(vars_used, partials)
                ],
                "before_latex": problem_latex,
                "formula_latex": f"\\nabla f = \\left\\langle {', '.join(sp.latex(p) for p in partials)} \\right\\rangle",
            })

            steps.append({
                "title": "Compute Gradient Magnitude ‖∇f‖",
                "badge": "RATE OF STEEPEST ASCENT",
                "description": "Take the Euclidean norm of the gradient vector.",
                "highlights": [{"label": "‖∇f‖ =", "latex": sp.latex(mag)}],
                "before_latex": f"\\|\\nabla f\\|",
                "formula_latex": f"\\|\\nabla f\\| = {sp.latex(mag)}",
            })

            result_latex = f"\\nabla f = \\left\\langle {', '.join(sp.latex(p) for p in partials)} \\right\\rangle"
            result_text = f"grad(f) = <{', '.join(str(p) for p in partials)}>"

        # ---------------------------------------------------
        # MODE 9: DIRECTIONAL DERIVATIVE D_u f (CALC 3)
        # ---------------------------------------------------
        elif mode == "directional":
            func_expr = parse_math(raw_expr, local_dict)
            x_sym, y_sym, z_sym = local_dict["x"], local_dict["y"], local_dict["z"]
            has_z = func_expr.has(z_sym)
            vars_used = [x_sym, y_sym, z_sym] if has_z else [x_sym, y_sym]

            pt_parts = [p.strip() for p in (data.get("dir_point") or "1, 1, 0").split(",")]
            vec_parts = [v.strip() for v in (data.get("dir_vec") or "3, 4, 0").split(",")]

            pt_vals = [parse_math(pt_parts[i] if i < len(pt_parts) and pt_parts[i] else "0", local_dict) for i in range(len(vars_used))]
            vec_vals = [parse_math(vec_parts[i] if i < len(vec_parts) and vec_parts[i] else ("1" if i == 0 else "0"), local_dict) for i in range(len(vars_used))]

            vec_norm = sp.simplify(sp.sqrt(sum(c**2 for c in vec_vals)))
            if vec_norm == 0:
                return jsonify({"ok": False, "error": "Direction vector v cannot be the zero vector."}), 400
            u_vec = [sp.simplify(c / vec_norm) for c in vec_vals]

            subs_map = dict(zip(vars_used, pt_vals))
            grad_at_p = [sp.simplify(sp.diff(func_expr, v).subs(subs_map)) for v in vars_used]
            dir_deriv = sp.simplify(sum(g * u for g, u in zip(grad_at_p, u_vec)))

            problem_latex = f"D_{{\\mathbf{{u}}}} f({', '.join(sp.latex(p) for p in pt_vals)})"

            steps.append({
                "title": "Step 1: Normalize Direction Vector to Unit Vector u",
                "badge": "CALC 3 · UNIT VECTOR",
                "description": "Divide the direction vector v by its magnitude ‖v‖ so that ‖u‖ = 1.",
                "highlights": [
                    {"label": "‖v‖ =", "latex": sp.latex(vec_norm)},
                    {"label": "Unit u =", "latex": f"\\left\\langle {', '.join(sp.latex(u) for u in u_vec)} \\right\\rangle"},
                ],
                "before_latex": f"\\mathbf{{u}} = \\frac{{\\mathbf{{v}}}}{{\\|\\mathbf{{v}}\\|}}",
                "formula_latex": f"\\mathbf{{u}} = \\left\\langle {', '.join(sp.latex(u) for u in u_vec)} \\right\\rangle",
            })

            steps.append({
                "title": "Step 2: Evaluate Gradient ∇f at Point P and Take Dot Product",
                "badge": "D_u f = ∇f(P) · u",
                "description": "Evaluate the partial derivatives at P and compute the dot product with unit vector u.",
                "highlights": [
                    {"label": "∇f(P) =", "latex": f"\\left\\langle {', '.join(sp.latex(g) for g in grad_at_p)} \\right\\rangle"},
                    {"label": "D_u f =", "latex": sp.latex(dir_deriv)},
                ],
                "before_latex": f"\\nabla f(P) \\cdot \\mathbf{{u}}",
                "formula_latex": f"D_{{\\mathbf{{u}}}} f = {sp.latex(dir_deriv)}",
            })

            result_latex = sp.latex(dir_deriv)
            result_text = str(dir_deriv)
            try:
                f_approx = float(dir_deriv.evalf())
                if math.isfinite(f_approx):
                    approx_str = f"{f_approx:.8g}"
            except Exception:
                pass

        # ---------------------------------------------------
        # MODE 10: TAYLOR POLYNOMIAL EXPANSION (CALC 2)
        # ---------------------------------------------------
        elif mode == "taylor":
            func_expr = parse_math(raw_expr, local_dict)
            pt_a = parse_math(data.get("point_a") or "0", local_dict)
            order = max(1, min(8, int(data.get("order") or 4)))

            problem_latex = f"T_{{{order}}}({sp.latex(v1)}) \\quad \\text{{around }} {sp.latex(v1)} = {sp.latex(pt_a)}"
            taylor_poly = sp.series(func_expr, v1, pt_a, order + 1).removeO()

            terms_list = []
            curr_d = func_expr
            for k in range(order + 1):
                c_k = sp.simplify(curr_d.subs(v1, pt_a) / sp.factorial(k))
                if c_k != 0:
                    terms_list.append(f"{sp.latex(c_k)}({sp.latex(v1)} - {sp.latex(pt_a)})^{k}" if pt_a != 0 else f"{sp.latex(c_k)}{sp.latex(v1)}^{k}")
                curr_d = sp.diff(curr_d, v1)

            steps.append({
                "title": f"Compute Taylor Coefficients f⁽ᵏ⁾({sp.latex(pt_a)}) / k!",
                "badge": f"CALC 2 · DEGREE {order} TAYLOR",
                "description": f"Evaluate derivatives up to order {order} at center a = {sp.latex(pt_a)} and divide by k!.",
                "highlights": [{"label": "Center a =", "latex": sp.latex(pt_a)}],
                "before_latex": f"\\sum_{{k=0}}^{{{order}}} \\frac{{f^{{(k)}}({sp.latex(pt_a)})}}{{k!}}({sp.latex(v1)} - {sp.latex(pt_a)})^k",
                "formula_latex": f"T_{{{order}}}({sp.latex(v1)}) = {sp.latex(taylor_poly)}",
            })

            result_latex = sp.latex(taylor_poly)
            result_text = str(taylor_poly)
            plot_data = sample_diff_plot(func_expr, taylor_poly, v1, is_tangent=False)

        else:
            return jsonify({"ok": False, "error": "Unsupported differentiation mode."}), 400

        return jsonify({
            "ok": True,
            "mode": mode,
            "raw_expr": raw_expr,
            "problem_latex": problem_latex,
            "result_latex": result_latex,
            "result_text": result_text,
            "approx": approx_str,
            "extra_badge": extra_badge,
            "verified": verified,
            "steps": steps,
            "plot": plot_data,
        })

    except Exception as exc:
        return jsonify({
            "ok": False,
            "error": f"Differentiation error: {str(exc)}"
        }), 400


@app.route("/calculator/geogebra")
def geogebra_studio():
    return render_template(
        "tool_placeholder.html",
        tool_name="GeoGebra Studio",
        tool_badge="2D & 3D GRAPHING",
        tool_desc="Full interactive 2D & 3D geometric engine powered by GeoGebra API — coming next in Phase 2."
    )



# ==============================================================================
# OMNIBOT AI AGENT ENDPOINT (GEMINI + SYMPY VERIFIER + TOOL CONTROLLER)
# ==============================================================================
import os
import re
import json
import urllib.request
import urllib.error


def _sympy_compute_verified(op: str, raw_expr: str, var_name: str = "x", a_str: str = "", b_str: str = ""):
    """Run exact SymPy symbolic verification so the AI never hallucinates math."""
    if not raw_expr or op in ("", "none", None):
        return None
    local_dict = build_local_dict()
    try:
        expr = parse_math(raw_expr, local_dict)
        v = get_symbol(var_name or "x", local_dict)
        op = op.strip().lower()

        if op == "integrate":
            if a_str and b_str:
                lo = parse_math(a_str, local_dict)
                hi = parse_math(b_str, local_dict)
                res = sp.simplify(sp.integrate(expr, (v, lo, hi)))
                return f"\\int_{{{sp.latex(lo)}}}^{{{sp.latex(hi)}}} {sp.latex(expr)}\\,d{sp.latex(v)} = {sp.latex(res)}"
            res = sp.simplify(sp.integrate(expr, v))
            return f"\\int {sp.latex(expr)}\\,d{sp.latex(v)} = {sp.latex(res)} + C"

        if op == "diff":
            res = sp.simplify(sp.diff(expr, v))
            return f"\\frac{{d}}{{d{sp.latex(v)}}}\\left[{sp.latex(expr)}\\right] = {sp.latex(res)}"

        if op == "tangent":
            pt_val = parse_math(a_str or "0", local_dict)
            slope = sp.simplify(sp.diff(expr, v).subs(v, pt_val))
            y0 = sp.simplify(expr.subs(v, pt_val))
            tan_line = sp.simplify(y0 + slope * (v - pt_val))
            return f"y = {sp.latex(tan_line)} \\quad (\\text{{slope }} m = {sp.latex(slope)} \\text{{ at }} {sp.latex(v)}={sp.latex(pt_val)})"

        if op == "solve":
            if "=" in raw_expr:
                lhs, rhs = raw_expr.split("=", 1)
                eq = sp.Eq(parse_math(lhs, local_dict), parse_math(rhs, local_dict))
                sols = sp.solve(eq, v)
            else:
                sols = sp.solve(expr, v)
            return f"{sp.latex(v)} \\in \\left\\{{ {', '.join(sp.latex(s) for s in sols)} \\right\\}}"

        if op == "simplify":
            res = sp.simplify(expr)
            return f"{sp.latex(expr)} = {sp.latex(res)}"
    except Exception:
        return None
    return None


def _offline_sympy_agent(message: str, tutor_mode: bool, page_ctx: dict):
    """Smart keyless fallback powered directly by SymPy and the OmniMath tool router."""
    msg = message.strip()
    low = msg.lower()

    is_3d = any(k in low for k in ["3d", "surface", "trace", "traces", "ellipsoid", "paraboloid", "hyperboloid", "solid"])
    is_plot = any(k in low for k in ["plot", "graph", "draw", "geogebra", "curve"]) or is_3d
    is_int = any(k in low for k in ["integrat", "antiderivative", "area under"])
    is_diff = any(k in low for k in ["differentiat", "deriv", "tangent", "slope"])
    is_solve = any(k in low for k in ["solve", "simplify", "factor"])

    # Strip English filler words while keeping the entire math equation intact (including numbers after '=')
    cleaned = re.sub(
        r"(?i)\b(please|can you|could you|help me|plot|graph|draw|sketch|show|visualize|find|compute|calculate|evaluate|integrate|differentiate|solve|simplify|factor|the|tangent|line|to|of|for|surface|curve|equation|function|in\s*3d|in\s*2d|3d|2d|geogebra)\b",
        " ",
        msg
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" :;,.")
    candidate = cleaned if any(ch in cleaned for ch in "^*/+-=xyzXYZ") else ""

    if not candidate and page_ctx.get("current_expr"):
        if any(w in low for w in ["this", "current", "explain", "step"]):
            candidate = page_ctx["current_expr"]

    # 1. GeoGebra 2D/3D Action
    if is_plot and candidate:
        dim = "3d" if (is_3d or "z" in candidate.lower()) else "2d"
        detail = (
            "You can rotate the surface 360 degrees, inspect the xy, xz, and yz traces, or slice it with the Cross-Section Slicer."
            if dim == "3d"
            else "You can zoom and pan across the curve in the 2D coordinate plane."
        )
        reply = (
            f"Got it! Opening **GeoGebra {dim.upper()} Studio** now and plotting:\n\n"
            f"$$ {candidate} $$\n\n"
            f"{detail}"
        )
        return {
            "ok": True,
            "engine": "SymPy + Studio Router",
            "reply": reply,
            "action": {"type": "navigate_tool", "tool": "geogebra", "mode": dim, "expr": candidate}
        }

    # 2. Integration Action
    if is_int and candidate:
        bounds = re.findall(r"(?:from)\s*([^\s]+)\s*(?:to)\s*([^\s]+)", low)
        a_val, b_val = (bounds[0][0], bounds[0][1]) if bounds else ("", "")
        clean_expr = re.sub(r"(?i)\bfrom\b.*$", "", candidate).strip()
        verified_lx = _sympy_compute_verified("integrate", clean_expr, "x", a_val, b_val)

        if tutor_mode:
            reply = (
                f"Let's work through this step by step before revealing the final answer!\n\n"
                f"Look at the integrand: $${clean_expr}$$\n"
                f"Which integration technique should we start with here? (Power Rule, u-Substitution, or Integration by Parts?)"
            )
        else:
            reply = f"Computed the exact symbolic integral using **SymPy**:\n\n$${verified_lx or clean_expr}$$"

        return {
            "ok": True,
            "engine": "SymPy Verifier",
            "reply": reply,
            "action": {
                "type": "navigate_tool",
                "tool": "integration",
                "mode": "definite" if (a_val and b_val) else "indefinite",
                "expr": clean_expr,
                "a": a_val,
                "b": b_val
            }
        }

    # 3. Differentiation / Tangent Action
    if is_diff and candidate:
        is_tan = "tangent" in low
        pt_m = re.search(r"(?i)\bat\s*x?\s*=?\s*([+-]?\d+(?:\.\d+)?)", candidate)
        pt_val = pt_m.group(1) if pt_m else ""
        clean_expr = re.sub(r"(?i)\bat\b.*$", "", candidate).strip()
        op_name = "tangent" if is_tan else "diff"
        verified_lx = _sympy_compute_verified(op_name, clean_expr, "x", pt_val)

        if tutor_mode:
            reply = (
                f"Great! Before computing the final derivative of $${clean_expr}$$:\n\n"
                f"Which differentiation rule applies first here? (Power Rule, Product Rule, or Chain Rule?)"
            )
        else:
            reply = f"Here is the exact symbolic result from **SymPy**:\n\n$${verified_lx or clean_expr}$$"

        return {
            "ok": True,
            "engine": "SymPy Verifier",
            "reply": reply,
            "action": {
                "type": "navigate_tool",
                "tool": "differentiation",
                "mode": "tangent" if is_tan else "first",
                "expr": clean_expr,
                "point": pt_val
            }
        }

    # 4. General SymPy Solve / Simplify
    if (is_solve or any(ch in msg for ch in "^*/+-=")) and candidate:
        op = "solve" if "=" in candidate else "simplify"
        verified_lx = _sympy_compute_verified(op, candidate, "x")
        if verified_lx:
            return {
                "ok": True,
                "engine": "SymPy Verifier",
                "reply": f"Exact symbolic result:\n\n$${verified_lx}$$",
                "action": {"type": "none"}
            }

    # 5. Helpful Guided Response
    ctx_note = (
        f"\n\nI see you are currently working on: `{page_ctx['current_expr']}` — let me know if you want to solve, differentiate, integrate, or plot it!"
        if page_ctx.get("current_expr")
        else ""
    )
    return {
        "ok": True,
        "engine": "OmniBot Core",
        "reply": (
            "Welcome to **OmniBot AI Agent**! You can ask me to:\n"
            "• **Plot 2D / 3D:** e.g. *\"Plot x^2/9 + y^2/4 + z^2/16 = 1 in 3D\"*\n"
            "• **Step-by-Step Integration:** e.g. *\"Integrate x * sin(x)\"*\n"
            "• **Derivatives & Tangents:** e.g. *\"Find the tangent line to x^3 - 3*x at x = 2\"*\n"
            "• **Add a Gemini API Key** via the gear icon above for full conceptual explanations!"
            + ctx_note
        ),
        "action": {"type": "none"}
    }


import ssl
import urllib.error


@app.route("/api/chat", methods=["POST"])
def api_chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify({"ok": False, "error": "Empty message."}), 400

    tutor_mode = bool(data.get("tutor_mode", False))
    history = data.get("history") or []
    page_ctx = data.get("page_context") or {}
    api_key = (data.get("api_key") or os.environ.get("GEMINI_API_KEY") or "").strip()

    if not api_key:
        return jsonify(_offline_sympy_agent(message, tutor_mode, page_ctx))

    system_prompt = (
        "You are OmniBot, the intelligent mathematical AI agent inside OmniMath Studio "
        "(which has 4 tools: 'basic', 'integration', 'differentiation', 'geogebra'). "
        "Understand both English and Arabic user requests, and reply in clear, concise language matching the user's language with LaTeX ($...$ or $$...$$). "
        + (
            "TUTOR MODE IS ON (like CS50 Duck): Do NOT give away the final answer immediately. Ask one guiding Socratic question to help the student discover the next step."
            if tutor_mode else
            "SOLVER MODE IS ON: Give clear, accurate explanations and final answers."
        )
        + f"\nCurrent Page Context: {json.dumps(page_ctx, ensure_ascii=False)}\n"
        "You MUST respond ONLY with a valid JSON object matching this exact schema:\n"
        "{\n"
        '  "reply": "string (Markdown + LaTeX)",\n'
        '  "sympy_verify": {"op": "integrate|diff|tangent|solve|simplify|none", "expr": "sympy syntax string", "var": "x", "a": "", "b": ""},\n'
        '  "action": {"type": "none|navigate_tool", "tool": "basic|integration|differentiation|geogebra", "mode": "indefinite|definite|first|tangent|2d|3d", "expr": "math equation in standard x,y,z syntax", "a": "", "b": "", "point": ""}\n'
        "}\n"
        "Only set action.type='navigate_tool' when the user asks to open, plot, graph, draw, integrate, or differentiate in one of the studio tools."
    )

    contents = []
    for turn in history[-8:]:
        role = "user" if turn.get("role") == "user" else "model"
        txt = str(turn.get("text") or "").strip()
        if txt:
            contents.append({"role": role, "parts": [{"text": txt}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json"
        }
    }

    ssl_ctx = ssl._create_unverified_context()
    models_to_try = ["gemini-3.5-flash-lite", "gemini-3.5-flash"]
    last_error_reason = "Unknown error"

    for model_name in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        try:
            with urllib.request.urlopen(req, timeout=22, context=ssl_ctx) as resp:
                raw_body = json.loads(resp.read().decode("utf-8"))
                text_out = raw_body["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(text_out)

                reply = parsed.get("reply") or "Done!"
                sv = parsed.get("sympy_verify") or {}
                if sv.get("op") and sv.get("op") != "none" and sv.get("expr"):
                    verified_lx = _sympy_compute_verified(
                        sv.get("op"), sv.get("expr"), sv.get("var", "x"), sv.get("a", ""), sv.get("b", "")
                    )
                    if verified_lx and not tutor_mode:
                        reply += f"\n\n**SymPy Verified:**\n$${verified_lx}$$"

                return jsonify({
                    "ok": True,
                    "engine": f"{model_name} + SymPy",
                    "reply": reply,
                    "action": parsed.get("action") or {"type": "none"}
                })

        except urllib.error.HTTPError as he:
            try:
                err_json = json.loads(he.read().decode("utf-8"))
                last_error_reason = err_json.get("error", {}).get("message", f"HTTP {he.code}")
            except Exception:
                last_error_reason = f"HTTP {he.code}"
        except Exception as e:
            last_error_reason = str(e)

    fallback = _offline_sympy_agent(message, tutor_mode, page_ctx)
    fallback["reply"] = f"*(Gemini Note: {last_error_reason} — using local SymPy engine)*\n\n" + fallback["reply"]
    return jsonify(fallback)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)