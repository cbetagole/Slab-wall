"""Looks up PriceCharting's picture address for each id in ids.txt and each card in cards.txt
that isn't in pictures.json yet. cards.txt has: printed number, PriceCharting's set name or the card's id there, card name."""
import json, os, re, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "pictures.json")
SITE = os.environ.get("SITE", "https://www.pricecharting.com/game/")
WAIT = float(os.environ.get("WAIT", "4"))


class Stop(Exception):
    pass


def lines(name):
    path = os.path.join(HERE, name)
    return [x.strip("\n") for x in open(path)] if os.path.exists(path) else []


def still_welcome():
    """The site answers a wrong card name with an error too, so check a page that is known to be right."""
    time.sleep(WAIT * 3)
    req = urllib.request.Request(SITE + "2530689", headers={"User-Agent": "SlabWall/1.0 (personal collection)"})
    try:
        return urllib.request.urlopen(req, timeout=30).status == 200
    except urllib.error.HTTPError:
        return False


def picture(path, number=None):
    """The picture on a card's page, or None. With a number, the page has to be about that number."""
    time.sleep(WAIT)
    req = urllib.request.Request(SITE + urllib.parse.quote(path, safe="/&'"), headers={"User-Agent": "SlabWall/1.0 (personal collection)"})
    try:
        page = urllib.request.urlopen(req, timeout=30).read().decode("utf8", "replace")
    except urllib.error.HTTPError as e:
        if e.code == 429 or e.code == 403 and not (number and still_welcome()):
            raise Stop("The site is turning this away (error %d), so it stopped." % e.code)
        return None
    title = re.search(r"<title>(.*?)</title>", page, re.S | re.I)
    if number and (not title or number.lower() not in title[1].lower()):
        return None
    m = re.search(r"images\.pricecharting\.com/([a-z0-9]{10,80})/\d+\.jpg", page)
    return m[1] if m else None


def paths(number, console, name):
    """A page's address is made from the card's name; signs are written in more than one way."""
    flat = lambda s: re.sub(r"-+", "-", re.sub(r"[\s#.,:!?/]+", "-", s.lower())).strip("-")
    names = dict.fromkeys([flat(name), flat(name.replace("'", "")), flat(name.replace("&", "")), flat(re.sub(r"\s*#\d+$", "", name))])  # some drop the number: "Jinzo #7" is at jinzo-1st-edition-mrd-035
    tail = number.lower()
    ends = ["1st-edition-" + tail, tail] if number[:3] in ("LOB", "MRD", "MRL") else [tail]
    return [f"{console}/{n}-{e}" for e in ends for n in names]


def main():
    known, missed = json.load(open(OUT)), {}
    try:
        for i in lines("ids.txt"):
            if i.isdigit() and i not in known:
                h = picture(i)
                print(i, h or "no picture", flush=True)
                if h:
                    known[i] = h
        for row in lines("cards.txt"):
            part = row.split("\t")
            if len(part) != 3 or part[0] in known or missed.get(part[1], 0) >= 5:  # five misses in a row: this set is named another way
                continue
            by_id = part[1].isdigit()  # its page is known, so only the end of the number is checked
            for p in [part[1]] if by_id else paths(*part):
                h = picture(p, part[0].split("-")[-1] if by_id else part[0])
                if h:
                    known[part[0]] = h
                    break
            missed[part[1]] = 0 if part[0] in known else missed.get(part[1], 0) + 1
            print(part[0], part[2], known.get(part[0], "not found"), flush=True)
    except (Stop, OSError) as e:
        print(e)
    json.dump(known, open(OUT, "w"), indent=0)
    print(len(known), "pictures")


main()
