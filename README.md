# Harir Kashan

A website for Harir Kashan (حرير كاشان), a carpet shop in Bir Hassan: Persian carpets in silk and wool, each with the price the shop posted. Every "Ask" button opens WhatsApp to the shop about one named carpet.

Live: https://ibrahimfneich.github.io/harir-kashan-impeccable/

This is a first version with three looks of the home page. The footer of each page switches between them.

| Page | What it is |
|:--|:--|
| `index.html` | Home page, look "Tiled floor" |
| `showroom.html` | Home page, look "The showroom" |
| `usual.html` | Home page, look "The usual" |
| `collection.html` | A plain list of every carpet, until the designed collection page is built |

## Run it

No build step. Serve the folder and open it (not as a file):

```
python3 -m http.server 8141 --bind 127.0.0.1
```

Then open http://127.0.0.1:8141/

## Change a price

Edit `content/carpets.json`. The pages read that file when they open, so the new price shows on the next load. A carpet with no price says "Ask the price". The shop's phone, WhatsApp link and address are in `content/shop.json`.

## What is here and what is not

- `assets/`: styles, the script (no library), the two typefaces with their licences, three short silent videos.
- `photos/web/`: the pictures the pages show, made smaller from the shop's own photos.
- `tools/site/make_pages.py`: rewrites the three home pages and the smaller pictures. It needs the shop's original photos, which are not in this repository.
- Not here: the original photos and videos, and the working notes. They stay with the site's maker.

## Rights

The photos, videos, prices and the shop's name belong to Harir Kashan. No licence is given to reuse them or this site. The typefaces Reem Kufi and Readex Pro are under the SIL Open Font License 1.1; their licence texts are in `assets/fonts/`.
