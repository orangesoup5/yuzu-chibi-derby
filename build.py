#!/usr/bin/env python3
"""Zero-dependency single-file builder & static verifier for Yuzu Chibi Derby (M1+).

Usage:
    python build.py           # Assemble src/ -> index.html and run static checks
    python build.py --check   # Verify byte-for-byte match + static checks
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SHELL_PATH = SRC / "shell.html"
OUT_PATH = ROOT / "index.html"
DEFAULT_PACK_JSON = ROOT / "assets" / "default_pack.json"
DEFAULT_PACK_JS = ROOT / "assets" / "default_pack.js"

INJECT_RE = re.compile(r"^[ \t]*(?:/\*|<!--)\s*@INJECT:([^\s]+)\s*(?:\*/|-->)\r?\n?", re.MULTILINE)


def assemble() -> str:
    shell = SHELL_PATH.read_text(encoding="utf-8")
    missing: list[str] = []

    def _replace(match: re.Match[str]) -> str:
        rel = match.group(1)
        target = SRC / rel
        if not target.is_file():
            missing.append(rel)
            return match.group(0)
        return target.read_text(encoding="utf-8")

    output = INJECT_RE.sub(_replace, shell)
    if missing:
        raise FileNotFoundError(f"Missing src partial(s): {', '.join(missing)}")
    return output


def check_js_balance(src: str) -> None:
    i, n = 0, len(src)
    stack: list[tuple[str, int]] = []
    pairs = {"{": "}", "(": ")", "[": "]"}
    closing = set("})]")
    prev_tok = "op"
    tpl_depths: list[int] = []

    while i < n:
        c = src[i]
        if c in " \t\r\n":
            i += 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            i += 2
            while i < n and src[i] != "\n":
                i += 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            i += 2
            while i + 1 < n and not (src[i] == "*" and src[i + 1] == "/"):
                i += 1
            i += 2
            continue
        if c in ("'", '"'):
            q = c
            start_i = i
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                if src[i] == "\n":
                    raise AssertionError(f"Unterminated string near offset {start_i}")
                i += 1
            prev_tok = "val"
            continue
        if c == "`":
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == "`":
                    i += 1
                    break
                if src[i] == "$" and i + 1 < n and src[i + 1] == "{":
                    stack.append(("tpl{", i))
                    tpl_depths.append(len(stack))
                    i += 2
                    prev_tok = "op"
                    break
                i += 1
            else:
                raise AssertionError("Unterminated template literal")
            if not tpl_depths or stack[-1][0] != "tpl{":
                prev_tok = "val"
            continue
        if c == "}" and tpl_depths and len(stack) == tpl_depths[-1]:
            stack.pop()
            tpl_depths.pop()
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == "`":
                    i += 1
                    prev_tok = "val"
                    break
                if src[i] == "$" and i + 1 < n and src[i + 1] == "{":
                    stack.append(("tpl{", i))
                    tpl_depths.append(len(stack))
                    i += 2
                    prev_tok = "op"
                    break
                i += 1
            continue
        if c == "/" and prev_tok == "op":
            i += 1
            in_cls = False
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == "[":
                    in_cls = True
                elif src[i] == "]":
                    in_cls = False
                elif src[i] == "/" and not in_cls:
                    i += 1
                    while i < n and src[i].isalpha():
                        i += 1
                    break
                i += 1
            prev_tok = "val"
            continue
        if c in pairs:
            stack.append((c, i))
            prev_tok = "op"
            i += 1
            continue
        if c in closing:
            assert stack, f"Unmatched closing {c!r} at offset {i}"
            top, pos = stack.pop()
            assert pairs.get(top) == c, f"Mismatched {top!r} (at {pos}) and {c!r} (at {i})"
            prev_tok = "val" if c in (")", "]") else "op"
            i += 1
            continue
        if c.isalnum() or c in "_$":
            start = i
            while i < n and (src[i].isalnum() or src[i] in "_$"):
                i += 1
            word = src[start:i]
            prev_tok = (
                "op"
                if word
                in {
                    "return", "typeof", "instanceof", "in", "of", "void",
                    "delete", "throw", "new", "case", "yield", "await", "else",
                }
                else "val"
            )
            continue
        prev_tok = "op"
        i += 1
    assert not stack, f"Unclosed brackets remaining: {stack[:5]}"


def run_static_checks(html_text: str) -> None:
    urls = [
        u
        for u in re.findall(r"https?://[^\s\"'<>)]+", html_text)
        if not u.startswith("http://www.w3.org/2000/svg")
    ]
    assert not urls, f"Unexpected external HTTP(S) URLs: {urls}"

    html_part = html_text.split("<script>")[0]
    ids = re.findall(r'\bid="([^"]+)"', html_part)
    dups = {x for x in ids if ids.count(x) > 1}
    assert not dups, f"Duplicate HTML IDs: {dups}"
    id_set = set(ids)

    for_refs = set(re.findall(r'\bfor="([^"]+)"', html_part))
    missing_for = for_refs - id_set
    assert not missing_for, f"Missing label[for] targets: {missing_for}"

    m = re.search(r"<script>([\s\S]*)</script>", html_text)
    assert m, "Missing <script> block"
    js = m.group(1)

    js_refs = (
        set(re.findall(r'\bel\("([^"]+)"\)', js))
        | set(re.findall(r'getElementById\("([^"]+)"\)', js))
    )
    missing_js = js_refs - id_set
    assert not missing_js, f"Missing JS DOM IDs: {missing_js}"

    check_js_balance(js)

    print(
        f"[CHECK PASS] 0 external URLs | {len(id_set)} unique IDs | "
        f"{len(js_refs)} JS refs | {len(for_refs)} label[for] refs | JS balance OK"
    )


def assemble_default_pack_js() -> str:
    data = json.loads(DEFAULT_PACK_JSON.read_text(encoding="utf-8"))
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    return f"window.__YUZU_DEFAULT_PACK__={payload};\n"


def main() -> int:
    check_only = "--check" in sys.argv[1:]
    built_text = assemble()
    built_bytes = built_text.encode("utf-8")
    built_sha = hashlib.sha256(built_bytes).hexdigest()

    pack_js_text = assemble_default_pack_js()
    pack_js_bytes = pack_js_text.encode("utf-8")
    pack_js_sha = hashlib.sha256(pack_js_bytes).hexdigest()

    run_static_checks(built_text)

    if check_only:
        ok = True
        if not DEFAULT_PACK_JS.is_file():
            print("[MISSING] assets/default_pack.js does not exist. Run: python build.py")
            ok = False
        else:
            existing_pack_bytes = DEFAULT_PACK_JS.read_bytes()
            existing_pack_sha = hashlib.sha256(existing_pack_bytes).hexdigest()
            if pack_js_bytes != existing_pack_bytes:
                print(
                    f"[MISMATCH] assets/default_pack.js ({len(existing_pack_bytes)} B, {existing_pack_sha[:12]}) != "
                    f"built ({len(pack_js_bytes)} B, {pack_js_sha[:12]}). Run: python build.py"
                )
                ok = False
            else:
                print(
                    f"[BYTE MATCH] assets/default_pack.js == default_pack.json ({len(pack_js_bytes)} B, "
                    f"sha256={pack_js_sha[:16]})"
                )
        if not OUT_PATH.is_file():
            print("[MISSING] index.html does not exist. Run: python build.py")
            ok = False
        else:
            existing_bytes = OUT_PATH.read_bytes()
            existing_sha = hashlib.sha256(existing_bytes).hexdigest()
            if built_bytes != existing_bytes:
                print(
                    f"[MISMATCH] index.html ({len(existing_bytes)} B, {existing_sha[:12]}) != "
                    f"built ({len(built_bytes)} B, {built_sha[:12]}). Run: python build.py"
                )
                ok = False
            else:
                print(
                    f"[BYTE MATCH] index.html == src/ build ({len(built_bytes)} B, "
                    f"{len(built_text.splitlines())} lines, sha256={built_sha[:16]})"
                )
        return 0 if ok else 1

    DEFAULT_PACK_JS.write_bytes(pack_js_bytes)
    print(
        f"[BUILT] assets/{DEFAULT_PACK_JS.name} ({len(pack_js_bytes)} B, "
        f"sha256={pack_js_sha[:16]})"
    )
    OUT_PATH.write_bytes(built_bytes)
    print(
        f"[BUILT] {OUT_PATH.name} ({len(built_bytes)} B, "
        f"{len(built_text.splitlines())} lines, sha256={built_sha[:16]})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
