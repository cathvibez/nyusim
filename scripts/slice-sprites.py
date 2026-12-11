"""Key out magenta, split generated sheets into sprites, downscale to game size, binary alpha, despill edges.

Sheets come from docs/sprite-prompts.md (solid #FF00FF background) and live in docs/sprite-sheets-batch2/.
Needs Pillow, numpy, scipy:  python3 -m venv .venv && .venv/bin/pip install pillow numpy scipy
Run:  .venv/bin/python scripts/slice-sprites.py [out_dir]   (default: public/sprites)
To add a sheet, list its sprites in SHEETS in reading order (rows top to bottom, left to right)."""
import sys, pathlib
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path('/Users/kld/Projects/nyusim')
SRC = ROOT / 'docs/sprite-sheets-batch2'
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'public/sprites')
OUT.mkdir(parents=True, exist_ok=True)

# (sheet file, [(name, mode, size)] in reading order). mode: h=height, w=width, m=max side
SHEETS = {
    'sheet_01_chess_hustlers_sprites.png': [('npc_teddy', 'h', 74), ('npc_vee', 'h', 74), ('npc_professor', 'h', 75)],
    'sheet_03_park_regulars_sprites.png': [('npc_reggie', 'h', 76), ('npc_tourist_dad', 'h', 72), ('npc_host', 'h', 72), ('npc_ari', 'h', 72)],
    'sheet_04_park_regulars_portraits.png': [('portrait_reggie', 'h', 62), ('portrait_tourist_dad', 'h', 62), ('portrait_host', 'h', 62),
                                             ('portrait_ari', 'h', 62), ('portrait_brayden', 'h', 62)],
    'sheet_05_hazel_and_bobst.png': [('npc_hazel', 'h', 72), ('portrait_hazel', 'h', 62), ('prop_bobst_computer', 'h', 56), ('portrait_bobst', 'h', 62)],
    'sheet_06_world_props.png': [('prop_albert_kiosk', 'h', 64), ('prop_bench', 'w', 56), ('prop_trash_can', 'h', 30),
                                 ('vehicle_citibike', 'w', 60), ('prop_piano', 'w', 62)],
    'sheet_07_items_and_icons.png': [('item_earbuds', 'm', 40), ('item_peanut', 'm', 34), ('item_peanut_bag', 'm', 42), ('item_dollar', 'm', 44), ('item_coin', 'm', 36),
                                     ('item_camera', 'm', 44), ('fx_speed_puff', 'm', 44), ('item_king_white', 'h', 44), ('item_king_black', 'h', 44), ('item_books', 'm', 42)],
    'sheet_08_lunch_rush_portraits.png': [('portrait_dan', 'h', 62), ('portrait_tourist_mom', 'h', 62), ('portrait_frosh_customer', 'h', 62),
                                          ('portrait_business', 'h', 62), ('portrait_grad', 'h', 62), ('portrait_skater', 'h', 62)],
    'sheet_10_map_pins.png': [(f'pin_{n}', 'm', 32) for n in ['halal', 'chess', 'fountain', 'arch', 'silver', 'bobst', 'kimmel']],
}


GAP = {'sheet_03_park_regulars_sprites.png': 5, 'sheet_04_park_regulars_portraits.png': 3, 'sheet_08_lunch_rush_portraits.png': 3, 'sheet_10_map_pins.png': 3}


def key(img: Image.Image):
    a = np.asarray(img.convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 170) & (b > 170) & (g < 110) & (np.abs(r - b) < 70)
    bg = ndimage.binary_opening(bg, iterations=1) | ((r > 215) & (b > 215) & (g < 60))
    fg = ~bg
    fg = ndimage.binary_opening(fg, iterations=1)  # drop JPEG speckle
    return a.astype(np.uint8), fg


def despill(rgb, fg, px=3):
    """Pull magenta tint out of the outermost foreground pixels only (keeps purple coats purple)."""
    edge = fg & ~ndimage.binary_erosion(fg, iterations=px)
    x = rgb.astype(np.int32)
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    spill = np.clip(np.minimum(r, b) - g - 20, 0, None) * edge
    x[..., 0] -= spill; x[..., 2] -= spill
    return np.clip(x, 0, 255).astype(np.uint8)


def components(fg, gap=22, min_area=900):
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=gap))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        m = (lab[sl] == i) & fg[sl]
        if m.sum() < min_area: continue
        ys, xs = np.nonzero(m)
        boxes.append((sl[0].start + ys.min(), sl[0].start + ys.max() + 1, sl[1].start + xs.min(), sl[1].start + xs.max() + 1, i))
    # reading order: group into rows by vertical overlap
    boxes.sort(key=lambda b: (b[0] + b[1]) / 2)
    rows, cur = [], []
    for b in boxes:
        if cur and (b[0] + b[1]) / 2 > max(c[1] for c in cur): rows.append(cur); cur = []
        cur.append(b)
    if cur: rows.append(cur)
    return [b for row in rows for b in sorted(row, key=lambda b: b[2])], lab


