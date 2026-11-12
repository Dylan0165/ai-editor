from __future__ import annotations

import os
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt
from pptx.oxml.xmlchemy import OxmlElement

BASE = Path(__file__).resolve().parent
ASSETS = BASE / "assets"
OUT = BASE / "AI-Editor-Presentatie-DylanSchuurman.pptx"

PAPER = RGBColor(0xF5, 0xF1, 0xE8)
CARD = RGBColor(0xFF, 0xFD, 0xF8)
INK = RGBColor(0x19, 0x16, 0x12)
INK2 = RGBColor(0x3D, 0x37, 0x2F)
MUTED = RGBColor(0x7B, 0x73, 0x65)
FAINT = RGBColor(0xA5, 0x9B, 0x8B)
LINE = RGBColor(0xE2, 0xD9, 0xC9)
LINE2 = RGBColor(0xCD, 0xC2, 0xAE)
RED = RGBColor(0xC0, 0x27, 0x1A)
RED_LIGHT = RGBColor(0xE0, 0x6A, 0x58)
GREEN = RGBColor(0x1D, 0x6B, 0x48)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

SERIF = "Georgia"
SANS = "Segoe UI"
MONO = "Consolas"

W, H = 13.333, 7.5
M = 0.85

prs = Presentation()
prs.slide_width = Inches(W)
prs.slide_height = Inches(H)


def new_slide(dark: bool = False):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = INK if dark else PAPER
    return slide


def add_text(
    slide,
    x,
    y,
    w,
    h,
    paragraphs,
    *,
    anchor=MSO_ANCHOR.TOP,
    margins=(0, 0, 0, 0),
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(margins[0])
    tf.margin_right = Inches(margins[1])
    tf.margin_top = Inches(margins[2])
    tf.margin_bottom = Inches(margins[3])
    tf.vertical_anchor = anchor
    for index, paragraph in enumerate(paragraphs):
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        p.alignment = paragraph.get("align", PP_ALIGN.LEFT)
        if "space_before" in paragraph:
            p.space_before = Pt(paragraph["space_before"])
        if "space_after" in paragraph:
            p.space_after = Pt(paragraph["space_after"])
        if "line" in paragraph:
            p.line_spacing = paragraph["line"]
        for text, style in paragraph["runs"]:
            run = p.add_run()
            run.text = text
            font = run.font
            font.name = style.get("font", SANS)
            font.size = Pt(style.get("size", 12))
            font.bold = style.get("bold", False)
            font.italic = style.get("italic", False)
            font.color.rgb = style.get("color", INK)
            if "spacing" in style:
                run._r.get_or_add_rPr().set("spc", str(style["spacing"]))
    return box


def kicker(slide, text, x=M, y=0.55, color=RED, size=9, w=7.0):
    add_text(
        slide,
        x,
        y,
        w,
        0.25,
        [
            {
                "runs": [
                    (
                        text.upper(),
                        {
                            "font": SANS,
                            "size": size,
                            "bold": True,
                            "color": color,
                            "spacing": 180,
                        },
                    )
                ]
            }
        ],
    )


def heading(slide, text, x=M, y=0.82, w=11.6, size=37, color=INK, h=1.15):
    add_text(
        slide,
        x,
        y,
        w,
        h,
        [
            {
                "runs": [(text, {"font": SERIF, "size": size, "color": color})],
                "line": 0.98,
            }
        ],
    )


def body(slide, text, x, y, w, h, size=12, color=INK2, line=1.35, font=SANS):
    add_text(
        slide,
        x,
        y,
        w,
        h,
        [{"runs": [(text, {"font": font, "size": size, "color": color})], "line": line}],
    )


def strip_style(shape):
    """Verwijdert het thema-effect (schaduw) van een shape."""
    element = shape._element
    style = element.find(qn("p:style"))
    if style is not None:
        element.remove(style)
    sp_pr = element.spPr
    for tag in ("a:effectLst", "a:effectDag"):
        for child in sp_pr.findall(qn(tag)):
            sp_pr.remove(child)
    sp_pr.append(OxmlElement("a:effectLst"))


def rule(slide, x, y, w, color=LINE, width=0.75):
    height = max(0.006, width / 72)
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(height))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    strip_style(shape)
    return shape


def card(slide, x, y, w, h, fill=CARD, line=LINE, radius=0.055):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.color.rgb = line
    shape.line.width = Pt(0.75)
    try:
        shape.adjustments[0] = radius
    except Exception:
        pass
    strip_style(shape)
    return shape


def picture_fit(slide, path, x, y, w, h, border=True, alt=""):
    image = Image.open(path)
    iw, ih = image.size
    ratio = min(w / iw, h / ih)
    nw, nh = iw * ratio, ih * ratio
    nx, ny = x + (w - nw) / 2, y + (h - nh) / 2
    pic = slide.shapes.add_picture(str(path), Inches(nx), Inches(ny), Inches(nw), Inches(nh))
    if border:
        pic.line.color.rgb = LINE2
        pic.line.width = Pt(0.75)
    if alt:
        pic._element.nvPicPr.cNvPr.set("descr", alt)
    return pic, (nx, ny, nw, nh)


def arrow(slide, x1, y1, x2, y2, color=LINE2, width=1.0):
    connector = slide.shapes.add_connector(
        MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2)
    )
    connector.line.color.rgb = color
    connector.line.width = Pt(width)
    line = connector.line._get_or_add_ln()
    tail = OxmlElement("a:tailEnd")
    tail.set("type", "triangle")
    tail.set("w", "med")
    tail.set("len", "med")
    line.append(tail)
    strip_style(connector)
    return connector


def link(slide, x1, y1, x2, y2, color=LINE2, width=1.0):
    connector = slide.shapes.add_connector(
        MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2)
    )
    connector.line.color.rgb = color
    connector.line.width = Pt(width)
    strip_style(connector)
    return connector


