"""Prints the handbills to PDF and PNG, and makes the share card and icons. Needs Chrome, playwright and Pillow."""
import os, sys
from playwright.sync_api import sync_playwright
from PIL import Image
here = 'file://' + os.path.abspath('tools/handbill') + '/'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--allow-file-access-from-files'])
    g = b.new_page(viewport={'width': 794, 'height': 1123}, device_scale_factor=2)
    for n in ('handbill', 'noticeboard'):
        g.goto(here + n + '.html'); g.evaluate('document.fonts.ready'); g.wait_for_timeout(500)
        g.screenshot(path=f'img/{n}.png'); g.pdf(path=f'img/{n}-a4.pdf', format='A4', print_background=True, scale=1, margin=dict(top='0', bottom='0', left='0', right='0'))
        Image.open(f'img/{n}.png').convert('RGB').resize((900, 1273), Image.LANCZOS).save(f'img/{n}.jpg', quality=88); os.remove(f'img/{n}.png')
    # Black ink only, for printing on pink paper: the page prints no colour of its own, so the paper shows through.
    k = b.new_page(viewport={'width': 794, 'height': 1123})
    for n in ('handbill', 'noticeboard'):
        h = open(f'tools/handbill/{n}.html').read().replace('#f2c4b8', '#ffffff').replace('#17120f', '#000000')
        t = f'tools/handbill/_{n}.html'; open(t, 'w').write(h); k.goto(here + f'_{n}.html'); k.evaluate('document.fonts.ready'); k.wait_for_timeout(500)
        k.pdf(path=f'img/{n}-pink-paper-a4.pdf', format='A4', print_background=True, scale=1, margin=dict(top='0', bottom='0', left='0', right='0')); os.remove(t)
    c = b.new_page(viewport={'width': 1200, 'height': 630}); c.goto(here + 'card.html'); c.evaluate('document.fonts.ready'); c.wait_for_timeout(400); c.screenshot(path='img/card.png'); b.close()
sow = Image.open('img/sow.png')
for size, name in ((180, 'touch'), (64, 'icon')):
    im = Image.new('RGBA', (size, size), '#f2c4b8'); w = int(size * .92); s = sow.resize((w, int(w * sow.height / sow.width)), Image.LANCZOS); im.alpha_composite(s, ((size - w) // 2, (size - s.height) // 2)); im.convert('RGB').save(f'img/{name}.png')
