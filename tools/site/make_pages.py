"""Writes index.html, showroom.html and usual.html: one markup, three looks.

The pages run as they are (no build step). This script only re-bakes the text a visitor
sees with JavaScript off, and makes the lighter pictures in photos/web/. With JavaScript on,
assets/site.js reads content/carpets.json itself, so editing a price there is enough.

    python3 tools/site/make_pages.py
"""
import json, os, html, datetime, urllib.parse
from PIL import Image

B = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
C = {c['id']: c for c in json.load(open(B + 'content/carpets.json'))}
SHOP = json.load(open(B + 'content/shop.json'))
N_ALL = len(C)

HERO = 'hk-0348'
PILE = ['hk-0118', 'hk-0444', 'hk-0123', 'hk-0434', 'hk-0303', 'hk-0445', 'hk-0121', 'hk-0440']
SILK = ['hk-0442', 'hk-0453', 'hk-0454', 'hk-0455']
SILK_CLOSE = [('hk-0356', 'photos/detail/hk-0356-2.jpg'), ('hk-0364', 'photos/detail/hk-0364-1.jpg'), ('hk-0432', 'photos/detail/hk-0432-1.jpg')]
WOOL = [('hk-0399', 'video/hk-0399-1.jpg'), ('hk-0357', 'photos/detail/hk-0357-3.jpg')]   # pure wool first: it sits beside the first silk piece
LOOPS = ['hk-0488', 'hk-0486', 'hk-0485']
GOODS = ['p0619-2', 'p0619-6', 'p0619-8', 'p0619-7', 'p0718-1', 'p0618-1', 'p0618-8', 'p0617-2']   # four upright, four square: shown whole
MORE = ['hk-0354', 'hk-0355', 'hk-0382', 'hk-0318', 'hk-0265']   # beside the way into the collection: each checked by eye for four whole corners
SHELF = ['hk-0471', 'hk-0118', 'hk-0472', 'hk-0469', 'hk-0473', 'hk-0440', 'hk-0434', 'hk-0475', 'hk-0467', 'hk-0444', 'hk-0123', 'hk-0470', 'hk-0445', 'hk-0468', 'hk-0474']
SHOP_PHOTO = 'video/shop/h-location-03.jpg'
LOOKS = [('index.html', 'tiled', 'Tiled floor'), ('showroom.html', 'showroom', 'The showroom'), ('usual.html', 'usual', 'The usual')]

e = html.escape
os.makedirs(B + 'photos/web', exist_ok=True)


def web(path, w, crop=None):
    """A lighter copy of a picture for the page: photos/web/<name>-<w>.webp."""
    name = os.path.splitext(os.path.basename(path))[0] + ('-strip' if crop else '') + '-%d.webp' % w
    out = 'photos/web/' + name
    im = Image.open(B + path)
    if crop:
        W, H = im.size; im = im.convert('RGB').crop((int(W * .04), int(H * .02), int(W * .96), int(H * .085)))
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if not os.path.exists(B + out): im.save(B + out, 'WEBP', quality=82, method=6)
    return out, im.size


def thumbs():
    """One small picture per carpet for the collection list: photos/web/t/<id>.webp. The originals are not published."""
    os.makedirs(B + 'photos/web/t', exist_ok=True); n = 0
    for c in C.values():
        src = c.get('flat') or (c['photos'] or [None])[0] or (c['videos'] or [{}])[0].get('poster')
        if not src: continue
        n += 1; out = B + 'photos/web/t/%s.webp' % c['id']
        if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(B + src): continue
        im = Image.open(B + src).convert('RGB'); im.thumbnail((360, 720), Image.LANCZOS); im.save(out, 'WEBP', quality=78, method=6)
    return n


def month(d):
    return datetime.date.fromisoformat(d).strftime('%B %Y')


def title(c):
    if c.get('name'): return c['name'], True
    return {'runner': 'Runner', 'round': 'Round carpet'}.get(c.get('shape'), 'Carpet'), False


def size(c):
    cm = lambda s: '%d × %d' % tuple(s)
    if c.get('size_cm'): return cm(c['size_cm']) + ' cm'
    if c.get('sizes_cm'): return 'Sizes: ' + ', '.join(cm(s) for s in c['sizes_cm']) + ' cm'
    return ''


