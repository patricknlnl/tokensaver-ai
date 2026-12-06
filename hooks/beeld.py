"""Draws a text file as images a model with image input reads for fewer tokens than the same text.
python beeld.py <file> <first line, 1-based> <number of lines> <veilig|midden|gemini|dicht> <output folder> <name>
Prints one JSON line: {"paginas": [paths], "regels": n, "tekens": n, "tokens": n, "volgende": line or 0}.
Trial (see VERSLAG, 3 December 2026). An image costs width x height / 750 tokens whatever is on it. Measured, 280 fields of
random text per setting: 'veilig' (Consolas 16) was read without error by Sonnet; 'dicht' (Verdana 8) was read 279 of 280
by Fable and is not for a cheaper model. At most 15 pages a call; needs Pillow.
White is paid for like ink (0.36.0): a column is as wide as its widest row, the image as wide as its columns together,
up to 5 columns, and a run of empty lines is drawn as one. With 8 columns a log was read worse in one trial (Gemini 4
thought to its limit and gave no answer), so more than 5 is not used until it is measured to read well."""
import json
import os
import sys

BREED, HOOG, MAX, KOLOMMEN, GOOT = 1008, 1280, 15, 5, 9
# The file's line number before each line ("54: ..."). On for Gemini (gemini_beeld.py): with it Gemini gave the exact line for 7 of
# 8 facts and 1 off by one; with only the line range per column, 0 of 8 (off by 3 to 250 lines). Costs about 9% more. Not measured
# with Claude, so off for the hook. 5 December 2026.
NUMMERS = os.environ.get("BEELD_NUMMERS") == "1"
# letter types, size, and what is taken off the row height. Verdana 8 has rows of 11 pixels; at 10 Fable read as well
# (279 of 280 fields both, 4 December 2026), at 9 worse (270), and narrower letters (Tahoma 8) worse still (260 to 263).
STAND = {"veilig": (("consola.ttf", "Menlo.ttc", "DejaVuSansMono.ttf"), 16, 0), "midden": (("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 11, 1), "gemini": (("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 11, 1), "dicht": (("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 8, 1)}


def lettertype(namen, px):
    from PIL import ImageFont
    for map_ in ("C:/Windows/Fonts/", "/System/Library/Fonts/", "/System/Library/Fonts/Supplemental/", "/usr/share/fonts/truetype/dejavu/", ""):
        for n in namen:
            try:
                return ImageFont.truetype(map_ + n, px)
            except OSError:
                pass
    raise SystemExit("geen lettertype gevonden")


def kaal_regel(regel):
    regel = regel.rstrip().replace("\t", "    ")
    kaal = regel.lstrip(" ")
    return " " * ((len(regel) - len(kaal) + 1) // 2) + kaal  # indentation at half width: the empty pixels are paid for too


def breek(regel, font, ruim):
    """One line of the file (after kaal_regel) -> the rows it takes; a continuation row starts with two spaces."""
    uit = []
    while font.getlength(regel) > ruim:
        laag, k = 1, len(regel)  # the longest start that fits, by halving
        while laag < k:
            mid = (laag + k + 1) // 2
            if font.getlength(regel[:mid]) > ruim:
                k = mid - 1
            else:
                laag = mid
        k = max(1, laag)
        s = regel.rfind(" ", int(k * 0.6), k)
        k = s if s > 0 else k
        uit.append(regel[:k])
        regel = "  " + regel[k:].lstrip()
    uit.append(regel)
    return uit


def opmaak(delen, k, per, breedte_van, eerste=1):
    """The pages for k columns: per page (width, rows to a column, [(x, [rows])], [(first line, last line)] per column).
    At most `per` rows to a column. The line numbers are the file's, so a model can Read exactly the lines it must check."""
    rijen, nrs, gedaan = [], [], 0
    for nieuw in delen:
        if len(rijen) + len(nieuw) > per * k * MAX:
            break
        rijen += nieuw
        nrs += [eerste + gedaan] * len(nieuw)
        gedaan += 1
    paginas = []
    for p in range(0, max(1, len(rijen)), per * k):
        blok = rijen[p:p + per * k]
        n_rij = max(1, -(-len(blok) // k))
        x, kolommen, bereik = 3, [], []
        for c in range(0, max(1, len(blok)), n_rij):
            kolom = blok[c:c + n_rij]
            kolommen.append((x, kolom))
            n = nrs[p + c:p + c + len(kolom)]
            if n:
                bereik.append((n[0], n[-1]))
            x += max([breedte_van(t) for t in kolom] or [0]) + GOOT
        paginas.append((min(BREED, max(40, int(x - GOOT + 4))), n_rij, kolommen, bereik))
    return paginas, gedaan


ROOD = (205, 0, 0)


def teken_regel(d, x, y, t, font, kleur):
    """One row of text. In the dense setting digits are drawn red: a digit was then taken for a letter (8 for B, 5 for S)
    far less often (measured, toernooi/vloei). The colour costs no tokens: an image is priced by its size."""
    if not kleur or not any(c.isdigit() for c in t):
        d.text((x, y), t, fill=(0, 0, 0), font=font)
        return
    i = 0
    while i < len(t):
        j = i
        while j < len(t) and t[j].isdigit() == t[i].isdigit():
            j += 1
        # each run starts where the font would have put it in the whole row, so the spacing stays the same
        d.text((x + font.getlength(t[:i]), y), t[i:j], fill=ROOD if t[i].isdigit() else (0, 0, 0), font=font)
        i = j


def main():
    from PIL import Image, ImageDraw
    pad, eerste, aantal, stand, uit, naam = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5], sys.argv[6]
    namen, px, strakker = STAND.get(stand, STAND["veilig"])
    font = lettertype(namen, px)
    op, neer = font.getmetrics()
    stap = op + neer - strakker
    per = (HOOG - 4) // stap
    regels = open(pad, encoding="utf-8", errors="replace").read().split("\n")
    stuk = regels[eerste - 1:eerste - 1 + aantal]
    breedtes = {}

    def breedte_van(t):
        if t not in breedtes:
            breedtes[t] = font.getlength(t)
        return breedtes[t]

    # Short lines leave most of a row empty and the empty part is paid for: lay the text in columns, read top to bottom,
    # left to right, a grey rule between them. The number of columns that gives the fewest pixels wins.
    beste, slechter = None, 0
    schoon = [kaal_regel(r) for r in stuk]
    if NUMMERS:
        schoon = [f"{eerste + i}: {r}" if r else r for i, r in enumerate(schoon)]
    for k in range(1, KOLOMMEN + 1):
        ruim = (BREED - 6) / k - (GOOT if k > 1 else 0)
        delen, leeg = [], False
        for r in schoon:
            if not r:
                delen.append([] if leeg else [""])  # a run of empty lines: one empty row
                leeg = True
            else:
                delen.append([r] if breedte_van(r) <= ruim else breek(r, font, ruim))
                leeg = False
        paginas, gedaan = opmaak(delen, k, per, breedte_van, eerste)
        # a line broken in two reads worse (a name or a number cut in half): narrow columns must win clearly to be chosen
        rijen_n = sum(len(x) for x in delen[:gedaan])
        gebroken = rijen_n - sum(1 for x in delen[:gedaan] if x)
        pixels = sum(b * (n * stap + 4) for b, n, _, _ in paginas) * (1 + 0.5 * gebroken / max(1, rijen_n))
        if beste is None or gedaan > beste[1] or (gedaan == beste[1] and pixels < beste[0]):
            beste, slechter = (pixels, gedaan, k, paginas), 0
        else:
            slechter += 1
            if slechter == 2:  # two more columns in a row that cost more: more will not win
                break
    _, gedaan, k, opgemaakt = beste
    os.makedirs(uit, exist_ok=True)
    paginas, tokens, bereiken = [], 0, []
    for b, n_rij, kolommen, bereik in opgemaakt:
        bereiken.append(bereik)
        h = n_rij * stap + 4
        im = Image.new("RGB", (b, h), (255, 255, 255))
        d = ImageDraw.Draw(im)
        for x, kolom in kolommen:
            if x > 3:
                d.line([x - GOOT // 2 - 1, 0, x - GOOT // 2 - 1, h], fill=(170, 170, 170))
            for rij, t in enumerate(kolom):
                teken_regel(d, x, 2 + rij * stap, t, font, stand == "dicht")
        doel = os.path.join(uit, f"{naam}-{len(paginas) + 1}.png")
        im.save(doel, optimize=True)
        paginas.append(doel.replace("\\", "/"))
        tokens += round(b * h / 750)
    volgende = eerste + gedaan if eerste - 1 + gedaan < len(regels) else 0
    print(json.dumps({"paginas": paginas, "regels": gedaan, "tekens": sum(len(x) for x in stuk[:gedaan]), "tokens": tokens, "kolommen": k, "volgende": volgende, "bereik": bereiken}))


if __name__ == "__main__":
    main()
