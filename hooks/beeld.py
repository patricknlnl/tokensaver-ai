"""Draws a text file as images a model with image input reads for fewer tokens than the same text.
python beeld.py <file> <first line, 1-based> <number of lines> <veilig|midden|gemini|dicht> <output folder> <name>
Prints one JSON line: {"paginas": [paths], "regels": n, "tekens": n, "tokens": n, "volgende": line or 0, "vervangen": n}.
A character the font has no glyph for is drawn as its escape (\\u4e2d); if more than 1% of the text needs that, exit code 3.
Trial (see VERSLAG, 3 December 2026). An image costs width x height / 750 tokens whatever is on it. Measured, 280 fields of
random text per setting: 'veilig' (Consolas 16) was read without error by Sonnet; 'dicht' (Verdana 8) was read 279 of 280
by Fable and is not for a cheaper model. At most 15 pages a call; needs Pillow.
White is paid for like ink (0.36.0): a column is as wide as its widest row, the image as wide as its columns together,
up to 5 columns, and a run of empty lines is drawn as one. With 8 columns a log was read worse in one trial (Gemini 4
thought to its limit and gave no answer), so more than 5 is not used until it is measured to read well."""
import json
import os
import sys

# The table (hooks/tabel-data.ts) hands its values for this run in BEELD_TABEL: one JSON object {key: value}, passed by register.tsx.
# Absent or broken JSON, or a value of the wrong kind, leaves the constants below as they are. BEELD_OM, BEELD_CIJFERNR and
# BEELD_NUMMERS still win over the table when they are set.
try:
    TABEL = json.loads(os.environ.get("BEELD_TABEL") or "{}")
    TABEL = TABEL if isinstance(TABEL, dict) else {}
except ValueError:
    TABEL = {}


def tabel_waarde(sleutel, standaard):
    """The value of one key from BEELD_TABEL when it is of the kind of the constant (a bool, a number or a text), else the constant."""
    v = TABEL.get(sleutel, standaard)
    if isinstance(standaard, bool):
        return v if isinstance(v, bool) else standaard
    if isinstance(standaard, (int, float)):
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            return standaard
        return int(v) if isinstance(standaard, int) else float(v)
    return v if isinstance(v, str) else standaard


BREED, HOOG, MAX, KOLOMMEN, GOOT = (tabel_waarde(k, d) for k, d in (("BREED", 1008), ("HOOG", 1280), ("MAX", 15), ("KOLOMMEN", 5), ("GOOT", 9)))
# The file's line number before each line ("54: ..."). On for Gemini (gemini_beeld.py): with it Gemini gave the exact line for 7 of
# 8 facts and 1 off by one; with only the line range per column, 0 of 8 (off by 3 to 250 lines). Costs about 9% more. Not measured
# with Claude, so off for the hook. 5 December 2026.
NUMMERS = os.environ.get("BEELD_NUMMERS") == "1" if "BEELD_NUMMERS" in os.environ else tabel_waarde("NUMMERS", False)
# About every OM-th line carries its line number (blue, at the right end of its row, in room the column leaves empty: a margin
# on the left cost 13% more tokens, measured), so a model can Read exactly the lines it must check. 0 turns it off.
OM = int(os.environ["BEELD_OM"]) if os.environ.get("BEELD_OM", "").lstrip("-").isdigit() else tabel_waarde("OM", 5)
# Every line with a digit in it carries its number too, where a row of it has room. BEELD_CIJFERNR=0 turns that off.
CIJFERNR = os.environ.get("BEELD_CIJFERNR") != "0" if "BEELD_CIJFERNR" in os.environ else tabel_waarde("CIJFERNR", True)
BLAUW = (0, 90, 200)
# letter types, size, and what is taken off the row height. Verdana 8 has rows of 11 pixels; at 10 Fable read as well
# (279 of 280 fields both, 4 December 2026), at 9 worse (270), and narrower letters (Tahoma 8) worse still (260 to 263).
# Languages in which indentation is syntax: there 3 and 4 spaces must look different, so it is drawn at full width.
SYNTAX_INSPRONG = {".py", ".pyi", ".pyw", ".yml", ".yaml", ".pug", ".jade", ".haml", ".slim", ".sass", ".styl", ".coffee", ".nim", ".gd", ".fs", ".fsx", ".hs"}
# Share of the visible characters that may lack a glyph. Each becomes an escape of 4 to 10 characters: above this the image
# is both wider and unreadable (CJK text, emoji) and the plain text is the better choice.
MAX_ONTBREKEND = tabel_waarde("MAX_ONTBREKEND", 0.01)


