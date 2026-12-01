"""把 App 畫面截圖套進官網「App 真正長這樣」同一款 iPhone 外框（2026-12-01）。

外框直接取自既有的 public/app-shots/budget.webp：從圖片外圍的透明區沿著黑色機身邊框往內淹沒，
沒被淹到、而且不透明的部分就是螢幕（同 12552d6 的做法）。螢幕最上面的狀態列（時間、動態島、電池）保留原圖，
狀態列以下換成新的畫面，超出螢幕輪廓的部分一律裁掉。
用法：python3 scripts/app_shot_frame.py <畫面截圖.png> <輸出.webp>
"""
import sys
from collections import deque
from PIL import Image

FRAME_SOURCE = 'public/app-shots/budget.webp'
STATUS_BAR_BOTTOM = 182  # 狀態列底線（940×1175 外框座標），以上保留原圖

def _flood(w, h, seeds, ok):
    seen = bytearray(w * h)
    q = deque(seeds)
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h):
            continue
        i = y * w + x
        if seen[i] or not ok(x, y):
            continue
        seen[i] = 1
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return seen

def screen_mask(frame):
    """螢幕＝從畫面中央沿著亮色像素往外淹到黑色邊框為止，再把被它包住的洞（文字、圖示）補進來。"""
    w, h = frame.size
    px = frame.load()
    luma = lambda x, y: 0.299 * px[x, y][0] + 0.587 * px[x, y][1] + 0.114 * px[x, y][2]
    region = _flood(w, h, [(w // 2, h // 2)], lambda x, y: px[x, y][3] > 200 and luma(x, y) >= 70)
    border = [(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)]
    outside = _flood(w, h, border, lambda x, y: not region[y * w + x])
    return [[bool(region[y * w + x]) or not outside[y * w + x] for x in range(w)] for y in range(h)]

def main(src, out):
    frame = Image.open(FRAME_SOURCE).convert('RGBA')
    w, h = frame.size
    mask = screen_mask(frame)
    xs = [x for y in range(h) for x in range(w) if mask[y][x]]
    ys = [y for y in range(h) if any(mask[y])]
    left, right, bottom = min(xs), max(xs), max(ys)
    shot = Image.open(src).convert('RGBA')
    width = right - left + 1
    shot = shot.resize((width, round(shot.height * width / shot.width)), Image.LANCZOS)
    result = frame.copy()
    rp, sp = result.load(), shot.load()
    bg = sp[2, 2]
    for y in range(STATUS_BAR_BOTTOM, bottom + 1):
        for x in range(left, right + 1):
            if not mask[y][x]:
                continue
            sy, sx = y - STATUS_BAR_BOTTOM, x - left
            rp[x, y] = sp[sx, sy] if sy < shot.height else bg
    result.save(out, 'WEBP', quality=90, method=6)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