def footer(slide, number, dark=False, label="AI Editor · Studio040 · Dylan Schuurman"):
    color = RGBColor(0x8A, 0x81, 0x73) if dark else MUTED
    line_color = RGBColor(0x3A, 0x34, 0x2C) if dark else LINE
    rule(slide, M, 7.03, W - 2 * M, line_color, 0.6)
    add_text(
        slide,
        M,
        7.1,
        8.0,
        0.22,
        [{"runs": [(label, {"font": SANS, "size": 7.5, "color": color})]}],
    )
    add_text(
        slide,
        W - M - 0.8,
        7.1,
        0.8,
        0.22,
        [
            {
                "runs": [(f"{number:02d}", {"font": MONO, "size": 7.5, "color": color})],
                "align": PP_ALIGN.RIGHT,
            }
        ],
    )


def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text


# ---------------------------------------------------------------------------
# 01 — titel
# ---------------------------------------------------------------------------

slide = new_slide()
panel = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(8.28), 0, Inches(W - 8.28), Inches(H))
panel.fill.solid()
panel.fill.fore_color.rgb = INK
panel.line.fill.background()
strip_style(panel)

kicker(slide, "Projectpresentatie · Studio040", y=0.95)
add_text(
    slide,
    0.85,
    1.2,
    7.1,
    1.3,
    [{"runs": [("AI Editor", {"font": SERIF, "size": 62, "color": INK})], "line": 0.95}],
)
add_text(
    slide,
    0.85,
    2.55,
    6.55,
    1.5,
    [
        {
            "runs": [
                (
                    "Van één artikel naar vier kanalen — met de redactie aan het stuur.",
                    {"font": SERIF, "size": 21, "italic": True, "color": INK2},
                )
            ],
            "line": 1.12,
        }
    ],
)
rule(slide, 0.85, 4.35, 2.1, RED, 1.2)
add_text(
    slide,
    0.85,
    4.6,
    6.2,
    0.9,
    [
        {
            "runs": [
                ("Dylan Schuurman", {"font": SANS, "size": 11, "bold": True, "color": INK}),
                ("  ·  Fontys Hogeschool ICT  ·  12 november 2026", {"font": SANS, "size": 11, "color": MUTED}),
            ]
        }
    ],
)
add_text(
    slide,
    0.85,
    5.05,
    6.2,
    0.8,
    [
        {
            "runs": [
                (
                    "Prototype  ·  React + Tauri  ·  DeepSeek + ElevenLabs",
                    {"font": MONO, "size": 8.5, "color": FAINT},
                )
            ]
        }
    ],
)

picture_fit(slide, ASSETS / "logo-lockup.png", 8.65, 2.5, 4.2, 1.35, border=False, alt="AI Editor logo")
rule(slide, 8.65, 4.05, 1.5, RED, 1.0)
add_text(
    slide,
    8.65,
    4.2,
    3.8,
    0.8,
    [
        {
            "runs": [
                (
                    "Eén verhaal. Vier kanalen.\nEen redactie die beslist.",
                    {"font": SERIF, "size": 13, "italic": True, "color": RGBColor(0xE8, 0xDF, 0xD0)},
                )
            ],
            "line": 1.25,
        }
    ],
)
add_text(
    slide,
    8.65,
    6.55,
    3.8,
    0.4,
    [
        {
            "runs": [
                ("Sprintdemo 1 · 30 oktober 2026", {"font": SANS, "size": 8, "color": RGBColor(0x8A, 0x81, 0x73)})
            ]
        }
    ],
)
notes(
    slide,
    "Goedemorgen. Ik ben Dylan en ik heb voor Studio040 een redactietool gebouwd: AI Editor. "
    "De tool maakt van één artikel vier kanalen, maar laat de regie bij de redactie. "
    "Vandaag vertel ik waarom dat nodig is, hoe het werkt, en wat ik ervan heb geleerd.",
)

# ---------------------------------------------------------------------------
# 02 — probleem
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Het probleem")
heading(slide, "Eén verhaal, vier keer opnieuw.")
stats = [
    ("12", "mensen op de redactie"),
    ("4", "kanalen per verhaal"),
    ("elke dag", "nieuw nieuws, zelfde werk"),
]
for index, (number, label) in enumerate(stats):
    x = 0.85 + index * 3.85
    add_text(
        slide,
        x,
        2.15,
        3.5,
        1.0,
        [{"runs": [(number, {"font": SERIF, "size": 60 if index < 2 else 44, "color": INK})]}],
        anchor=MSO_ANCHOR.BOTTOM,
    )
    add_text(
        slide,
        x,
        3.25,
        3.3,
        0.5,
        [{"runs": [(label, {"font": SANS, "size": 10, "color": MUTED})]}],
    )

rule(slide, 0.85, 3.95, 11.6, LINE, 0.75)
body(
    slide,
    "Studio040 maakt elk verhaal opnieuw voor de site, de app, de radio en de internationale inwoners. "
    "Niet omdat de techniek ontbreekt, maar omdat elke vorm handwerk is.",
    0.85,
    4.2,
    8.2,
    1.1,
    size=13.5,
)
body(
    slide,
    "De redactie is klein, de publicatiedruk is dagelijks en de verwachtingen zijn hoog.",
    9.3,
    4.2,
    3.15,
    1.1,
    size=11,
    color=MUTED,
)
quote_box = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.85), Inches(5.75), Inches(0.06), Inches(0.8))
quote_box.fill.solid()
quote_box.fill.fore_color.rgb = RED
quote_box.line.fill.background()
strip_style(quote_box)
add_text(
    slide,
    1.1,
    5.72,
    11.0,
    0.9,
    [
        {
            "runs": [
                (
                    "“Dat is geen technisch probleem. Dat is een tijdprobleem.”",
                    {"font": SERIF, "size": 20, "italic": True, "color": INK},
                )
            ]
        }
    ],
)
footer(slide, 2)
notes(
    slide,
    "Dit is de kern. De redactie van Studio040 is klein: twaalf mensen. Elk verhaal moet vier keer opnieuw: "
    "voor de site, de app, de radio en de internationals. Dat is geen technisch probleem, maar een tijdprobleem. "
    "De vraag is dus niet ‘kan AI tekst maken’, maar ‘kan AI tijd teruggeven zonder kwaliteit te verliezen’.",
)

