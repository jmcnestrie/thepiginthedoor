"""Turns tools/crossings.txt into the COUNCIL line of data.js. Run it from the top of the repo after adding a month.
COUNCIL is minutes since 1970: shuts, opens, shuts, opens..."""
import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
UK = ZoneInfo('Europe/London'); LEAST = 50            # the story needs the sea over for a little while, even on a poor tide
windows, y, m = [], 0, 0
for line in open('tools/crossings.txt'):
    p = line.split()
    if not p or p[0].startswith('#'): continue
    if re.fullmatch(r'\d{4}-\d\d', p[0]): y, m = map(int, p[0].split('-')); continue
    day, last = datetime(y, m, int(p[0])), None
    w = []
    for t in p[1:]:
        if t == '-': continue
        h, mi = map(int, t.split(':')); at = day + timedelta(hours=h, minutes=mi)
        while last and at < last: at += timedelta(days=1)          # a time earlier than the one before is the next day
        last = at; w.append(int(at.replace(tzinfo=UK).astimezone(timezone.utc).timestamp() // 60))
    windows += list(zip(w[::2], w[1::2]))
windows.sort(); shut = []
for (a, b), (c, d) in zip(windows, windows[1:]):
    s, o = b, c
    if o - s < LEAST: mid = (s + o) // 2; s, o = mid - LEAST // 2, mid + LEAST // 2
    assert 0 < o - s < 400, (datetime.fromtimestamp(b * 60, UK), datetime.fromtimestamp(c * 60, UK))
    assert not shut or 300 < s - shut[-1] < 1000, datetime.fromtimestamp(s * 60, UK)
    shut += [s, o]
text = open('data.js').read()
new = re.sub(r'const COUNCIL=\[[^\]]*\];', 'const COUNCIL=[' + ', '.join(map(str, shut)) + '];', text)
open('data.js', 'w').write(new)
print(len(shut) // 2, 'times the sea comes over, up to', datetime.fromtimestamp(shut[-1] * 60, UK))