def facts(c):
    out = []
    if c.get('material'): out.append({'silk': 'Silk', 'wool': 'Wool', 'wool-silk': 'Wool and silk'}[c['material']])
    if c.get('origin'): out.append(e(c['origin']))
    if c.get('type_as_written'): out.append('<span lang="ar" dir="rtl">%s</span>' % e(c['type_as_written']))
    d = c.get('density')
    if d: out.append('%d <span lang="ar" dir="rtl">%s</span>' % (d['value'], e(d['unit'])) if d['unit'] != 'reed' else '%d Reed' % d['value'])
    out.append('carpet posted %s' % c['post_date'][:4])
    return ' · '.join(out)


def price(c):
    p = c.get('price')
    if p:
        was = ' <s>$%d</s>' % p['was'] if p.get('was') else ''
        return '<b>$%d</b>%s' % (p['amount'], was), 'price posted %s' % month(p['seen_on'])
    if c.get('prices_by_size'):
        rows = ', '.join('%d × %d cm $%d' % (r['size_cm'][0], r['size_cm'][1], r['amount']) for r in c['prices_by_size'])
        return '<b class="by-size">%s</b>' % rows, ''
    return '<b class="ask">Ask the price</b>', ''


def short(c):
    """One line for a caption: the stated price with its month, or the invitation to ask."""
    p = c.get('price')
    return '$%d, %s' % (p['amount'], month(p['seen_on'])) if p else 'Ask the price'


def ask_href(c):
    """The WhatsApp message about one carpet. It carries the shop's own post, which the shop can recognise."""
    wa = (SHOP.get('whatsapp') or {}).get('link')
    if not wa: return 'https://www.instagram.com/%s/' % SHOP['username']
    bits = ', '.join(x for x in (title(c)[0], size(c), '$%d' % c['price']['amount'] if c.get('price') else '') if x)
    ref = 'Post: %s (website ref %s)' % (c['post_url'], c['id']) if c.get('post_url') else 'Website ref %s' % c['id']
    return '%s?text=%s' % (wa, urllib.parse.quote('Hello, I am asking about this carpet: %s. %s' % (bits, ref)))


def cap(c, label, note=''):
    """The caption under a silk or wool piece: what the shop states, then the price or the way to ask."""
    rest = ' · '.join(x for x in (note, size(c), facts(c).replace(label + ' · ', '')) if x)
    return ('<figcaption data-cap="%s" data-label="%s" data-note="%s"><b>%s</b> <span class="cap-rest">%s</span> '
            '<a class="cap-ask" data-ask="%s" data-short href="%s">%s</a></figcaption>') % (c['id'], label, note, label, rest, c['id'], e(ask_href(c)), short(c))


def plate(c, tag='h3'):
    t, is_name = title(c); pr, when = price(c)
    return ('<article class="plate" data-info="%s">'
            '<%s class="p-title"%s>%s</%s>'
            '<p class="p-size" data-f="size">%s</p>'
            '<p class="p-price" data-f="price">%s</p>'
            '<p class="p-when" data-f="when">%s</p>'
            '<p class="p-facts" data-f="facts">%s</p>'
            '%s'
            '<a class="ask-btn" data-ask="%s" href="%s"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5l1.3-4A7.5 7.5 0 1 1 9 18.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.3 9.2c.2 2.4 2 4.6 4.6 5.2l1.2-1.3-1.9-1-.8.7c-.8-.4-1.5-1.1-1.9-1.9l.7-.8-1-1.9z" fill="currentColor"/></svg><span>Ask about this carpet</span></a>'
            '</article>') % (c['id'], tag, ' lang="ar" dir="rtl"' if is_name else '', e(t), tag, size(c), pr, when, facts(c),
                             '<p class="p-sold" data-f="sold">Sold</p>' if c.get('sold') else '<p class="p-sold" data-f="sold" hidden>Sold</p>', c['id'], e(ask_href(c)))


def rug(cid, w=720, eager=False):
    c = C[cid]; src, (iw, ih) = web(c['flat'], w)
    alt = '%s%s, flat photo' % (title(c)[0], (', ' + size(c)) if size(c) else '')
    return src, iw, ih, '<img src="%s" width="%d" height="%d" alt="%s"%s decoding="async">' % (src, iw, ih, e(alt), ' fetchpriority="high"' if eager else ' loading="lazy"')


