#!/usr/bin/env python3
"""Sweep urlscan.io for Moroccan brand-lookalike pages, keyless.

No API key: the public search endpoint answers a limited number of anonymous
queries. Responses are cached on disk so a re-run costs nothing, and a 429 backs
off instead of hammering the endpoint.

Output is a CSV of candidates, one row per scanned page: the brand it names, the
domain, the page title urlscan recorded, the scan time and the result link that
is the evidence for the row. Nothing here decides what is a threat: a candidate
still has to be verified before it goes anywhere near the scanner's table.

    python3 scripts/sweep-ma-brand-lookalikes.py --out /tmp/candidates.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

API = "https://urlscan.io/api/v1/search/"
CACHE_DIR = os.environ.get("URLSCAN_CACHE", "/tmp/urlscan-cache")
UA = "sussbury-brand-sweep/1.0 (+https://sussbury.vercel.app)"

# brand_id -> (aliases searched, official domains that are never a lookalike)
BRANDS: dict[str, tuple[list[str], list[str]]] = {
    "albarid": (["al barid", "albarid"], ["albaridbank.ma"]),
    "attijariwafa": (["attijariwafa", "attijarinet"], ["attijariwafabank.com", "attijariwafa.com"]),
    "avito": (["avito"], ["avito.ma"]),
    "bankofafrica": (["bank of africa", "bmce"], ["bankofafrica.ma", "bmcebank.ma"]),
    "baridcash": (["barid cash"], ["baridcash.ma"]),
    "bcp": (["banque populaire", "chaabi"], ["bcp.ma", "groupecp.com"]),
    "bmci": (["bmci"], ["bmci.ma"]),
    "cashplus": (["cash plus"], ["cashplus.ma"]),
    "cih": (["cih bank"], ["cihbank.ma"]),
    "cmi": (["centre monetique"], ["cmi.co.ma"]),
    "creditagricole": (["credit agricole maroc"], ["creditagricole.ma"]),
    "creditdumaroc": (["credit du maroc"], ["creditdumaroc.ma"]),
    "glovo": (["glovo"], ["glovoapp.com"]),
    "iam": (["maroc telecom", "itissalat"], ["iam.ma"]),
    "inwi": (["inwi"], ["inwi.ma"]),
    "jumia": (["jumia"], ["jumia.ma"]),
    "marjane": (["marjane"], ["marjane.ma"]),
    "oncf": (["oncf"], ["oncf.ma"]),
    "orange": (["orange maroc"], ["orange.ma"]),
    "poste": (["poste maroc", "barid al maghrib"], ["poste.ma", "barid.ma"]),
    "ram": (["royal air maroc"], ["royalairmaroc.com"]),
    "sgmaroc": (["societe generale maroc", "sg maroc"], ["sgmaroc.com"]),
    "wafacash": (["wafacash"], ["wafacash.com"]),
    "youcanpay": (["youcan pay"], ["youcanpay.com"]),
}


def cache_path(query: str) -> str:
    safe = "".join(c if c.isalnum() else "_" for c in query)[:120]
    return os.path.join(CACHE_DIR, safe + ".json")


def search(query: str, size: int = 100, ttl_hours: int = 12) -> dict:
    os.makedirs(CACHE_DIR, exist_ok=True)
    path = cache_path(query)
    if os.path.exists(path):
        age = time.time() - os.path.getmtime(path)
        if age < ttl_hours * 3600:
            with open(path) as fh:
                return json.load(fh)
    url = API + "?" + urllib.parse.urlencode({"q": query, "size": size})
    backoff = 5
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                body = resp.read().decode("utf-8", "replace")
            data = json.loads(body)
            with open(path, "w") as fh:
                json.dump(data, fh)
            return data
        except urllib.error.HTTPError as err:
            if err.code in (429, 503):
                print(f"  {err.code} on {query!r}, backing off {backoff}s", file=sys.stderr)
                time.sleep(backoff)
                backoff *= 2
                continue
            print(f"  HTTP {err.code} on {query!r}: {err.reason}", file=sys.stderr)
            return {"results": []}
        except Exception as err:  # network hiccup: keep the sweep going
            print(f"  error on {query!r}: {err}", file=sys.stderr)
            time.sleep(backoff)
            backoff *= 2
    return {"results": []}


def is_official(domain: str, official: list[str]) -> bool:
    domain = domain.lower().strip(".")
    return any(domain == d or domain.endswith("." + d) for d in official)


def names_brand(title: str, aliases: list[str]) -> str | None:
    low = (title or "").lower()
    for alias in aliases:
        if alias.lower() in low:
            return alias
    return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="/tmp/ma-brand-candidates.csv")
    ap.add_argument("--days", type=int, default=45)
    ap.add_argument("--pause", type=float, default=2.0)
    args = ap.parse_args()

    cutoff = datetime.now(timezone.utc) - timedelta(days=args.days)
    rows: dict[str, dict] = {}
    queries = 0

    for brand, (aliases, official) in BRANDS.items():
        for alias in aliases:
            query = f'page.title:"{alias}"'
            queries += 1
            data = search(query)
            results = data.get("results") or []
            print(f"{alias}: {len(results)} results", file=sys.stderr)
            for res in results:
                page = res.get("page") or {}
                task = res.get("task") or {}
                domain = (page.get("domain") or task.get("domain") or "").lower()
                title = page.get("title") or ""
                scanned = task.get("time") or ""
                if not domain or not scanned:
                    continue
                if is_official(domain, official):
                    continue
                try:
                    when = datetime.fromisoformat(scanned.replace("Z", "+00:00"))
                except ValueError:
                    continue
                if when < cutoff:
                    continue
                matched = names_brand(title, aliases)
                if not matched:
                    continue
                key = f"{brand}|{domain}"
                if key in rows:
                    continue
                uuid = res.get("_id") or task.get("uuid") or ""
                rows[key] = {
                    "brand": brand,
                    "alias": matched,
                    "domain": domain,
                    "page_url": page.get("url") or task.get("url") or "",
                    "title": title.replace("\n", " ").strip()[:200],
                    "country": page.get("country") or "",
                    "status": page.get("status") or "",
                    "scanned_at": scanned,
                    "result_link": f"https://urlscan.io/result/{uuid}/" if uuid else "",
                }
            time.sleep(args.pause)

    out = sorted(rows.values(), key=lambda r: (r["brand"], r["domain"]))
    with open(args.out, "w", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(out[0].keys()) if out else ["brand"])
        writer.writeheader()
        writer.writerows(out)
    print(f"{queries} queries, {len(out)} candidates -> {args.out}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
