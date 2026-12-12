"""Export dialogue poses from the original Lumen actor sheets."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[2] / "webapp/frontend/assets/lumen"
SIDE = 160
POSES = ((0, 0), (2, 1), (3, 0), (3, 2), (0, 3))

NPCS = {
    "npc-taren": ("#6b392d", "#9d6344", "#262424", "#574038", "#e7ad77", "#8d563a"),
    "npc-essa": ("#37364e", "#6a637b", "#2b232e", "#665667", "#d9aa87", "#976b5a"),
}


def npc_pose(colors, expression, engineer):
    coat, seam, hair, hairlight, skin, shade = colors
    portrait = Image.new("RGBA", (64, 64))
    draw = ImageDraw.Draw(portrait)
    dark = "#211822"
    draw.polygon([(2, 63), (5, 50), (13, 43), (22, 38), (20, 33), (17, 26),
                  (18, 14), (26, 6), (38, 4), (47, 10), (50, 20), (49, 31),
                  (46, 40), (54, 46), (60, 55), (62, 63)], fill=dark)
    draw.polygon([(5, 63), (9, 51), (20, 44), (31, 41), (42, 41),
                  (53, 49), (58, 60), (57, 63)], fill=coat)
    draw.polygon([(9, 52), (20, 44), (26, 44), (19, 53), (15, 63), (8, 63)], fill=seam)
    draw.polygon([(34, 41), (44, 44), (39, 62), (29, 61), (19, 48), (22, 43)], fill="#263236")
    draw.polygon([(25, 16), (39, 12), (47, 18), (47, 28), (50, 31),
                  (46, 35), (43, 41), (36, 45), (29, 41), (23, 35), (22, 25)], fill=shade)
    draw.polygon([(27, 16), (40, 13), (46, 20), (44, 24), (46, 32),
                  (43, 34), (43, 39), (36, 41), (30, 37), (25, 31)], fill=skin)
    draw.polygon([(18, 27), (18, 16), (22, 9), (33, 6), (43, 8), (47, 13),
                  (44, 17), (35, 18), (29, 23), (25, 21), (23, 32)], fill=hair)
    draw.line([(22, 16), (26, 11), (32, 9), (38, 10), (31, 13)], fill=hairlight, width=3)
    if engineer:
        draw.polygon([(23, 16), (17, 24), (16, 40), (22, 45), (27, 33), (26, 22)], fill=hair)
        draw.polygon([(26, 37), (37, 39), (46, 34), (45, 41), (38, 46), (29, 43)], fill="#375457")
        draw.line([(27, 39), (37, 41), (44, 38)], fill="#71948b", width=2)
        draw.point((22, 19), fill="#dfb67a")
    else:
        draw.line([(25, 35), (31, 38), (35, 41), (42, 38)], fill="#5e3a32", width=2)
        draw.line([(31, 13), (32, 18), (30, 20)], fill="#c19d7f", width=2)
        draw.line([(27, 45), (32, 52), (37, 53), (44, 46)], fill="#b48867", width=2)
    expressions = (
        ([(32, 24), (37, 25)], (37, 34, 42, 35)),
        ([(32, 22), (38, 25)], (37, 34, 43, 37)),
        ([(31, 21), (38, 22)], (38, 33, 42, 37)),
        ([(32, 23), (38, 21)], (37, 34, 41, 36)),
        ([(32, 25), (37, 24)], (37, 35, 42, 35)),
    )
    brow, mouth = expressions[expression]
    draw.line(brow, fill=dark, width=2)
    draw.line([(41, 24 if expression<2 else 22), (44, 24)], fill=dark)
    if expression in (2, 3):
        draw.rectangle((33, 26, 37, 28), fill="#f3d9b8")
        draw.rectangle((35, 26, 36, 28), fill=dark)
    else:
        draw.line([(33, 28 if expression==4 else 26), (37, 27)], fill=dark, width=2)
    draw.point((42, 27), fill=dark)
    if not engineer:
        draw.rectangle(mouth, fill=dark)
    draw.line([(11, 57), (17, 55), (20, 57)], fill="#dfb67a", width=2)
    return portrait.resize((SIDE, SIDE), Image.Resampling.NEAREST)


def build():
    assets = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    output = ROOT / "expressions"
    output.mkdir(exist_ok=True)
    for name, metadata in assets["actors"].items():
        if name == "arena-tick":
            continue
        image = Image.open(ROOT / f"{name}.png").convert("RGBA")
        side = metadata["frameSize"]
        frames = [image.crop((column*side, row*side, (column+1)*side, (row+1)*side))
                  for row, column in POSES]
        boxes = [frame.getbbox() for frame in frames]
        bounds = (
            min(box[0] for box in boxes),
            min(box[1] for box in boxes),
            max(box[2] for box in boxes),
            max(box[3] for box in boxes),
        )
        strip = Image.new("RGBA", (SIDE * len(frames), SIDE))
        for index, frame in enumerate(frames):
            pose = ImageOps.contain(frame.crop(bounds), (SIDE-2, SIDE-2), Image.Resampling.NEAREST)
            strip.alpha_composite(pose, (index*SIDE + (SIDE-pose.width)//2, SIDE-pose.height-1))
        strip.save(output / f"{name}.webp", lossless=True, method=6)
    for name, colors in NPCS.items():
        strip = Image.new("RGBA", (SIDE * len(POSES), SIDE))
        for expression in range(len(POSES)):
            strip.alpha_composite(npc_pose(colors, expression, name == "npc-essa"), (SIDE*expression, 0))
        strip.save(output / f"{name}.webp", lossless=True, method=6)


if __name__ == "__main__":
    build()