def page(look, look_name):
    h = C[HERO]; hsrc, hw, hh, himg = rug(HERO, 720, eager=True)
    har = hw / hh
    cards = []
    for n, cid in enumerate(PILE):
        c = C[cid]; src, iw, ih, img = rug(cid, 720)
        cards.append('<li class="card" data-carpet="%s" style="--ar:%.4f;--n:%d"><div class="rug"><div class="face">%s</div><div class="back" aria-hidden="true" style="background-image:url(%s)"></div></div>%s</li>' % (cid, iw / ih, n, img, src, plate(c)))
    silk = []
    for n, cid in enumerate(SILK):
        c = C[cid]; src, iw, ih, img = rug(cid, 560)
        silk.append('<figure class="piece silk%s" style="--ar:%.4f"><div class="img">%s<i class="sheen" aria-hidden="true"></i></div>%s</figure>' % (' lead' if n == 0 else '', iw / ih, img, cap(c, 'Silk')))
    close = []
    for cid, path in SILK_CLOSE:
        src, (iw, ih) = web(path, 800)
        close.append('<figure class="piece silk close"><div class="img"><img src="%s" width="%d" height="%d" alt="Silk carpet, close-up" loading="lazy" decoding="async"><i class="sheen" aria-hidden="true"></i></div>%s</figure>' % (src, iw, ih, cap(C[cid], 'Silk', 'close up')))
    wool = []
    for cid, path in WOOL:
        c = C[cid]; src, (iw, ih) = web(path, 800)
        lab = {'wool': 'Wool', 'wool-silk': 'Wool and silk'}[c['material']]
        wool.append('<figure class="piece wool" style="--ar:%.4f"><div class="img"><img src="%s" width="%d" height="%d" alt="%s carpet" loading="lazy" decoding="async"></div>%s</figure>' % (iw / ih, src, iw, ih, lab, cap(c, lab)))
    loops = ''.join('<video class="loop" muted loop playsinline preload="none" poster="%s" data-src="assets/loops/%s.mp4" aria-label="Video from the shop: a carpet laid out, no sound"></video>' % (web('video/%s-1.jpg' % cid, 540)[0], cid) for cid in LOOPS)
    goods = []
    for k in GOODS:
        src, (iw, ih) = web('photos/other-goods/%s.jpg' % k, 640)
        goods.append('<li><img src="%s" width="%d" height="%d" alt="From the shop: pottery, tableware or a frame" loading="lazy" decoding="async"></li>' % (src, iw, ih))
    more = ''.join('<li>%s</li>' % rug(cid, 240)[3] for cid in MORE)
    pieces = [silk[0], wool[0]] + silk[1:] + [wool[1]] + close   # wool stands beside silk, under the same light
    shelf = ''.join('<i style="background-image:url(%s)"></i>' % web(C[cid]['flat'], 240, crop=True)[0] for cid in SHELF)
    shop_src, (sw, sh) = web(SHOP_PHOTO, 800)
    addr = SHOP['address']['current']
    looks = ''.join('<a href="%s"%s>%s</a>' % (f, ' aria-current="page"' if l == look else '', n) for f, l, n in LOOKS)
    return f'''<!doctype html>
<html lang="en" data-look="{look}" style="--hero-ar:{har:.4f}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Harir Kashan: Persian carpets in silk and wool</title>
<meta name="description" content="Harir Kashan, a carpet shop in Bir Hassan. Persian carpets in silk and wool, each with the price the shop posted.">
<link rel="icon" href="{web('photos/brand/profile-picture.jpg', 96)[0]}">
<link rel="preload" as="image" href="{hsrc}">
<link rel="stylesheet" href="assets/site.css">
<link rel="stylesheet" href="assets/look-{look}.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="skip" href="#main">Skip to the carpets</a>
<header class="head">
  <a class="brand" href="{[f for f, l, n in LOOKS if l == look][0]}"><span class="brand-ar" lang="ar" dir="rtl">حرير كاشان</span><span class="brand-la">Harir Kashan</span></a>
  <p class="sells">Persian carpets in silk and wool</p>
  <nav class="nav" aria-label="Site"><a href="collection.html">Collection</a><a href="https://www.instagram.com/{SHOP['username']}/" data-wa>Ask the shop</a></nav>
  <div class="shelves" aria-hidden="true">{shelf}</div>
</header>

<main id="main">
<section class="scene unroll" data-scene="unroll" aria-label="A runner from the shop, unrolled as you scroll">
  <div class="stage">
    <div class="lay-box" style="--ar:{har:.4f}">
      <div class="lay" data-carpet="{HERO}">
        <div class="foot" aria-hidden="true"><span>It lands here: {size(h)}</span></div>
        <div class="sheet">{himg}</div>
        <div class="roll" aria-hidden="true"><i class="tex" style="background-image:url({hsrc})"></i></div>
      </div>
    </div>
    {plate(h, 'h1')}
    <p class="hint" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24"><path d="M12 4v15M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Scroll. It unrolls.</span></p>
  </div>
</section>

<section class="scene pile" data-scene="pile" aria-label="The pile: eight carpets, one after another">
  <div class="stage">
    <h2 class="pile-h">One after another</h2>
    <ol class="stack">{''.join(cards)}</ol>
    <div class="pile-nav"><button type="button" class="step" data-step="-1" aria-label="Previous carpet"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><p class="count" aria-live="polite"><b data-count>1</b> of {len(PILE)}</p><button type="button" class="step" data-step="1" aria-label="Next carpet"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
  </div>
</section>

<section class="band silk-band" id="silk" aria-labelledby="silk-h">
  <div class="band-head"><h2 id="silk-h">Silk turns with the light</h2>
  <p>Move the pointer, tilt the phone or drag the light. Silk goes pale from one end and deep from the other. Wool stays as it is.</p>
  <label class="light"><span>Light</span><input type="range" id="light" min="-100" max="100" value="-35" step="1"></label></div>
  <div class="pieces">{''.join(pieces)}</div>
</section>

<section class="band loops-band" aria-labelledby="loops-h">
  <div class="band-head"><h2 id="loops-h">On the shop floor</h2><p>Three videos from the shop's page. No sound.</p></div>
  <div class="loops">{loops}</div>
</section>

<section class="band goods-band" aria-labelledby="goods-h">
  <div class="band-head"><h2 id="goods-h">Also in the shop</h2><p>Pottery, tableware and frames from the shop's page. No prices are listed for them here.</p>
  <a class="ask-btn" data-wa data-msg="Hello, I am asking about the pottery, tableware and frames." href="https://www.instagram.com/{SHOP['username']}/"><span>Ask about these</span></a></div>
  <ul class="goods">{''.join(goods)}</ul>
</section>

<section class="band find-band" aria-labelledby="find-h">
  <div class="find-text"><h2 id="find-h">Find the shop</h2>
  <p class="addr"><span lang="ar" dir="rtl" data-shop="address-ar">{e(addr['as_written'])}</span><span>Bir Hassan, behind the Ministry of Agriculture</span></p>
  <p><a class="tel" href="tel:+96181876007" data-shop="phone">{e(SHOP['phone'])}</a></p>
  <p class="bio"><span>Delivery worldwide</span><span lang="ar" dir="rtl">مبيع جملة و مفرق</span></p>
  <p class="whole">The shop sells wholesale and retail. Shop owners can ask on WhatsApp.</p>
  <p class="find-links"><a class="ask-btn" data-wa data-msg="Hello, I would like to visit the shop." href="https://www.instagram.com/{SHOP['username']}/"><span>Message the shop</span></a><a class="plain" href="https://www.instagram.com/{SHOP['username']}/">Instagram @{SHOP['username']}</a></p></div>
  <img class="find-photo" src="{shop_src}" width="{sw}" height="{sh}" alt="Inside the showroom: a round carpet under a low table" loading="lazy" decoding="async">
</section>

<section class="band all-band" aria-labelledby="all-h">
  <ul class="more">{more}</ul>
  <div class="band-head"><h2 id="all-h"><span data-all>{N_ALL}</span> carpets, 2021 to 2026</h2>
  <a class="ask-btn" href="collection.html"><span>See the whole collection</span></a></div>
</section>
</main>

<footer class="foot-band">
  <p>Prices are the shop's own, shown with the month it posted them. Photos and videos are from the shop's Instagram page.</p>
  <p>Privacy: this site keeps nothing on your device and has no tracking. The silk section reads your phone's tilt only to move the light, and sends it nowhere. The host, GitHub Pages, logs visitors' IP addresses for security. The ask buttons open WhatsApp or Instagram.</p>
  <p>Typefaces: <a href="assets/fonts/OFL-ReemKufi.txt">Reem Kufi</a> and <a href="assets/fonts/OFL-ReadexPro.txt">Readex Pro</a>, under the SIL Open Font License 1.1.</p>
  <nav class="looks" aria-label="Three looks of this page">{looks}</nav>
</footer>
<script src="assets/site.js" defer></script>
</body>
</html>
'''


if __name__ == '__main__':
    for fn, look, name in LOOKS:
        open(B + fn, 'w', encoding='utf-8').write(page(look, name))
    print('wrote', [f for f, _, _ in LOOKS], '|', thumbs(), 'collection pictures |', len([f for f in os.listdir(B + 'photos/web') if f.endswith('.webp')]), 'page pictures')