# ---------------------------------------------------------------------------
# 03 — de vraag
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "De vraag")
add_text(
    slide,
    0.85,
    1.25,
    11.6,
    2.4,
    [
        {
            "runs": [
                (
                    "Kan AI de redactie tijd geven zonder dat de redactie de controle verliest?",
                    {"font": SERIF, "size": 38, "color": INK},
                )
            ],
            "line": 1.05,
        }
    ],
)
body(
    slide,
    "De makkelijke versie is een knop die alles automatisch publiceert. Die wilde ik niet maken. "
    "De tool moet sneller zijn dan handwerk, maar nooit de verantwoordelijkheid overnemen.",
    0.85,
    3.55,
    7.2,
    1.0,
    size=12,
    color=MUTED,
)

conditions = [
    ("01", "Feiten blijven feiten", "Namen, plaatsen en bedragen komen letterlijk uit de bron."),
    ("02", "Een mens beslist", "Geen publicatie zonder goedkeuring van de redactie."),
    ("03", "Alles is herleidbaar", "Bron, model, tijd en controles blijven zichtbaar."),
]
for index, (number, title, text) in enumerate(conditions):
    x = 0.85 + index * 3.95
    card(slide, x, 4.55, 3.65, 1.75)
    add_text(slide, x + 0.22, 4.72, 0.6, 0.3, [{"runs": [(number, {"font": MONO, "size": 9, "color": RED})]}])
    add_text(
        slide,
        x + 0.22,
        4.95,
        3.2,
        0.4,
        [{"runs": [(title, {"font": SERIF, "size": 15, "color": INK})]}],
    )
    add_text(
        slide,
        x + 0.22,
        5.33,
        3.2,
        0.8,
        [{"runs": [(text, {"font": SANS, "size": 10, "color": MUTED})], "line": 1.3}],
    )
footer(slide, 3)
notes(
    slide,
    "Daarom heb ik drie randvoorwaarden vooraf vastgelegd. Feiten moeten uit de bron komen, een mens beslist, "
    "en achteraf moet je kunnen zien wat de tool heeft gedaan. Die drie voorwaarden zitten niet in de prompt alleen, "
    "maar in de hele flow: checks, goedkeuring en herkomst.",
)

# ---------------------------------------------------------------------------
# 04 — oplossing
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "De oplossing")
heading(slide, "Vier kanalen uit één bron.")
card(slide, 0.85, 2.45, 2.45, 2.35)
add_text(slide, 1.05, 2.62, 2.0, 0.25, [{"runs": [("BRON", {"font": SANS, "size": 8, "bold": True, "color": RED, "spacing": 160})]}])
add_text(
    slide,
    1.05,
    2.95,
    2.0,
    1.2,
    [{"runs": [("Eén artikel", {"font": SERIF, "size": 23, "color": INK})], "line": 1.0}],
)
add_text(
    slide,
    1.05,
    4.35,
    2.0,
    0.3,
    [{"runs": [("RSS of geplakt", {"font": SANS, "size": 9, "color": MUTED})]}],
)

channels = [
    ("Pushmelding", "max. 200 tekens"),
    ("Tekst", "vijf bullets + diep"),
    ("Engels", "voor internationals"),
    ("Radio", "script met tijdcodes"),
]
for index, (name, description) in enumerate(channels):
    y = 2.35 + index * 0.75
    card(slide, 4.1, y, 3.2, 0.62, fill=CARD)
    add_text(slide, 4.28, y + 0.11, 1.6, 0.28, [{"runs": [(name, {"font": SANS, "size": 10.5, "bold": True, "color": INK})]}])
    add_text(slide, 6.0, y + 0.12, 1.15, 0.28, [{"runs": [(description, {"font": SANS, "size": 8.5, "color": MUTED})]}])

arrow(slide, 3.33, 3.78, 3.93, 3.78)
link(slide, 3.95, 2.35, 3.95, 5.22, LINE2, 0.9)
for center in (2.66, 3.41, 4.16, 4.91):
    link(slide, 3.95, center, 4.08, center, LINE2, 0.9)
link(slide, 7.42, 2.35, 7.42, 5.22, LINE2, 0.9)
arrow(slide, 7.42, 3.78, 7.8, 3.78)

gate = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(7.85), Inches(2.85), Inches(1.95), Inches(1.55))
gate.fill.solid()
gate.fill.fore_color.rgb = PAPER
gate.line.color.rgb = RED
gate.line.width = Pt(1.2)
strip_style(gate)
add_text(slide, 8.02, 3.0, 1.6, 0.25, [{"runs": [("REDACTIE", {"font": SANS, "size": 7.5, "bold": True, "color": RED, "spacing": 140})]}])
add_text(
    slide,
    8.02,
    3.28,
    1.6,
    0.8,
    [{"runs": [("Klaar voor publicatie", {"font": SERIF, "size": 14, "color": INK})], "line": 1.15}],
)
arrow(slide, 9.85, 3.62, 10.25, 3.62)

site = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(10.35), Inches(2.85), Inches(2.15), Inches(1.55))
site.fill.solid()
site.fill.fore_color.rgb = INK
site.line.fill.background()
strip_style(site)
add_text(slide, 10.55, 3.0, 1.8, 0.25, [{"runs": [("SITE", {"font": SANS, "size": 7.5, "bold": True, "color": RED_LIGHT, "spacing": 140})]}])
add_text(
    slide,
    10.55,
    3.28,
    1.75,
    0.8,
    [{"runs": [("NL/EN, audio en reel", {"font": SERIF, "size": 14, "color": PAPER})], "line": 1.15}],
)
body(
    slide,
    "Dezelfde feiten. Een andere drager. De redactie beslist.",
    0.85,
    5.55,
    9.0,
    0.5,
    size=16,
    color=INK2,
    font=SERIF,
)
body(
    slide,
    "De tool maakt de vormen; de redactie kiest wat naar buiten gaat.",
    0.85,
    6.05,
    9.5,
    0.6,
    size=10.5,
    color=MUTED,
)
footer(slide, 4)
notes(
    slide,
    "De oplossing is één bron met vier uitgangen: een pushmelding, drie tekstlengtes, een Engelse versie en een radioscript. "
    "Tussen de tool en de site zit bewust een menselijke poort. De tool mag voorstellen doen, maar niet publiceren.",
)

