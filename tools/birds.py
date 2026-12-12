"""Turns the reference bird photos into line-art PNGs for the bingo border.

    python3 tools/birds.py WAXWING.jpg SPARROW.jpg

Each bird is cut out of its photo (GrabCut, seeded with a hand-traced
outline), its outline and the strongest edges inside it become ink lines,
the eye is drawn in, and the result is saved as birds/<name>.png: black
lines on white inside the bird, transparent outside, facing the way it sits
on the card. The grip point (where the feet hold the perch) is printed, in
the PNG's pixels, for pnw-art.js.
"""
import sys, json
import cv2
import numpy as np

UP = 2  # work at twice the photo's resolution for smoother lines

BIRDS = {
    "waxwing": dict(
        outline=[[676,172],[640,190],[605,205],[595,230],[590,260],[590,330],[585,400],[570,460],[545,510],[500,552],[470,575],[440,592],[400,610],
            [330,640],[300,660],[280,690],[258,760],[238,820],[230,852],[204,852],[210,800],[220,720],[228,662],[175,684],[168,670],[200,620],[225,580],
            [240,520],[250,470],[265,420],[290,370],[330,320],[380,280],[420,250],[450,215],[470,180],[478,150],[455,118],[420,95],
            [450,75],[480,60],[510,55],[540,75],[570,100],[600,130],[630,155],[650,160]],
        # The crest is feathery and easily lost to the background: keep it.
        keep=[],
        # The crest's fine tips are lost to the background: draw it as traced.
        crest=[[604,142],[585,114],[560,86],[535,66],[512,56],[490,56],[466,62],[478,70],[446,74],[462,84],[426,88],[452,98],[416,100],[455,114],[478,142]],
        eye=(557, 173, 13), eyering=False, grip=(468, 584), mirror=True),
    "sparrow": dict(
        outline=[[786,186],[740,197],[712,200],[700,215],[705,245],[715,300],[712,360],[695,420],[670,480],[640,520],[590,565],[560,585],[540,598],
            [500,600],[450,600],[400,605],[360,630],[330,650],[300,650],[285,700],[272,757],[205,757],[230,690],[250,620],[255,560],[260,500],[280,420],[310,350],
            [350,300],[400,250],[450,200],[490,160],[530,130],[570,112],[620,105],[670,110],[700,130],[715,155],[740,165]],
        keep=[],
        # The photo cuts the tail off: carry it on to a rounded tip.
        tail=[[226,700],[205,757],[188,820],[192,846],[214,858],[240,852],[256,830],[272,757],[286,700]],
        eye=(662, 151, 13), eyering=True, grip=(560, 594), mirror=False),
}