def stand_van(naam, letters, px, strakker):
    """(font files, size, pixels off the row height) of one letter style, from BEELD_TABEL where it has them (STAND_<NAAM>_LETTER/PX/STRAKKER)."""
    lang = naam.upper()
    namen = tuple(n.strip() for n in str(tabel_waarde(f"STAND_{lang}_LETTER", ",".join(letters))).split(",") if n.strip()) or letters
    return namen, tabel_waarde(f"STAND_{lang}_PX", px), tabel_waarde(f"STAND_{lang}_STRAKKER", strakker)


STAND = {
    "veilig": stand_van("veilig", ("consola.ttf", "Menlo.ttc", "DejaVuSansMono.ttf"), 16, 0),
    "midden": stand_van("midden", ("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 11, 1),
    "gemini": stand_van("gemini", ("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 11, 1),
    "dicht": stand_van("dicht", ("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 8, 1),
    "dicht7": stand_van("dicht7", ("verdana.ttf", "Verdana.ttf", "DejaVuSans.ttf"), 7, 1),
}


def lettertype(namen, px):
    from PIL import ImageFont
    for map_ in ("C:/Windows/Fonts/", "/System/Library/Fonts/", "/System/Library/Fonts/Supplemental/", "/usr/share/fonts/truetype/dejavu/", ""):
        for n in namen:
            try:
                return ImageFont.truetype(map_ + n, px)
            except OSError:
                pass
    raise SystemExit("geen lettertype gevonden")


def kaal_regel(regel, vol=False):
    regel = regel.rstrip().replace("\t", "    ")
    kaal = regel.lstrip(" ")
    n = len(regel) - len(kaal)
    # indentation at half width (the empty pixels are paid for too), but at full width where it is syntax (vol: SYNTAX_INSPRONG)
    return " " * (n if vol else (n + 1) // 2) + kaal


def ontsnap(c):
    o = ord(c)
    return f"\\x{o:02x}" if o < 0x100 else f"\\u{o:04x}" if o < 0x10000 else f"\\U{o:08x}"


def glyph_toets(font):
    """-> function(c): True if the font has no glyph for c. Pillow has no cmap API: a missing glyph is drawn as the font's
    .notdef box, as is a noncharacter (U+10FFFF) that no font maps, so the same mask, box and advance means missing. Cached."""
    def beeld_van(c):
        m = font.getmask(c)
        return m.size, bytes(m), font.getbbox(c), font.getlength(c)
    leeg, cache = beeld_van("\U0010ffff"), {}

    def mist(c):
        # also a glyph without one pixel of ink that is not a space (U+0000, U+200B, U+FEFF, U+2060 in Consolas): it would
        # vanish unseen, so it is written as its escape too
        if c not in cache:
            b = beeld_van(c)
            cache[c] = b == leeg or (not c.isspace() and not any(b[1])) or c in "\r\x0b\x0c\x1c\x1d\x1e\x85  "
        return cache[c]
    return mist


def vervang(regels, mist):
    """Rows -> (rows with each character without a glyph as its escape, number replaced in each row, number of those that
    count). Control and format characters (ESC of coloured output, zero-width) are escaped but do not count towards
    MAX_ONTBREKEND, nor does whitespace."""
    import unicodedata
    uit, vervangen, telt = [], [], 0
    for r in regels:
        n = 0
        if not r.isascii() or any(c < " " or c == "\x7f" for c in r):
            d = []
            for c in r:
                if c != " " and mist(c):
                    d.append(ontsnap(c))
                    n += 1
                    telt += not c.isspace() and not unicodedata.category(c).startswith("C")
                else:
                    d.append(c)
            r = "".join(d)
        uit.append(r)
        vervangen.append(n)
    return uit, vervangen, telt


def breedte_model(font):
    """For the basic layout: function(regel, ruim) -> the length of the longest start that fits, or None if all of it fits.
    Reads only one character past that start. None for raqm."""
    from PIL import ImageFont
    if font.layout_engine != ImageFont.Layout.BASIC:
        return None
    if not hasattr(font, "beeld_maat"):
        w, paar = {}, {}

        def maat(regel, ruim):
            x, vorig = 0.0, ""
            for i, c in enumerate(regel):
                if c not in w:
                    w[c] = font.getlength(c)
                x += w[c]
                if vorig:
                    if vorig + c not in paar:
                        paar[vorig + c] = font.getlength(vorig + c) - w[vorig] - w[c]
                    x += paar[vorig + c]
                if x > ruim:
                    return i
                vorig = c
            return None
        def posities(regel):
            """-> (x of each character, width of the whole): the same as getlength, without its cost."""
            xs, x, vorig = [], 0.0, ""
            for c in regel:
                if c not in w:
                    w[c] = font.getlength(c)
                if vorig:
                    if vorig + c not in paar:
                        paar[vorig + c] = font.getlength(vorig + c) - w[vorig] - w[c]
                    x += paar[vorig + c]
                xs.append(x)
                x += w[c]
                vorig = c
            return xs, x
        font.beeld_maat = maat
        font.beeld_posities = posities
    return font.beeld_maat


def breek(regel, font, ruim):
    """One line of the file (after kaal_regel) -> the rows it takes; a continuation row starts with two spaces.
    Only a start that could fill one row is measured, never the whole rest: measuring the rest each row made one 110 kB
    line take 61 s ('dicht'). With Pillow's basic layout a width is the sum of the advances plus the kerning of each pair,
    so the start is found by adding those up (one getlength call per character and per pair, cached): a getlength costs
    about 27 us a character here, too slow to call even a few times a row. test_beeld.py checks the rows against the old way."""
    uit, m, maat = [], 64, breedte_model(font)
    while True:
        if maat:
            k = maat(regel, ruim)  # None: the whole rest fits
            if k is None:
                break
        else:  # raqm shapes, so widths do not add up: measure starts, grown by doubling, then halve inside
            while m < len(regel) and font.getlength(regel[:m]) <= ruim:
                m *= 2
            if m >= len(regel) and font.getlength(regel) <= ruim:
                break
            laag, k = 1, min(m, len(regel)) - 1  # the longest start that fits, by halving; regel[:k + 1] does not fit
            while laag < k:
                mid = (laag + k + 1) // 2
                if font.getlength(regel[:mid]) > ruim:
                    k = mid - 1
                else:
                    laag = mid
            k, m = laag, max(64, 2 * laag)
        k = max(1, k)
        s = regel.rfind(" ", int(k * 0.6), k)
        k = s if s > 0 else k
        uit.append(regel[:k])
        regel = "  " + regel[k:].lstrip()
    uit.append(regel)
    return uit


def opmaak(delen, k, per, breedte_van, eerste=1):
    """The pages for k columns: per page (width, rows to a column, [(x, [rows])], [(first line, last line)] per column).
    At most `per` rows to a column. The line numbers are the file's, so a model can Read exactly the lines it must check.
    A column is (x, [rows], width, {row: line number to draw at its right end})."""
    rijen, nrs, kop, gedaan = [], [], [], 0
    for nieuw in delen:
        if len(rijen) + len(nieuw) > per * k * MAX:
            break
        rijen += nieuw
        nrs += [eerste + gedaan] * len(nieuw)
        kop += [True] + [False] * (len(nieuw) - 1) if nieuw else []
        gedaan += 1
    volgend = -(-eerste // OM) * OM if OM > 0 and not NUMMERS else 0
    metcijfer = {nr for nr, rij in zip(nrs, rijen) if any(ch.isdigit() for ch in rij)}
    paginas = []
    for p in range(0, max(1, len(rijen)), per * k):
        blok = rijen[p:p + per * k]
        n_rij = max(1, -(-len(blok) // k))
        x, kolommen, bereik = 3, [], []
        for c in range(0, max(1, len(blok)), n_rij):
            kolom = blok[c:c + n_rij]
            n = nrs[p + c:p + c + len(kolom)]
            if n:
                bereik.append((n[0], n[-1]))
            w = max([breedte_van(t) for t in kolom] or [0])
            merk = {}
            past = lambda i: breedte_van(kolom[i]) + breedte_van(f"  {n[i]}") <= w
            for i, t in enumerate(kolom):
                # the first row of the first line at or past the next multiple that leaves room for its number
                if volgend and kop[p + c + i] and n[i] >= volgend and past(i):
                    merk[i] = n[i]
                    volgend = (n[i] // OM + 1) * OM
            # a line with a digit in it is in the list of exact values that comes with the images (cijferLijst in beeld.ts): its
            # number goes on the first of its rows in this column that has room, so the list and the image meet on the line
            if volgend and CIJFERNR:
                i = 0
                while i < len(kolom):
                    j = i
                    while j + 1 < len(kolom) and n[j + 1] == n[i]:
                        j += 1
                    if n[i] in metcijfer and not any(r in merk for r in range(i, j + 1)):
                        r = next((r for r in range(i, j + 1) if past(r)), None)
                        if r is not None:
                            merk[r] = n[i]
                    i = j + 1
            kolommen.append((x, kolom, w, merk))
            x += w + GOOT
        paginas.append((min(BREED, max(40, int(x - GOOT + 4))), n_rij, kolommen, bereik))
    return paginas, gedaan


ROOD = (205, 0, 0)


def plak_regel(d, x, y, t, font):
    """d.text in black, pixel for pixel (test_beeld.py checks it), but from glyphs rendered once per character and offset
    within a pixel: from 9 pixels up Verdana is hinted, and Pillow then costs about 75 us a character a row (a 100,000
    character line took 11 s in 'midden', against 1.6 s in 'dicht'). Basic layout only (breedte_model)."""
    import math
    from PIL import Image
    if not hasattr(font, "beeld_glyphs"):
        font.beeld_glyphs = {}
    cache, im = font.beeld_glyphs, d._image
    xs, _ = font.beeld_posities(t)
    for c, cx in zip(t, xs):
        if c == " ":
            continue
        heel = math.floor(x + cx)
        sleutel = (c, x + cx - heel)
        if sleutel not in cache:
            m, o = font.getmask2(c, mode="L", start=(x + cx - heel, 0))
            cache[sleutel] = (Image.frombytes("L", m.size, bytes(m)) if m.size[0] and m.size[1] else None, o)
        g, o = cache[sleutel]
        if g is not None:
            im.paste((0, 0, 0), (heel + o[0], int(y) + o[1]), g)


def teken_regel(d, x, y, t, font, kleur):
    """One row of text. In the dense setting digits are drawn red: a digit was then taken for a letter (8 for B, 5 for S)
    far less often (measured, toernooi/vloei). The colour costs no tokens: an image is priced by its size."""
    if not kleur or not any(c.isdigit() for c in t):
        if breedte_model(font):
            plak_regel(d, x, y, t, font)
        else:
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
    try:  # bytes, decoded as the plugin does: text mode would turn a lone CR (progress bar) into a line end
        tekst = open(pad, "rb").read().decode("utf-8", "replace")
    except OSError as e:
        raise SystemExit(f"kan {pad} niet lezen: {e.strerror or e}")
    regels = (tekst[1:] if tekst.startswith("\ufeff") else tekst).split("\n")  # a byte order mark is not content
    stuk = regels[eerste - 1:eerste - 1 + aantal]
    breedtes = {}
    model = breedte_model(font) and font.beeld_posities  # the width summed from cached advances: getlength is slow (plak_regel)

    def breedte_van(t):
        if t not in breedtes:
            breedtes[t] = model(t)[1] if model else font.getlength(t)
        return breedtes[t]

    # Short lines leave most of a row empty and the empty part is paid for: lay the text in columns, read top to bottom,
    # left to right, a grey rule between them. The number of columns that gives the fewest pixels wins.
    beste, slechter = None, 0
    vol = os.path.splitext(pad)[1].lower() in SYNTAX_INSPRONG
    schoon, vervangen, telt = vervang([kaal_regel(r, vol) for r in stuk], glyph_toets(font))
    zichtbaar = sum(1 for r in stuk for c in r if not c.isspace())
    if telt > MAX_ONTBREKEND * zichtbaar:
        sys.stderr.write(f"{telt} of {zichtbaar} characters cannot be drawn in this font\n")
        raise SystemExit(3)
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
                # a line with more characters than a row has pixels: breek gives the same rows and measures only the start
                delen.append([r] if len(r) <= BREED and breedte_van(r) <= ruim else breek(r, font, ruim))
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
        for x, kolom, w, merk in kolommen:
            if x > 3:
                d.line([x - GOOT // 2 - 1, 0, x - GOOT // 2 - 1, h], fill=(170, 170, 170))
            for rij, t in enumerate(kolom):
                teken_regel(d, x, 2 + rij * stap, t, font, stand == "dicht")
                if rij in merk:
                    d.text((x + w - font.getlength(str(merk[rij])), 2 + rij * stap), str(merk[rij]), fill=BLAUW, font=font)
        doel = os.path.join(uit, f"{naam}-{len(paginas) + 1}.png")
        im.save(doel, optimize=True)
        paginas.append(doel.replace("\\", "/"))
        tokens += round(b * h / 750)
    volgende = eerste + gedaan if eerste - 1 + gedaan < len(regels) else 0
    print(json.dumps({"paginas": paginas, "regels": gedaan, "tekens": sum(len(x) for x in stuk[:gedaan]), "tokens": tokens, "kolommen": k, "volgende": volgende, "bereik": bereiken, "nummers": sum(len(m) for _, _, kol, _ in opgemaakt for _, _, _, m in kol), "vervangen": sum(vervangen[:gedaan])}))


if __name__ == "__main__":
    main()
