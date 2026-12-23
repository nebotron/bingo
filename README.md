# Bingo Card Maker

A static web app for making randomized bingo cards as a PDF. It runs entirely in the browser.

1. Paste your clues, one per line. Optionally add a game explanation, which prints between the title and the grid; line breaks you type are kept.
2. Set the free-space text, or turn the free space off.
3. The cards have one design: an illustrated border of Pacific Northwest plants and animals (thimbleberry, sword ferns, mushrooms, a song sparrow and a cedar waxwing) around an open green grid. The border is drawn in `pnw-art.js` and written into the PDF as vector paths, defined once and reused on every card, so it stays sharp at any print size.
4. Pick fonts: calligraphy scripts (Great Vibes, Pinyon Script, Parisienne, Allura, Alex Brush, Dancing Script), elegant serifs (Cormorant Garamond, EB Garamond, Playfair Display, Lora) or plain Helvetica. The title uses one font; the clues and the free space use another.
5. Choose the grid size, number of cards and paper size. Cards always print four to a page, in a 2 × 2 block with no gaps between them, so six straight cuts along the crop marks separate them: the four outer edges, then once down and once across the middle.
6. Check the PDF preview, which updates as you type. Use **Reshuffle cards** for a new random set, then **Download PDF** to save exactly what's shown.

Each card draws a random selection of your clues in a random order. Duplicate clues are ignored, and the app avoids producing two identical cards. Long clues shrink and wrap to fit their squares. Lines only break between words, never inside one.

## Card back images

Optionally, pick an image to print on the back of the cards. With no image, the cards have plain backs and the PDF has front pages only. **Remove image** clears it.

The image is sliced so that the card backs, laid side by side, form one large picture. Type the grid size (columns × rows, like `4x5`), or leave it blank to let the app pick the grid that best fits the image. Each card gets a random square of the picture, with every square used about equally often: with more cards than squares, each square goes to the same number of cards, give or take one (a `1x1` grid puts the whole image on every card). Each card's front shows a small map of the grid with its square filled in.

**Image style** can turn the picture into black dots on white (dithering). A dot pattern only turns into a picture when you see enough of it, so one card back on its own looks like abstract texture, while the cards laid out together show the photo. Choose **scattered dots** (Floyd–Steinberg, best for photos), **high contrast** (Atkinson, which turns dark areas solid black) or **regular pattern** (ordered Bayer dithering), then the dot size, counted in dots across one card: fewer, larger dots hide the picture better on a single card. The whole picture is dithered in one pass (in `dither.js`), so the dots carry on across the cuts. Black-and-white photos work best.

With a back image, the PDF alternates front and back pages. Print it double-sided, flipping on the edge you chose (long edge is usual), then cut along the crop marks. The whole image is always printed: it is scaled to fit inside the cut cards (the full grid of cards) and never cropped, so if its shape differs from the cards the leftover space is white. Along the outer edges of each sheet the image extends 1/8" past the cut line, so small printer misalignments don't leave white edges there. To assemble the picture, place each card front side up on the square its map shows, then turn it over where it lies.

## Name cards

`namecards.html` makes foldable place cards (tent cards) for seating, with the same artwork as the Pacific Northwest bingo card.