# ---------------------------------------------------------------------------
# 05 — flow
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Zo werkt het")
heading(slide, "Vijf stappen, geen tovenarij.")
steps = [
    ("01", "Plakken", "Een artikel of een item uit de RSS-feed."),
    ("02", "Blokken", "Wie, wat, waar, geld, citaat en tijdvak."),
    ("03", "Vier vormen", "Push, tekst, Engels en radio uit dezelfde blokken."),
    ("04", "Controleren", "Zes checks en het oordeel van de redactie."),
    ("05", "Publiceren", "Eerst de site, direct daarna de reel."),
]
rule(slide, 0.85, 2.05, 11.6, LINE, 0.75)
for index, (number, title, text) in enumerate(steps):
    x = 0.85 + index * 2.38
    add_text(slide, x, 2.25, 0.6, 0.3, [{"runs": [(number, {"font": MONO, "size": 10, "color": RED})]}])
    add_text(slide, x, 2.55, 2.1, 0.45, [{"runs": [(title, {"font": SERIF, "size": 18, "color": INK})]}])
    add_text(
        slide,
        x,
        3.05,
        2.05,
        1.2,
        [{"runs": [(text, {"font": SANS, "size": 10, "color": MUTED})], "line": 1.35}],
    )
    if index < 4:
        add_text(slide, x + 2.05, 2.25, 0.3, 0.3, [{"runs": [("→", {"font": SANS, "size": 10, "color": FAINT})]}])

card(slide, 0.85, 4.55, 11.6, 0.8)
add_text(
    slide,
    1.1,
    4.72,
    9.8,
    0.9,
    [
        {
            "runs": [
                ("Sneltoetsen: ", {"font": SANS, "size": 10, "bold": True, "color": INK}),
                ("Ctrl+Enter", {"font": MONO, "size": 9.5, "color": INK}),
                ("  maken   ·   ", {"font": SANS, "size": 10, "color": MUTED}),
                ("Ctrl+Shift+Enter", {"font": MONO, "size": 9.5, "color": INK}),
                ("  goedkeuren   ·   ", {"font": SANS, "size": 10, "color": MUTED}),
                ("Ctrl+P", {"font": MONO, "size": 9.5, "color": INK}),
                ("  publiceren", {"font": SANS, "size": 10, "color": MUTED}),
            ]
        }
    ],
)
add_text(
    slide,
    1.1,
    4.98,
    10.8,
    0.3,
    [
        {
            "runs": [
                (
                    "De hele flow zit in één venster; de testsite opent automatisch in de browser.",
                    {"font": SANS, "size": 10, "color": MUTED},
                )
            ]
        }
    ],
)
footer(slide, 5)
notes(
    slide,
    "In vijf stappen: plakken, blokken, vier vormen, controleren en publiceren. De blokken zijn belangrijk: "
    "de tool haalt eerst de kern eruit en maakt daarna pas de vormen. Zo blijven alle versies op dezelfde feiten gebaseerd. "
    "De sneltoetsen heb ik toegevoegd zodat je tijdens een demo of op de redactie niet hoeft te zoeken.",
)

# ---------------------------------------------------------------------------
# 06 — werkbank
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "De werkbank")
heading(slide, "Drie lengtes, één verhaal.", size=32, h=0.9)
picture_fit(
    slide,
    ASSETS / "werkbank.png",
    0.85,
    1.55,
    8.4,
    5.31,
    alt="Werkbank met pushmelding, vijf bullets en diepe tekst",
)
annotations = [
    ("1", "Blokken", "Wie, wat, waar, geld en citaat worden direct uit de bron gehaald."),
    ("2", "Drie lengtes", "Push van 169 tekens, vijf bullets en 131 woorden diep."),
    ("3", "Controles", "Namen, bedragen en lengte worden naast de bron gelegd."),
]
for index, (number, title, text) in enumerate(annotations):
    y = 1.65 + index * 1.5
    add_text(slide, 9.55, y, 0.3, 0.3, [{"runs": [(number, {"font": MONO, "size": 9, "color": RED})]}])
    add_text(slide, 9.85, y - 0.03, 2.6, 0.35, [{"runs": [(title, {"font": SERIF, "size": 15, "color": INK})]}])
    add_text(
        slide,
        9.85,
        y + 0.32,
        2.65,
        1.0,
        [{"runs": [(text, {"font": SANS, "size": 9.5, "color": MUTED})], "line": 1.35}],
    )
add_text(
    slide,
    9.55,
    6.3,
    2.95,
    0.4,
    [{"runs": [("Screenshot: AI Editor, 12 november 2026", {"font": SANS, "size": 7.5, "color": FAINT})]}],
)
footer(slide, 6)
notes(
    slide,
    "Dit is de werkbank. Links de bron, rechts de uitvoer. De tool laat meteen drie lengtes zien: een push van 169 tekens, "
    "vijf bullets en een diepe tekst. Onderaan staan de controles. In deze run geeft de tool een waarschuwing bij een "
    "afgekorte naam: ‘Van der Laan’ in plaats van ‘Maartje van der Laan’. Dat is precies de bedoeling — de redactie ziet het "
    "en beslist.",
)

