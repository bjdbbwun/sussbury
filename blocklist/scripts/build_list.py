#!/usr/bin/env python3
"""Builds list.csv: Sussbury's scam number list, from sources whose terms allow it.

Every number carries the evidence behind it, not only a severity:
  report_count            how many separate reports we hold
  distinct_installations  how many different devices reported it (0 when the
                          source cannot tell, which is the honest answer for an
                          agency complaint file)
A consumer picks its own threshold. The rules that turn reports into a severity
are in this file and in the README, so anyone can audit them.
"""
import csv, io, json, os, sys, urllib.request, datetime

UA = {"User-Agent": "sussbury-blocklist/1.0 (+https://sussbury.vercel.app)"}
FCC = "https://opendata.fcc.gov/resource/vakf-fz8e.json"
OROS = "https://raw.githubusercontent.com/Oros42/phone-blacklist/master/blacklist.csv"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "list.csv")


def get(url, timeout=90):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


import re
NANP = re.compile(r"^\+1[2-9]\d{2}[2-9]\d{6}$")


def digits_to_e164_us(raw):
    """A US number that could actually ring: the area code and the exchange
    cannot start with 0 or 1, and 555 numbers are fiction. Complaint files are
    full of numbers people typed to fill the form, and a list that blocks them
    is a list nobody trusts."""
    d = "".join(ch for ch in raw if ch.isdigit())
    if len(d) == 11 and d.startswith("1"):
        d = d[1:]
    if len(d) != 10:
        return None
    number = "+1" + d
    if not NANP.match(number):
        return None
    if d[3:6] == "555":
        return None
    return number


def fetch_fcc():
    """FCC Consumer Complaints: Unwanted Calls. US government public data."""
    rows = []
    url = (FCC + "?$select=caller_id_number,count(*)&$group=caller_id_number"
           "&$order=count(*) DESC&$limit=50000").replace(" ", "%20")
    for row in json.loads(get(url)):
        number = digits_to_e164_us(row.get("caller_id_number") or "")
        if not number:
            continue
        rows.append({"number": number, "reports": int(row.get("count", 0)),
                     "devices": 0, "category": "robocall", "source": "fcc"})
    return rows


def fetch_oros42():
    """Oros42/phone-blacklist, Unlicense."""
    rows = []
    for line in get(OROS).splitlines():
        parts = line.strip().split(",")
        if len(parts) < 2:
            continue
        number = parts[0].strip()
        if not number.startswith("+"):
            continue  # short codes and national-only forms are not ours to publish
        rows.append({"number": number, "reports": 1, "devices": 0,
                     "category": "spam", "source": "oros42"})
    return rows


TOLL_FREE = {"800", "833", "844", "855", "866", "877", "888"}


def severity(reports, devices, number=""):
    if len(number) >= 5 and number[2:5] in TOLL_FREE:
        # A toll-free number is a line a business publishes. It is never
        # blocked before it rings, however many complaints it carries.
        return 2 if (devices >= 1 or reports >= 1) else 0
    # Two independent reports are a warning. Ten reports, or three different
    # phones, are enough to block before the call rings.
    if devices >= 3 or reports >= 10:
        return 3
    if devices >= 1 or reports >= 1:
        return 2
    return 0


def main():
    merged = {}
    for fetch in (fetch_fcc, fetch_oros42):
        try:
            rows = fetch()
            print(fetch.__name__, len(rows), file=sys.stderr)
        except Exception as e:
            print(f"{fetch.__name__} failed: {e}", file=sys.stderr)
            continue
        for r in rows:
            m = merged.setdefault(r["number"], {"reports": 0, "devices": 0,
                                                "sources": set(), "category": r["category"]})
            m["reports"] += r["reports"]
            m["devices"] = max(m["devices"], r["devices"])
            m["sources"].add(r["source"])

    out = []
    for number, m in merged.items():
        sev = severity(m["reports"], m["devices"], number)
        if sev == 0:
            continue
        out.append([number, sev, m["category"], m["reports"], m["devices"],
                    "+".join(sorted(m["sources"]))])
    out.sort(key=lambda r: (-r[1], -r[3], r[0]))

    with open(OUT, "w", newline="", encoding="utf-8") as f:
        f.write("# Sussbury scam number list. number,severity,category,report_count,"
                "distinct_installations,sources\n")
        f.write(f"# built {datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')}\n")
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["number", "severity", "category", "report_count",
                    "distinct_installations", "sources"])
        w.writerows(out)

    by_sev = {}
    by_cat = {}
    for r in out:
        by_sev[r[1]] = by_sev.get(r[1], 0) + 1
        by_cat[r[2]] = by_cat.get(r[2], 0) + 1
    print(json.dumps({"total": len(out), "severity": by_sev, "category": by_cat}, indent=2))


if __name__ == "__main__":
    main()