- Enter one name per line. To add a smaller second line, such as a table number or meal, put it after a `|` or a tab (`Emma Thompson | Table 4`); two columns pasted from a spreadsheet work as-is.
- Pick a border: **Pacific Northwest** (the bingo card's vine, ferns, mushrooms and birds) or **Floral vine** (the thimbleberry vine with its white flowers and berries, running all the way round). The vine frame is drawn by `PnwArt.drawFloralFrame` in `pnw-art.js`. Both borders go into the PDF as vector paths, so they print sharp at any size.
- Or pick the **Bird** design, which has no border and perches a bird on the end of each name. Every name has its own menu: a particular bird, **Random** or no bird. Random birds are dealt out evenly and stay put until you press **Reshuffle random birds**. The page looks at the shape of the last letters to find where both of that bird's feet can rest without covering the name, so each bird sits in its own way.
- Pick fonts for the name and the second line. A name stays on one line unless it fits much larger on two.
- Sizes when folded: 3.5 × 2 in or 3.75 × 2.5 in (four per page), or 7 × 4.5 in (one per page), on Letter or A4.
- Each card prints twice the folded height. The bottom half is the front; the top half carries the same face upside down, so once folded the name reads from both sides of the table. Untick **Print the name on both sides** to leave the back plain.
- Print at actual size on cardstock, cut along the crop marks and fold along the line between the dashed fold marks.

### Adding a bird

The birds are listed in `birds.js`; the cedar waxwing and song sparrow are cropped from `art/thimbleberry-border.png`, with their lines thickened to print well at a small size. To add one, save a PNG in `birds/` (transparent background, body filled white, cropped close, ideally 1000 pixels or more) and add an entry to `LIST` with its name, height relative to the lettering, the way it faces, and the pixel under each foot where it grips. It then appears in every menu and in the random draw.

## Circle text

`semicircle.html` is a second tool: it wraps two texts inside a circle, one in the left half and one in the right, and downloads the result as an SVG you can import into Canva or another design tool.

- Text starts at the top of each half and flows down. Choose the radius, font size, line and letter spacing, and a margin from the circle's edge and the center line. **Fit to frame** picks the largest font size at which the text fits.
- **Default spacing** keeps normal word spacing and sets the text against the center line. **Stretch** widens the spaces between words so each line runs from the center line to the edge of the circle. A line holding a single word is not stretched.
- Each paragraph uses as few lines as it needs, and its words are spread across those lines so they are about equally full. This avoids a cramped line followed by one with huge gaps.
- By default both halves share one style. Tick **Style each half separately** to give each half its own font, bold, color, font size, line and letter spacing, and word spacing; each half then starts from the shared style, and its **Fit to frame** sizes only that half. The circle outline and center line use the left half's color.
- Pick from 41 Google Fonts grouped like Canva's (sans serif, serif, display, script, handwritten and monospace), with bold where the font has it.
- Or pick one of 18 single-line fonts (the EMS and Hershey fonts from Inkscape, in `fonts/single-line/`). Their letters are single strokes rather than filled outlines, as used for pen plotters, engraving and cutting machines, so the SVG draws them as lines. A **Line thickness** box appears when one is chosen.
- The SVG holds the text as vector outlines, so it looks the same anywhere without installing the font. Optionally include the circle outline and the center line.

## Ring text

`ring.html` sets any number of lines of text around a ring and downloads it as an SVG, using the same fonts as Circle Text (the font list and loading live in `text-fonts.js`, which both tools share).

- Type the text, and optionally repeat it a number of times around the ring with a separator (` • ` by default) between the copies.
- With several lines, **Concentric** gives each line its own ring, the first outermost, set apart by the line spacing. **Sequential** puts all the lines on one ring at their own letter spacing, with equal gaps between them and the separator in the middle of each gap (clear it for plain gaps).
- **Spread the letters evenly** spaces the text so it goes exactly once around the whole ring, with the separator closing the gap between its end and its start. **Natural spacing** keeps the letter spacing you set and centers the text on the rotation angle.
- Text can read clockwise with the letters standing on the ring (upright at the top), or counterclockwise with them hanging from it (upright at the bottom).
- The radius is the size of the whole graphic, and the letters stay inside it, inset by the margin. **Fit to ring** picks the font size at which the text, at its own letter spacing, goes once around. With concentric rings it picks the largest size at which every line fits its ring.
- The SVG holds the text as vector outlines, or as lines for the single-line fonts, which have their own **Line thickness**. Optionally include the circle outline.
- **Negative** makes the reverse: a solid circle with a ring cut out of it, where the letters stay solid and join the center to the outer band, so it holds together as one piece when cut. Letters are bent to the ring and stretched to span it, the font size sets the ring's width, and **Outer band** sets how far in the ring starts. Marks that touch neither side, such as a bullet or dash, get a thin bar to hold them. The shapes are combined with `vendor/clipper.min.js` ([Clipper](http://www.angusj.com), Boost license).

## Hosting

The site is plain HTML/CSS/JS with no build step. To serve it with GitHub Pages, go to **Settings → Pages** and set the source to **Deploy from a branch**, using `main` and `/ (root)`.

To run it locally:

```bash
python3 -m http.server
```

Font outlines come from [opentype.js](https://github.com/opentypejs/opentype.js) 1.3.4 (MIT), vendored in `vendor/`. PDF generation uses [jsPDF](https://github.com/parallax/jsPDF) 2.5.2 (MIT), vendored in `vendor/`. The fonts in `fonts/` are from Google Fonts under the SIL Open Font License (see `fonts/LICENSE-OFL.txt`).

The fonts the PDF tools share are listed in `pdf-fonts.js`, and `pdf-canvas.js` writes the canvas-style artwork into a PDF as vector paths. The pages link `style.css`, `pdf-fonts.js`, `pdf-canvas.js`, `dither.js`, `app.js`, `pnw-art.js`, `birds.js`, `namecards.js` and `semicircle.js` with a `?v=` version. When you change one of those files, bump the version in `index.html`, `namecards.html` and `semicircle.html` so browsers don't pair a new page with an old cached script.