# ---------------------------------------------------------------------------
# 07 — controle
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Controle")
heading(slide, "Vertrouwen is een knop, geen belofte.", size=33, h=1.0)
promises = [
    ("01", "Hij verzint niets", "Namen, plaatsen en getallen worden naast het origineel gelegd. Klopt een getal niet, dan gaat het niet door."),
    ("02", "Jij beslist", "De knop naar buiten is van een mens. Geen publicatie zonder goedkeuring."),
    ("03", "Je kunt het nalezen", "Van elk artikel worden bron, model, tijd en controles vastgelegd."),
]
for index, (number, title, text) in enumerate(promises):
    y = 1.65 + index * 1.25
    add_text(slide, 0.85, y, 0.4, 0.3, [{"runs": [(number, {"font": MONO, "size": 9, "color": RED})]}])
    add_text(slide, 1.3, y - 0.04, 3.0, 0.35, [{"runs": [(title, {"font": SERIF, "size": 17, "color": INK})]}])
    add_text(
        slide,
        1.3,
        y + 0.32,
        4.2,
        0.9,
        [{"runs": [(text, {"font": SANS, "size": 9.5, "color": MUTED})], "line": 1.35}],
    )

quote_box = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.85), Inches(5.55), Inches(0.06), Inches(0.75))
quote_box.fill.solid()
quote_box.fill.fore_color.rgb = RED
quote_box.line.fill.background()
strip_style(quote_box)
add_text(
    slide,
    1.1,
    5.52,
    4.8,
    0.9,
    [
        {
            "runs": [
                ("“Klopt een getal niet, dan gaat het niet door.”", {"font": SERIF, "size": 15, "italic": True, "color": INK})
            ],
            "line": 1.15,
        }
    ],
)

pic, rect = picture_fit(slide, ASSETS / "provenance.png", 6.5, 1.62, 6.0, 2.2, alt="AI-label en herkomst op de testsite")
add_text(
    slide,
    6.45,
    3.9,
    6.1,
    0.3,
    [{"runs": [("Het AI-label en de herkomst op de testsite", {"font": SANS, "size": 8.5, "color": MUTED})]}],
)
card(slide, 6.45, 4.35, 5.95, 1.05)
add_text(slide, 6.62, 4.47, 5.6, 0.22, [{"runs": [("ZES CONTROLES", {"font": SANS, "size": 7.5, "bold": True, "color": RED, "spacing": 140})]}])
add_text(
    slide,
    6.62,
    4.7,
    5.6,
    0.55,
    [
        {
            "runs": [
                ("Push binnen 200  ·  vijf bullets  ·  bedragen  ·  namen  ·  audiolengte  ·  Engels", {"font": SANS, "size": 9.5, "color": INK2})
            ],
            "line": 1.35,
        }
    ],
)
footer(slide, 7)
notes(
    slide,
    "Vertrouwen is hier geen belofte maar een knop. De tool controleert zes dingen: lengte van de push, aantal bullets, "
    "bedragen, namen, audiolengte en de Engelse versie. Bij een rode controle blijft de knop ‘Klaar voor redactie’ uit. "
    "Op de site staat vervolgens wat er is gebeurd: bron, model, tijd en hoeveel controles goed gingen.",
)

# ---------------------------------------------------------------------------
# 08 — publicatie
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Publiceren")
heading(slide, "Eerst het artikel, dan de reel.", size=33)
picture_fit(
    slide,
    ASSETS / "publicatie-published.png",
    0.7,
    1.55,
    8.2,
    5.25,
    alt="Publicatievenster met preview van de testsite",
)
timeline = [
    ("0 s", "Artikel staat op de testsite, in NL en EN."),
    ("~8 s", "Reel met vier scènes verschijnt in de feed."),
    ("daarna", "Audio en herkomst blijven eraan gekoppeld."),
]
for index, (time, text) in enumerate(timeline):
    y = 1.7 + index * 1.35
    add_text(slide, 9.25, y, 0.8, 0.3, [{"runs": [(time, {"font": MONO, "size": 9, "color": RED})]}])
    add_text(
        slide,
        9.25,
        y + 0.28,
        3.2,
        0.8,
        [{"runs": [(text, {"font": SANS, "size": 10, "color": INK2})], "line": 1.35}],
    )
card(slide, 9.2, 5.75, 3.15, 0.95, fill=RGBColor(0xF7, 0xE6, 0xE1), line=RGBColor(0xEE, 0xD3, 0xCB))
add_text(
    slide,
    9.38,
    5.9,
    2.85,
    0.7,
    [
        {
            "runs": [
                ("De knop is pas actief na goedkeuring.", {"font": SANS, "size": 9.5, "bold": True, "color": RGBColor(0x8E, 0x1C, 0x12)})
            ],
            "line": 1.3,
        }
    ],
)
footer(slide, 8)
notes(
    slide,
    "Publiceren is bewust in twee stappen: eerst het artikel, dan de reel. Het artikel staat er direct, de reel volgt "
    "een paar seconden later. In de app zie je de status: ‘artikel staat op de testsite’ en daarna ‘reel staat erbij’. "
    "De publicatieknop is disabled tot de redactie heeft goedgekeurd.",
)

# ---------------------------------------------------------------------------
# 09 — testsite
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "De testsite")
heading(slide, "Een testsite die zich gedraagt als de echte.", size=32, h=0.95)
picture_fit(
    slide,
    ASSETS / "site-home.png",
    0.85,
    1.55,
    8.4,
    5.37,
    alt="Homepage van de testsite met glass-dashboard en nieuwsfeed",
)
bullets = [
    ("Zelfde uitstraling", "Crème, rood en serif — zoals Studio040."),
    ("Zichtbaar testlabel", "De zwarte balk maakt duidelijk: geen echte publicatie."),
    ("Glass-dashboard", "Artikelen, reels en audio in één oogopslag."),
    ("AI-label en herkomst", "Bij elk artikel, niet weggestopt."),
]
for index, (title, text) in enumerate(bullets):
    y = 1.7 + index * 1.15
    add_text(slide, 9.45, y, 3.2, 0.35, [{"runs": [(title, {"font": SERIF, "size": 14, "color": INK})]}])
    add_text(
        slide,
        9.45,
        y + 0.3,
        3.1,
        0.7,
        [{"runs": [(text, {"font": SANS, "size": 9, "color": MUTED})], "line": 1.3}],
    )
