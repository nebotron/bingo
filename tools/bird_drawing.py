"""Turns a finished line drawing of a bird into a PNG for the bingo border.

    python3 tools/bird_drawing.py NAME DRAWING.png GRIP_X GRIP_Y [--mirror]

The drawing is black lines on white. Everything reachable from its edges
without crossing a line becomes transparent; the bird keeps its white fill,
so the border art doesn't show through it. GRIP_X, GRIP_Y are where the feet
hold the perch, in the drawing's pixels; --mirror flips it to face left.
Saves birds/NAME.png and prints its size and grip point for pnw-art.js.
"""
import sys, json
import cv2
import numpy as np

UP = 2       # upscale for smoother edges at print size
THICKEN = 7  # widen the lines by this many pixels (after upscaling)


def main(name, path, gx, gy, mirror):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    rgb = im[:, :, :3]
    if im.shape[2] == 4:  # composite any transparency over white
        a = im[:, :, 3:4].astype(np.float32) / 255
        rgb = (rgb * a + 255 * (1 - a)).astype(np.uint8)
    g = cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    if THICKEN:
        g = cv2.erode(g, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (THICKEN, THICKEN)))
    # Outside: flood from the border through the light pixels.
    light = (g > 160).astype(np.uint8)
    h, w = g.shape
    ff = np.zeros((h + 4, w + 4), np.uint8)
    pad = cv2.copyMakeBorder(light, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    cv2.floodFill(pad, ff, (0, 0), 2)
    outside = (pad[1:-1, 1:-1] == 2).astype(np.uint8) * 255
    # Keep the anti-aliased edge: alpha follows the ink outside the bird.
    alpha = np.where(outside > 0, 255 - g, 255).astype(np.uint8)
    grey = np.where(outside > 0, 0, g).astype(np.uint8)
    x, y, bw, bh = cv2.boundingRect((alpha > 8).astype(np.uint8))
    p = 4
    x0, y0 = max(0, x - p), max(0, y - p)
    grey, alpha = grey[y0:y + bh + p, x0:x + bw + p], alpha[y0:y + bh + p, x0:x + bw + p]
    gx, gy = gx * UP - x0, gy * UP - y0
    if mirror:
        grey, alpha = grey[:, ::-1], alpha[:, ::-1]
        gx = grey.shape[1] - gx
    cv2.imwrite(f"birds/{name}.png", np.dstack([grey, grey, grey, alpha]))
    print(json.dumps(dict(w=grey.shape[1], h=grey.shape[0], gx=int(gx), gy=int(gy), bird_height=bh)))


if __name__ == "__main__":
    a = sys.argv[1:]
    main(a[0], a[1], float(a[2]), float(a[3]), "--mirror" in a)
