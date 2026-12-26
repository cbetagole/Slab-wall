"""Looks up PriceCharting's picture address for each id in ids.txt that isn't in pictures.json yet."""
import json, os, re, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "pictures.json")
SITE = os.environ.get("SITE", "https://www.pricecharting.com/game/")
known = json.load(open(OUT))
ids = [x.strip() for x in open(os.path.join(HERE, "ids.txt")) if x.strip().isdigit()]
failed = 0
for i in ids:
    if i in known:
        continue
    time.sleep(float(os.environ.get("WAIT", "4")))
    try:
        req = urllib.request.Request(SITE + i, headers={"User-Agent": "SlabWall/1.0 (personal collection)"})
        page = urllib.request.urlopen(req, timeout=30).read().decode("utf8", "replace")
    except urllib.error.HTTPError as e:
        print(i, "error", e.code)
        if e.code in (403, 429):
            print("The site is turning this away, so it stopped.")
            break
        continue
    except OSError as e:
        failed += 1
        print(i, e)
        if failed > 2:
            break
        continue
    m = re.search(r"images\.pricecharting\.com/([a-z0-9]{10,80})/\d+\.jpg", page)
    print(i, m[1] if m else "no picture")
    if m:
        known[i] = m[1]
json.dump(known, open(OUT, "w"), indent=0)
print(len([i for i in ids if i in known]), "of", len(ids), "found")