add_text(
    slide,
    9.45,
    6.35,
    3.1,
    0.4,
    [{"runs": [("127.0.0.1:8787 · automatisch geopend", {"font": MONO, "size": 7.5, "color": FAINT})]}],
)
footer(slide, 9)
notes(
    slide,
    "De testsite ziet eruit als Studio040, maar is duidelijk een testomgeving. Het dashboard is glassmorphic: zachte "
    "gradiënten, doorschijnende kaarten. Daaronder de feed. Elk artikel heeft een AI-label en een herkomstblok. "
    "De site werkt zichzelf bij: publish je in de app, dan verschijnt het artikel binnen enkele seconden.",
)

# ---------------------------------------------------------------------------
# 10 — reels
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Reels")
heading(slide, "Het verhaal in vier scènes.", size=33)
picture_fit(
    slide,
    ASSETS / "reels.png",
    0.85,
    1.55,
    8.4,
    5.37,
    alt="Verticale reel-feed met een nieuwsreel",
)
scenes = [
    ("01", "Intro", "Kop en rubriek, groot in beeld."),
    ("02", "Cijfer", "Eén bedrag of getal uit het artikel."),
    ("03", "Citaat", "Letterlijk citaat, of de sterkste zin."),
    ("04", "Outro", "‘Lees het hele verhaal’ met Studio040."),
]
for index, (number, title, text) in enumerate(scenes):
    y = 1.68 + index * 1.12
    add_text(slide, 9.45, y, 0.3, 0.3, [{"runs": [(number, {"font": MONO, "size": 8.5, "color": RED})]}])
    add_text(slide, 9.7, y - 0.03, 3.0, 0.3, [{"runs": [(title, {"font": SANS, "size": 10, "bold": True, "color": INK})]}])
    add_text(
        slide,
        9.7,
        y + 0.26,
        3.05,
        0.55,
        [{"runs": [(text, {"font": SANS, "size": 8.5, "color": MUTED})], "line": 1.3}],
    )
body(
    slide,
    "DeepSeek schrijft de scènes; de site animeert ze met CSS. Geen video, wel beweging.",
    9.45,
    6.0,
    3.2,
    0.8,
    size=9.5,
    color=MUTED,
)
footer(slide, 10)
notes(
    slide,
    "De reel-feed is een verticale feed zoals je die kent van sociale media. Elke reel heeft vier scènes: een opening, "
    "een cijfer, een citaat en een afsluiting. DeepSeek schrijft de scènes op basis van het artikel; de site speelt ze af "
    "met CSS-animaties. Het is dus geen gerenderde video, maar echte web-motion — snel en zonder videobestand.",
)

# ---------------------------------------------------------------------------
# 11 — audio
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Audio")
heading(slide, "Een script dat de studio kan voorlezen.", size=32, h=0.95)
picture_fit(
    slide,
    ASSETS / "audio.png",
    0.85,
    1.55,
    8.4,
    5.32,
    alt="Audioscript met tijdcodes en ElevenLabs-speler",
)
audio_points = [
    ("Tijdcodes per zin", "De redactie ziet meteen hoe lang het duurt."),
    ("Bedragen voluit", "‘Twee miljoen vierhonderdduizend euro’."),
    ("Stem van ElevenLabs", "Dylan, Nederlands, multilingual v2."),
    ("Kosten zichtbaar", "525 tekens ≈ 0:31 audio."),
]
for index, (title, text) in enumerate(audio_points):
    y = 1.7 + index * 1.12
    add_text(slide, 9.45, y, 3.2, 0.35, [{"runs": [(title, {"font": SERIF, "size": 13.5, "color": INK})]}])
    add_text(
        slide,
        9.45,
        y + 0.3,
        3.15,
        0.7,
        [{"runs": [(text, {"font": SANS, "size": 9, "color": MUTED})], "line": 1.3}],
    )
body(
    slide,
    "Het script is de basis; de stem is de laatste stap.",
    9.45,
    6.12,
    3.15,
    0.5,
    size=9,
    color=FAINT,
)
footer(slide, 11)
notes(
    slide,
    "Voor de radio maakt de tool een script met tijdcodes. Bedragen worden voluit geschreven, zodat de nieuwslezer ze "
    "goed uitspreekt. Met één klik gaat het script naar ElevenLabs en krijg je audio terug. De teller laat zien hoeveel "
    "tekens je gebruikt; dat is meteen het kostenplaatje.",
)

# ---------------------------------------------------------------------------
# 12 — architectuur
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Architectuur")
heading(slide, "Lokaal waar het kan, extern waar het moet.", size=32, h=0.95)

boxes = [
    (0.85, 1.85, 3.4, 1.45, "FRONTEND", "React + Vite", "vier tabbladen, één state"),
    (4.65, 1.85, 3.6, 1.45, "DESKTOP", "Tauri + Rust", "commands, bestanden, server"),
    (8.65, 1.85, 3.7, 1.45, "EXTERN", "DeepSeek + ElevenLabs", "tekst, scènes en audio"),
    (0.85, 4.05, 3.4, 1.25, "OPSLAG", "JSON in AppData", "config, runs, articles"),
    (4.65, 4.05, 3.6, 1.25, "TESTSITE", "127.0.0.1:8787", "HTML/CSS/JS, automatisch"),
    (8.65, 4.05, 3.7, 1.25, "BROWSER", "Chrome", "opent bij het starten"),
]
for x, y, w, h, label, title, sub in boxes:
    card(slide, x, y, w, h)
    add_text(slide, x + 0.2, y + 0.15, w - 0.4, 0.22, [{"runs": [(label, {"font": SANS, "size": 7, "bold": True, "color": RED, "spacing": 140})]}])
    add_text(slide, x + 0.2, y + 0.4, w - 0.4, 0.35, [{"runs": [(title, {"font": SERIF, "size": 14, "color": INK})]}])
    add_text(slide, x + 0.2, y + 0.76, w - 0.4, 0.3, [{"runs": [(sub, {"font": SANS, "size": 8, "color": MUTED})]}])