def shrink(rgb, mask, mode, size):
    h, w = mask.shape
    s = size / (h if mode == 'h' else w if mode == 'w' else max(h, w))
    W, H = max(1, round(w * s)), max(1, round(h * s))
    a = mask.astype(np.float32)
    pre = rgb.astype(np.float32) * a[..., None]
    small = lambda arr: np.asarray(Image.fromarray(arr.astype(np.float32), 'F').resize((W, H), Image.BOX))
    A = small(a * 255) / 255
    C = np.stack([small(pre[..., c]) for c in range(3)], -1) / np.maximum(A[..., None], 1e-4)
    out = np.zeros((H, W, 4), np.uint8)
    out[..., :3] = np.clip(C, 0, 255)
    out[..., 3] = np.where(A >= 0.5, 255, 0)
    out[out[..., 3] == 0, :3] = 0
    return out


def save(arr, name):
    Image.fromarray(arr, 'RGBA').save(OUT / f'{name}.png', optimize=True)


for fname, names in SHEETS.items():
    rgb, fg = key(Image.open(SRC / fname))
    rgb = despill(rgb, fg)
    boxes, lab = components(fg, gap=GAP.get(fname, 22))
    if len(boxes) != len(names):
        print(f'!! {fname}: found {len(boxes)} parts, expected {len(names)}: {[(b[0], b[2]) for b in boxes]}'); continue
    for (y0, y1, x0, x1, i), (name, mode, size) in zip(boxes, names):
        m = fg[y0:y1, x0:x1] & (lab[y0:y1, x0:x1] == i)
        out = shrink(rgb[y0:y1, x0:x1], m, mode, size)
        save(out, name)
        print(f'{name:26s} {out.shape[1]}x{out.shape[0]}')

# --- walk sheet: 4x4 grid -> 64px frames, body height 55, feet at y=61 (matches student_walk.png)
rgb, fg = key(Image.open(SRC / 'sheet_09_tourist_dad_walk.png'))
rgb = despill(rgb, fg)
H, W = fg.shape
ch, cw = H // 4, W // 4
cells = []
for r in range(4):
    for c in range(4):
        m = fg[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        lab, n = ndimage.label(m)
        if n: m = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)  # biggest blob only
        ys, xs = np.nonzero(m)
        cells.append((r, c, ys.min(), ys.max() + 1, xs.min(), xs.max() + 1, m))
body_h = np.median([y1 - y0 for (_, _, y0, y1, *_ ) in cells])
s = 55 / body_h
sheet = np.zeros((256, 256, 4), np.uint8)
for r, c, y0, y1, x0, x1, m in cells:
    sub_rgb = rgb[r * ch + y0:r * ch + y1, c * cw + x0:c * cw + x1]
    w, h = x1 - x0, y1 - y0
    out = shrink(sub_rgb, m[y0:y1, x0:x1], 'h', round(h * s))
    oh, ow = out.shape[:2]
    ox, oy = c * 64 + (64 - ow) // 2, r * 64 + 61 - oh
    tile = sheet[oy:oy + oh, ox:ox + ow]
    keep = out[..., 3] > 0
    tile[keep] = out[keep]
save(sheet, 'npc_tourist_dad_walk')
print('npc_tourist_dad_walk       256x256')

# --- stand-in chess portraits (Sheet 2 not generated yet): crop head+shoulders from sheet 1 at full res
rgb, fg = key(Image.open(SRC / 'sheet_01_chess_hustlers_sprites.png'))
rgb = despill(rgb, fg)
boxes, lab = components(fg)
for (y0, y1, x0, x1, i), name in zip(boxes, ['portrait_teddy', 'portrait_vee', 'portrait_professor']):
    m = fg & (lab == i)
    top = y0
    bot = y0 + int((y1 - y0) * 0.46)
    rows = m[top:top + int((y1 - y0) * 0.22)]  # head band -> horizontal center
    xs = np.nonzero(rows.any(0))[0]
    cx = (xs.min() + xs.max()) // 2
    half = int((bot - top) * 0.82 / 2)
    sl = (slice(top, bot), slice(max(0, cx - half), cx + half))
    out = shrink(rgb[sl], m[sl], 'h', 62)
    save(out, name)
    print(f'{name:26s} {out.shape[1]}x{out.shape[0]} (stand-in)')