def cut_out(img, b):
    h, w = img.shape[:2]
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.array(b["outline"], np.int32)], 1)
    mask = np.full((h, w), cv2.GC_BGD, np.uint8)
    mask[cv2.dilate(m, np.ones((25, 25))) > 0] = cv2.GC_PR_BGD
    mask[m > 0] = cv2.GC_PR_FGD
    mask[cv2.erode(m, np.ones((25, 25))) > 0] = cv2.GC_FGD
    for k in b["keep"]:
        cv2.fillPoly(mask, [np.array(k, np.int32)], cv2.GC_FGD)
    bg, fg = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(img, mask, None, bg, fg, 8, cv2.GC_INIT_WITH_MASK)
    out = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((7, 7)))
    out = cv2.morphologyEx(out, cv2.MORPH_CLOSE, np.ones((15, 15)))
    cnts, _ = cv2.findContours(out, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros_like(out)
    cv2.drawContours(out, [max(cnts, key=cv2.contourArea)], -1, 255, -1)
    if "crest" in b:
        crest = np.array(b["crest"], np.int32)
        x, y, cw, ch = cv2.boundingRect(crest)
        out[:y + ch - 12, x:x + cw] = 0
        cv2.fillPoly(out, [crest], 255)
    return out


def ink(img, mask, b):
    sm = img.copy()
    for _ in range(4):
        sm = cv2.bilateralFilter(sm, 9, 30, 7)
    sm = cv2.GaussianBlur(sm, (0, 0), 2.0)
    lab = cv2.cvtColor(sm, cv2.COLOR_BGR2LAB)
    e = np.zeros(mask.shape, np.uint8)
    for c in range(3):
        e |= cv2.Canny(lab[:, :, c], 15, 40, L2gradient=True)
    e[cv2.erode(mask, np.ones((11, 11))) == 0] = 0
    e[b.get("photo_h", e.shape[0]) - 6:] = 0
    n, cc, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(e, np.ones((3, 3))))
    keep = np.zeros(n, bool)
    keep[1:] = np.maximum(st[1:, cv2.CC_STAT_WIDTH], st[1:, cv2.CC_STAT_HEIGHT]) >= 35
    e = np.where(keep[cc] & (e > 0), 255, 0).astype(np.uint8)
    # Upscale, then draw: inner lines thin, the outline bold.
    H, W = mask.shape[0] * UP, mask.shape[1] * UP
    big = cv2.resize(e, (W, H), interpolation=cv2.INTER_LINEAR)
    lines = (cv2.GaussianBlur(big, (0, 0), 1.2) > 40).astype(np.uint8) * 255
    lines = cv2.dilate(lines, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    mbig = (cv2.GaussianBlur(cv2.resize(mask, (W, H), interpolation=cv2.INTER_LINEAR), (0, 0), 3) > 127).astype(np.uint8) * 255
    cnts, _ = cv2.findContours(mbig, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(lines, cnts, -1, 255, 10 * UP, lineType=cv2.LINE_AA)
    x, y, r = (v * UP for v in b["eye"])
    cv2.circle(lines, (x, y), r + (3 * UP if b["eyering"] else 0), 0, -1, cv2.LINE_AA)
    if b["eyering"]:
        cv2.circle(lines, (x, y), r + 3 * UP, 255, 2 * UP, cv2.LINE_AA)
    cv2.circle(lines, (x, y), r, 255, -1, cv2.LINE_AA)
    cv2.circle(lines, (x - r // 3, y - r // 3), max(2, r // 4), 0, -1, cv2.LINE_AA)
    return lines, mbig


def main(paths):
    meta = {}
    for name, path in zip(["waxwing", "sparrow"], paths):
        b = BIRDS[name]
        img = cv2.imread(path)
        mask = cut_out(img, b)
        b["photo_h"] = img.shape[0]
        if "tail" in b:
            pad = 120
            img = cv2.copyMakeBorder(img, 0, pad, 0, 0, cv2.BORDER_REPLICATE)
            mask = cv2.copyMakeBorder(mask, 0, pad, 0, 0, cv2.BORDER_CONSTANT, value=0)
            mask[700:, 150:320] = 0
            cv2.fillPoly(mask, [np.array(b["tail"], np.int32)], 255)
        lines, mbig = ink(img, mask, b)
        # Grey + alpha: white inside the bird, black lines, clear outside.
        alpha = np.maximum(mbig, lines)
        grey = 255 - lines
        x, y, w, h = cv2.boundingRect(alpha)
        p = 4
        x0, y0 = max(0, x - p), max(0, y - p)
        grey, alpha = grey[y0:y + h + p, x0:x + w + p], alpha[y0:y + h + p, x0:x + w + p]
        gx, gy = b["grip"][0] * UP - x0, b["grip"][1] * UP - y0
        if b["mirror"]:
            grey, alpha = grey[:, ::-1], alpha[:, ::-1]
            gx = grey.shape[1] - gx
        out = np.dstack([grey, grey, grey, alpha])
        cv2.imwrite(f"birds/{name}.png", out)
        meta[name] = dict(w=int(out.shape[1]), h=int(out.shape[0]), gx=int(gx), gy=int(gy), px=UP)
    print(json.dumps(meta))
    return meta


if __name__ == "__main__":
    main(sys.argv[1:])