arrow(slide, 4.3, 2.55, 4.6, 2.55)
arrow(slide, 8.3, 2.55, 8.6, 2.55)
arrow(slide, 6.4, 3.35, 6.4, 4.0)
arrow(slide, 8.3, 4.65, 8.6, 4.65)
arrow(slide, 4.6, 4.65, 4.32, 4.65)

body(
    slide,
    "Eén binary, één datamap, geen cloud voor de demo. Sleutels blijven lokaal; alleen tekst gaat naar het model.",
    0.85,
    5.8,
    11.5,
    0.7,
    size=11.5,
    color=INK2,
)
body(
    slide,
    "De testsite is een klein Rust-proces in de app zelf. Daardoor werkt publiceren ook zonder internet.",
    0.85,
    6.2,
    11.5,
    0.5,
    size=9.5,
    color=MUTED,
)
footer(slide, 12)
notes(
    slide,
    "De architectuur is bewust simpel. De React-frontend praat met Tauri, en Tauri regelt alles wat lokaal moet: "
    "bestanden, de testsite op poort 8787 en de aanroepen naar DeepSeek en ElevenLabs. De data staat in één map onder "
    "AppData. Daardoor kun je de app back-uppen door één map te kopiëren, en werkt de demo ook als de cloud even traag is.",
)

# ---------------------------------------------------------------------------
# 13 — afwegingen
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Afwegingen")
heading(slide, "Waarom deze keuzes?", size=34)
choices = [
    ("Tauri, geen Electron", "Klein, snel en gebruikt de webview van Windows. Nadeel: een kleiner ecosysteem."),
    ("DeepSeek, geen eigen model", "Goede kwaliteit voor weinig geld. Nadeel: afhankelijk van een externe dienst."),
    ("Lokaal, geen cloud", "Privacy en een demo die blijft werken. Nadeel: geen multi-user."),
    ("Mens, geen autopilot", "Betrouwbaarheid boven snelheid. Nadeel: één extra handeling."),
]
for index, (title, text) in enumerate(choices):
    col = index % 2
    row = index // 2
    x = 0.85 + col * 5.85
    y = 1.8 + row * 1.6
    card(slide, x, y, 5.55, 1.3)
    add_text(slide, x + 0.25, y + 0.18, 5.0, 0.4, [{"runs": [(title, {"font": SERIF, "size": 17, "color": INK})]}])
    add_text(
        slide,
        x + 0.25,
        y + 0.58,
        5.0,
        0.65,
        [{"runs": [(text, {"font": SANS, "size": 10, "color": MUTED})], "line": 1.4}],
    )
body(
    slide,
    "Elke keuze is een ruil; die heb ik bewust gemaakt en in de demo zichtbaar gehouden.",
    0.85,
    6.0,
    11.2,
    0.5,
    size=11,
    color=MUTED,
)
footer(slide, 13)
notes(
    slide,
    "Elke keuze heeft een prijs. Tauri is klein en snel, maar minder volwassen dan Electron. DeepSeek is goedkoop en goed, "
    "maar je levert wel een stukje controle in. Lokaal houdt de demo en de privacy intact, maar het is geen multi-user "
    "platform. En de menselijke poort kost een handeling — die heb ik bewust overgehouden.",
)

# ---------------------------------------------------------------------------
# 14 — resultaat
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Resultaat")
heading(slide, "Wat er nu staat.", size=34)
metrics = [
    ("5", "stukken per artikel"),
    ("6", "controles"),
    ("4", "reel-scènes"),
    ("4,3 s", "generatie"),
    ("2", "demo-artikelen"),
    ("0", "sleutels in de frontend"),
]
for index, (number, label) in enumerate(metrics):
    col = index % 3
    row = index // 3
    x = 0.85 + col * 3.9
    y = 1.65 + row * 1.35
    add_text(slide, x, y, 3.4, 0.55, [{"runs": [(number, {"font": SERIF, "size": 30, "color": INK})]}])
    add_text(slide, x, y + 0.62, 3.3, 0.3, [{"runs": [(label, {"font": SANS, "size": 8.5, "color": MUTED})]}])

rule(slide, 0.85, 4.55, 5.6, LINE, 0.75)
add_text(slide, 0.85, 4.7, 5.4, 0.3, [{"runs": [("WERKT", {"font": SANS, "size": 8, "bold": True, "color": GREEN, "spacing": 140})]}])
works = [
    "Vier kanalen uit één artikel",
    "Zes controles en menselijke goedkeuring",
    "Publiceren op de testsite, direct",
    "Reel-feed en audio per artikel",
    "NL/EN, AI-label en herkomst",
    "Persistent na herstart",
]
for index, item in enumerate(works):
    add_text(slide, 0.85, 5.05 + index * 0.29, 5.4, 0.3, [{"runs": [("—  " + item, {"font": SANS, "size": 9.5, "color": INK2})]}])

rule(slide, 6.95, 4.55, 5.5, LINE, 0.75)
add_text(slide, 6.95, 4.7, 5.2, 0.3, [{"runs": [("NOG NIET", {"font": SANS, "size": 8, "bold": True, "color": RED, "spacing": 140})]}])
not_yet = [
    "Video in plaats van motion-visuals",
    "Koppeling met het echte CMS",
    "Meerdere gebruikers en rechten",
    "Code signing voor Windows",
]
for index, item in enumerate(not_yet):
    add_text(slide, 6.95, 5.05 + index * 0.29, 5.4, 0.3, [{"runs": [("—  " + item, {"font": SANS, "size": 9.5, "color": MUTED})]}])
