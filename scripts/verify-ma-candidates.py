#!/usr/bin/env python3
"""Fetch every candidate ourselves and record what the page actually is.

A urlscan result is a lead. This opens the page from here, so the row that ends
up in the table rests on something we saw: whether the name resolves, what the
page calls itself, and whether it asks for a password.

    python3 scripts/verify-ma-candidates.py --in /tmp/ma-brand-candidates.csv --out /tmp/ma-verified.json
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import socket
import ssl
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = ("Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36")
TIMEOUT = 10
PASSWORD_INPUT = re.compile(r'<input[^>]+type\s*=\s*["\']?password', re.I)
TITLE = re.compile(r'<title[^>]*>(.*?)</title>', re.I | re.S)


def resolves(host: str) -> bool:
    try:
        socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
        return True
    except Exception:
        return False


def fetch(url: str) -> dict:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr,ar,en"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx) as resp:
            raw = resp.read(400_000)
            charset = resp.headers.get_content_charset() or "utf-8"
            body = raw.decode(charset, "replace")
            return {"ok": True, "status": resp.status, "final_url": resp.geturl(), "body": body}
    except urllib.error.HTTPError as err:
        try:
            raw = err.read(200_000)
            body = raw.decode("utf-8", "replace")
        except Exception:
            body = ""
        return {"ok": False, "status": err.code, "final_url": url, "body": body}
    except Exception as err:
        return {"ok": False, "status": None, "error": str(err)[:160], "body": ""}


def check(row: dict) -> dict:
    host = row["domain"]
    out = {"brand": row["brand"], "alias": row["alias"], "domain": host,
           "result_link": row["result_link"], "urlscan_title": row["title"],
           "scanned_at": row["scanned_at"]}
    out["dns"] = resolves(host)
    if not out["dns"]:
        out["reachable"] = False
        return out
    attempts = []
    for scheme in ("https", "http"):
        res = fetch(f"{scheme}://{host}/")
        attempts.append({"scheme": scheme, "status": res.get("status"), "error": res.get("error")})
        body = res.get("body") or ""
        if body:
            title = TITLE.search(body)
            title = re.sub(r"\s+", " ", title.group(1)).strip()[:200] if title else ""
            alias = row["alias"].lower()
            out.update({
                "reachable": True,
                "http_status": res.get("status"),
                "final_url": res.get("final_url"),
                "title": title,
                "brand_in_title": alias in title.lower(),
                "brand_in_body": alias in body.lower(),
                "password_field": bool(PASSWORD_INPUT.search(body)),
                "bytes": len(body),
            })
            break
    else:
        out["reachable"] = False
    out["attempts"] = attempts
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="src", default="/tmp/ma-brand-candidates.csv")
    ap.add_argument("--out", default="/tmp/ma-verified.json")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    rows = list(csv.DictReader(open(args.src)))
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        results = list(pool.map(check, rows))
    json.dump(results, open(args.out, "w"), indent=1, ensure_ascii=False)
    live = [r for r in results if r.get("reachable")]
    print(f"{len(results)} candidates, {live.__len__()} reachable -> {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