footer(slide, 14)
notes(
    slide,
    "Wat er nu staat: vijf stukken per artikel, zes controles, vier reel-scènes en ongeveer vier seconden generatie. "
    "De app heeft twee demo-artikelen met audio en reel, en de gegevens blijven bewaard na een herstart. "
    "Wat nog niet af is: echte video, een CMS-koppeling, multi-user en code signing. Dat benoem ik liever eerlijk.",
)

# ---------------------------------------------------------------------------
# 15 — reflectie
# ---------------------------------------------------------------------------

slide = new_slide()
kicker(slide, "Reflectie")
heading(slide, "Wat ik hiervan meeneem.", size=34)
lessons = [
    ("01", "AI is geen eindredacteur", "De waarde zit niet in het model, maar in de validatie en de menselijke poort eromheen."),
    ("02", "Prompten is ontwerpen", "Structuur, voorbeelden, fallbacks en checks bepalen de kwaliteit meer dan één goede prompt."),
    ("03", "Een demo is ook een product", "Snelstart, seeded data, een wiki en eerlijke beperkingen horen bij de oplevering."),
]
for index, (number, title, text) in enumerate(lessons):
    y = 1.65 + index * 1.3
    add_text(slide, 0.85, y, 0.4, 0.3, [{"runs": [(number, {"font": MONO, "size": 9, "color": RED})]}])
    add_text(slide, 1.3, y - 0.04, 5.2, 0.35, [{"runs": [(title, {"font": SERIF, "size": 17, "color": INK})]}])
    add_text(
        slide,
        1.3,
        y + 0.33,
        5.0,
        0.8,
        [{"runs": [(text, {"font": SANS, "size": 9.5, "color": MUTED})], "line": 1.35}],
    )

rule(slide, 6.95, 1.6, 5.5, LINE, 0.75)
add_text(slide, 6.95, 1.72, 5.2, 0.3, [{"runs": [("VOLGENDE STAPPEN", {"font": SANS, "size": 8, "bold": True, "color": RED, "spacing": 140})]}])
next_steps = [
    "Reel als echte video exporteren",
    "Archief doorzoekbaar maken",
    "Aansluiten op het CMS van Studio040",
    "Windows-build ondertekenen",
]
for index, item in enumerate(next_steps):
    add_text(slide, 6.95, 2.1 + index * 0.45, 5.4, 0.3, [{"runs": [("→  " + item, {"font": SANS, "size": 10, "color": INK2})]}])

add_text(
    slide,
    6.95,
    4.35,
    5.4,
    0.3,
    [{"runs": [("BRONNEN", {"font": SANS, "size": 8, "bold": True, "color": FAINT, "spacing": 140})]}],
)
body(
    slide,
    "Gesprekken met Studio040 (sprintdemo 1) · DeepSeek API-documentatie · ElevenLabs API-documentatie · Tauri 2-documentatie · eigen testruns.",
    6.95,
    4.62,
    5.4,
    1.0,
    size=8.5,
    color=MUTED,
)
footer(slide, 15)
notes(
    slide,
    "Drie dingen heb ik geleerd. Ten eerste: AI is geen eindredacteur; de waarde zit in de controle eromheen. "
    "Ten tweede: prompten is ontwerpen — structuur en fallbacks doen meer dan een slimme zin. "
    "Ten derde: een demo is ook een product; snelstarten, voorbeelddata en eerlijke beperkingen horen erbij. "
    "Volgende stappen zijn video, archief, CMS en signing.",
)

# ---------------------------------------------------------------------------
# 16 — slot
# ---------------------------------------------------------------------------

slide = new_slide(dark=True)
kicker(slide, "Tot slot", color=RED_LIGHT, y=0.95)
add_text(
    slide,
    0.85,
    1.5,
    9.0,
    1.3,
    [{"runs": [("Vragen?", {"font": SERIF, "size": 68, "color": PAPER})], "line": 0.95}],
)
rule(slide, 0.85, 3.15, 2.2, RED, 1.2)
add_text(
    slide,
    0.85,
    3.45,
    8.6,
    1.2,
    [
        {
            "runs": [
                (
                    "AI Editor maakt het werk sneller,\nmaar laat de beslissing bij de redactie.",
                    {"font": SERIF, "size": 19, "italic": True, "color": RGBColor(0xE8, 0xDF, 0xD0)},
                )
            ],
            "line": 1.25,
        }
    ],
)
add_text(
    slide,
    0.85,
    5.5,
    6.0,
    1.0,
    [
        {"runs": [("Dylan Schuurman", {"font": SANS, "size": 10, "bold": True, "color": PAPER})]},
        {"runs": [("Fontys Hogeschool ICT · 12 november 2026", {"font": SANS, "size": 9, "color": RGBColor(0xB8, 0xAE, 0x9D)})], "space_before": 3},
    ],
)
add_text(
    slide,
    8.9,
    6.3,
    3.6,
    0.5,
    [
        {
            "runs": [("127.0.0.1:8787", {"font": MONO, "size": 9, "color": RGBColor(0xB8, 0xAE, 0x9D)})],
            "align": PP_ALIGN.RIGHT,
        }
    ],
)
footer(slide, 16, dark=True)
notes(
    slide,
    "Daarmee sluit ik af. De tool is te demoën op localhost:8787; de app staat op de laptop. "
    "Ik hoor graag waar jullie vragen over hebben — over de AI-keuzes, de validatie of het ontwerp.",
)

# ---------------------------------------------------------------------------
# metadata + opslaan
# ---------------------------------------------------------------------------

core = prs.core_properties
core.title = "AI Editor — van één artikel naar vier kanalen"
core.author = "Dylan Schuurman"
core.subject = "Projectpresentatie Studio040"
core.keywords = "AI Editor, Studio040, redactietool, Tauri, React, DeepSeek, ElevenLabs"
core.comments = "Presentatie met sprekersnotities. Screenshots uit de werkende app en testsite."

prs.save(OUT)
print(f"opgeslagen: {OUT} ({OUT.stat().st_size // 1024} KB, {len(prs.slides)} slides)")
