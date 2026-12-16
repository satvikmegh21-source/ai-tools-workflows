#!/usr/bin/env python3
"""Generate a clean 30-second 1080p product walkthrough MP4 for KoshAI."""

from __future__ import annotations

import math
import shutil
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "output" / "assets"
WORK_DIR = ROOT / "output" / ".build_tmp"
OUT_MP4 = ROOT / "output" / "koshai-demo.mp4"
LOGO_PATH = ROOT / "public" / "logo.png"

SANS_BOLD = "/usr/share/fonts/noto/NotoSans-Bold.ttf"
SANS_SEMIBOLD = "/usr/share/fonts/noto/NotoSans-SemiBold.ttf"
SANS_MEDIUM = "/usr/share/fonts/noto/NotoSans-Medium.ttf"
SANS_REGULAR = "/usr/share/fonts/noto/NotoSans-Regular.ttf"
MONO_MEDIUM = "/home/satvik/.fonts/JetBrainsMono-Medium.ttf"
MONO_BOLD = "/home/satvik/.fonts/JetBrainsMono-Bold.ttf"

FPS = 30
WIDTH = 1920
HEIGHT = 1080
FADE_S = 0.5


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size=size)


def create_radial_dark_bg(w: int, h: int) -> Image.Image:
    base = Image.new("RGBA", (w, h), (7, 11, 22, 255))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)
    draw.ellipse(
        [int(w * 0.15), int(-h * 0.25), int(w * 0.85), int(h * 0.55)],
        fill=(14, 165, 233, 46),
    )
    draw.ellipse(
        [int(w * 0.25), int(h * 0.45), int(w * 0.95), int(h * 1.15)],
        fill=(16, 185, 129, 36),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=140))
    return Image.alpha_composite(base, glow).convert("RGB")


def create_light_studio_bg(w: int, h: int) -> Image.Image:
    base = Image.new("RGBA", (w, h), (241, 245, 249, 255))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)
    draw.ellipse(
        [int(-w * 0.1), int(-h * 0.2), int(w * 0.65), int(h * 0.7)],
        fill=(255, 255, 255, 190),
    )
    draw.ellipse(
        [int(w * 0.45), int(h * 0.35), int(w * 1.1), int(h * 1.2)],
        fill=(226, 232, 240, 210),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=140))
    return Image.alpha_composite(base, glow).convert("RGB")


def rounded_rect_mask(size: tuple[int, int], radius: int) -> Image.Image:
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle([(0, 0), (size[0] - 1, size[1] - 1)], radius=radius, fill=255)
    return mask


def compose_ui_canvas(
    screenshot_path: Path,
    out_path: Path,
    dark_mode: bool,
    canvas_w: int = 2560,
    canvas_h: int = 1440,
) -> None:
    bg = (
        create_radial_dark_bg(canvas_w, canvas_h)
        if dark_mode
        else create_light_studio_bg(canvas_w, canvas_h)
    ).convert("RGBA")

    card_w = 2176
    card_h = 1224
    card_x = (canvas_w - card_w) // 2
    card_y = 66
    radius = 24

    # Soft studio drop shadow
    shadow = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    shadow_alpha = 140 if dark_mode else 52
    s_draw.rounded_rectangle(
        [(card_x, card_y + 14), (card_x + card_w, card_y + card_h + 14)],
        radius=radius,
        fill=(2, 6, 23, shadow_alpha),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=36))
    bg = Image.alpha_composite(bg, shadow)

    shot = Image.open(screenshot_path).convert("RGBA")
    shot = shot.resize((card_w, card_h), Image.Resampling.LANCZOS)
    mask = rounded_rect_mask((card_w, card_h), radius)
    shot.putalpha(mask)

    bg.paste(shot, (card_x, card_y), shot)

    # Crisp 2px outer hairline border
    border = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    b_draw = ImageDraw.Draw(border)
    border_col = (255, 255, 255, 42) if dark_mode else (15, 23, 42, 32)
    b_draw.rounded_rectangle(
        [(card_x, card_y), (card_x + card_w - 1, card_y + card_h - 1)],
        radius=radius,
        outline=border_col,
        width=2,
    )
    bg = Image.alpha_composite(bg, border).convert("RGB")
    bg.save(out_path, format="PNG")


def compose_caption_overlay(
    out_path: Path,
    kicker: str,
    title: str,
    accent_rgb: tuple[int, int, int] = (16, 185, 129),
) -> None:
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    font_kicker = load_font(MONO_BOLD, 17)
    font_title = load_font(SANS_SEMIBOLD, 23)

    kicker_bbox = draw.textbbox((0, 0), kicker, font=font_kicker)
    title_bbox = draw.textbbox((0, 0), title, font=font_title)
    kw = kicker_bbox[2] - kicker_bbox[0]
    tw = title_bbox[2] - title_bbox[0]

    pad_x = 22
    dot_space = 22
    sep_space = 24
    pill_w = pad_x * 2 + dot_space + kw + sep_space + tw
    pill_h = 52
    x0 = (WIDTH - pill_w) // 2
    y0 = HEIGHT - pill_h - 20

    # Backdrop pill shadow
    shadow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    s_draw.rounded_rectangle(
        [(x0, y0 + 6), (x0 + pill_w, y0 + pill_h + 6)],
        radius=pill_h // 2,
        fill=(2, 6, 23, 120),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=14))
    overlay = Image.alpha_composite(overlay, shadow)
    draw = ImageDraw.Draw(overlay)

    draw.rounded_rectangle(
        [(x0, y0), (x0 + pill_w, y0 + pill_h)],
        radius=pill_h // 2,
        fill=(11, 17, 32, 236),
        outline=(255, 255, 255, 48),
        width=2,
    )

    # Accent status dot
    dot_r = 6
    dot_cx = x0 + pad_x + dot_r
    dot_cy = y0 + pill_h // 2
    draw.ellipse(
        [(dot_cx - dot_r, dot_cy - dot_r), (dot_cx + dot_r, dot_cy + dot_r)],
        fill=(*accent_rgb, 255),
    )

    kicker_x = x0 + pad_x + dot_space
    kicker_y = y0 + (pill_h - (kicker_bbox[3] - kicker_bbox[1])) // 2 - kicker_bbox[1]
    draw.text((kicker_x, kicker_y), kicker, font=font_kicker, fill=(148, 163, 184, 255))

    sep_x = kicker_x + kw + sep_space // 2
    draw.line(
        [(sep_x, y0 + 18), (sep_x, y0 + pill_h - 18)],
        fill=(255, 255, 255, 55),
        width=2,
    )

    title_x = kicker_x + kw + sep_space
    title_y = y0 + (pill_h - (title_bbox[3] - title_bbox[1])) // 2 - title_bbox[1]
    draw.text((title_x, title_y), title, font=font_title, fill=(248, 250, 252, 255))

    overlay.save(out_path, format="PNG")


def draw_centered_text(
    draw: ImageDraw.ImageDraw,
    y: int,
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int, int],
    canvas_w: int = WIDTH,
) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (canvas_w - tw) // 2
    draw.text((x, y - bbox[1]), text, font=font, fill=fill)
    return y + th


def compose_brand_card(
    out_path: Path,
    headline: str,
    subtitle: str,
    pill_text: str,
    footer_note: str | None = None,
    pill_is_url: bool = False,
) -> None:
    bg = create_radial_dark_bg(WIDTH, HEIGHT).convert("RGBA")

    # Subtle grid lines
    grid = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    g_draw = ImageDraw.Draw(grid)
    for gx in range(0, WIDTH, 96):
        g_draw.line([(gx, 0), (gx, HEIGHT)], fill=(255, 255, 255, 8), width=1)
    for gy in range(0, HEIGHT, 96):
        g_draw.line([(0, gy), (WIDTH, gy)], fill=(255, 255, 255, 8), width=1)
    bg = Image.alpha_composite(bg, grid)

    draw = ImageDraw.Draw(bg)

    # Logo emblem centered
    logo = Image.open(LOGO_PATH).convert("RGBA").resize((156, 156), Image.Resampling.LANCZOS)
    logo_x = (WIDTH - 156) // 2
    logo_y = 220 if footer_note else 255
    bg.paste(logo, (logo_x, logo_y), logo)

    font_h1 = load_font(SANS_BOLD, 92)
    font_sub = load_font(SANS_REGULAR, 36)
    font_pill = load_font(MONO_MEDIUM, 30 if pill_is_url else 24)

    y_next = draw_centered_text(
        draw, logo_y + 190, headline, font_h1, (248, 250, 252, 255)
    )
    y_next = draw_centered_text(
        draw, y_next + 24, subtitle, font_sub, (148, 163, 184, 255)
    )

    # Pill badge / URL CTA (alpha-composited cleanly on its own RGBA layer)
    pill_bbox = draw.textbbox((0, 0), pill_text, font=font_pill)
    pw = (pill_bbox[2] - pill_bbox[0]) + 72
    ph = 68 if pill_is_url else 56
    px0 = (WIDTH - pw) // 2
    py0 = y_next + 52

    pill_fill = (16, 185, 129, 36) if pill_is_url else (255, 255, 255, 24)
    pill_outline = (52, 211, 153, 175) if pill_is_url else (255, 255, 255, 72)
    pill_fg = (110, 231, 183, 255) if pill_is_url else (226, 232, 240, 255)

    pill_layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    p_draw = ImageDraw.Draw(pill_layer)
    p_draw.rounded_rectangle(
        [(px0, py0), (px0 + pw, py0 + ph)],
        radius=ph // 2,
        fill=pill_fill,
        outline=pill_outline,
        width=2,
    )
    ptx = px0 + (pw - (pill_bbox[2] - pill_bbox[0])) // 2
    pty = py0 + (ph - (pill_bbox[3] - pill_bbox[1])) // 2 - pill_bbox[1]
    p_draw.text((ptx, pty), pill_text, font=font_pill, fill=pill_fg)
    bg = Image.alpha_composite(bg, pill_layer)
    draw = ImageDraw.Draw(bg)

    if footer_note:
        font_foot = load_font(MONO_MEDIUM, 22)
        draw_centered_text(
            draw, py0 + ph + 44, footer_note, font_foot, (148, 163, 184, 255)
        )

    bg.convert("RGB").save(out_path, format="PNG")


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True)


def render_zoom_clip(
    canvas_png: Path,
    overlay_png: Path | None,
    out_mp4: Path,
    duration_s: float,
    zoom_expr: str,
    x_expr: str,
    y_expr: str,
    fade_in_s: float = 0.0,
    fade_out_s: float = 0.0,
) -> None:
    frames = max(1, int(round(duration_s * FPS)))
    zoom_filter = (
        f"zoompan=z='{zoom_expr}':x='{x_expr}':y='{y_expr}':"
        f"d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},format=yuv420p"
    )

    cmd = ["ffmpeg", "-y", "-i", str(canvas_png)]
    if overlay_png is not None:
        cmd += ["-loop", "1", "-t", f"{duration_s:.3f}", "-i", str(overlay_png)]
        filter_complex = f"[0:v]{zoom_filter}[bg];[bg][1:v]overlay=0:0:shortest=1"
        if fade_in_s > 0:
            filter_complex += f",fade=t=in:st=0:d={fade_in_s:.3f}"
        if fade_out_s > 0:
            fade_st = max(0.0, duration_s - fade_out_s)
            filter_complex += f",fade=t=out:st={fade_st:.3f}:d={fade_out_s:.3f}"
        filter_complex += ",format=yuv420p[v]"
        cmd += ["-filter_complex", filter_complex, "-map", "[v]"]
    else:
        vf = zoom_filter
        if fade_in_s > 0:
            vf += f",fade=t=in:st=0:d={fade_in_s:.3f}"
        if fade_out_s > 0:
            fade_st = max(0.0, duration_s - fade_out_s)
            vf += f",fade=t=out:st={fade_st:.3f}:d={fade_out_s:.3f}"
        cmd += ["-vf", vf]

    cmd += [
        "-t",
        f"{duration_s:.3f}",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        str(out_mp4),
    ]
    run(cmd)


def main() -> None:
    if WORK_DIR.exists():
        shutil.rmtree(WORK_DIR)
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)

    # 1. Build 1080p brand cards + 2560x1440 UI canvases + caption overlays
    intro_png = WORK_DIR / "intro.png"
    compose_brand_card(
        intro_png,
        headline="KoshAI",
        subtitle="Curated AI Tools, Autonomous Agents & Playbooks",
        pill_text="98 TESTED TOOLS & AGENTS",
        footer_note=None,
    )

    outro_png = WORK_DIR / "outro.png"
    compose_brand_card(
        outro_png,
        headline="KoshAI",
        subtitle="Discover, Filter & Compare Real AI Developer Workflows",
        pill_text="https://koshai-orcin.vercel.app/",
        footer_note="OPEN SOURCE  ·  FREE / BYOK  ·  LOCAL OLLAMA  ·  MCP READY",
        pill_is_url=True,
    )

    scenes = [
        {
            "name": "hero",
            "src": ASSETS_DIR / "scene1_hero.png",
            "dark": False,
            "kicker": "01 / DIRECTORY",
            "title": "Curated AI Tools & Autonomous Agents",
            "accent": (16, 185, 129),
            "dur": 4.8,
            "zoom": "1.00+0.04*(on/144)",
            "x": "(iw-iw/zoom)*0.28",
            "y": "(ih-ih/zoom)*0.32",
        },
        {
            "name": "filters",
            "src": ASSETS_DIR / "scene2_filters.png",
            "dark": False,
            "kicker": "02 / FILTERING",
            "title": "Filter by Pricing, Open Source, MCP & Stack",
            "accent": (14, 165, 233),
            "dur": 9.5,
            "zoom": "1.03+0.03*(on/285)",
            "x": "(iw-iw/zoom)*0.45",
            "y": "(ih-ih/zoom)*(0.12+0.68*(on/285))",
        },
        {
            "name": "compare",
            "src": ASSETS_DIR / "scene3_compare.png",
            "dark": True,
            "kicker": "03 / COMPARE MATRIX",
            "title": "Highlight Differences Across Pricing, License & MCP",
            "accent": (245, 158, 11),
            "dur": 5.0,
            "zoom": "1.01+0.04*(on/150)",
            "x": "(iw-iw/zoom)*0.40",
            "y": "(ih-ih/zoom)*(0.25+0.35*(on/150))",
        },
        {
            "name": "playbook",
            "src": ASSETS_DIR / "scene4_playbook.png",
            "dark": False,
            "kicker": "04 / PLAYBOOKS",
            "title": "Step-by-Step Guides & CopyBlock Interpolation",
            "accent": (16, 185, 129),
            "dur": 5.0,
            "zoom": "1.02+0.04*(on/150)",
            "x": "(iw-iw/zoom)*0.45",
            "y": "(ih-ih/zoom)*(0.20+0.72*(on/150))",
        },
    ]

    clips: list[tuple[Path, float, str]] = []

    c0 = WORK_DIR / "clip0_intro.mp4"
    render_zoom_clip(
        intro_png,
        None,
        c0,
        duration_s=2.2,
        zoom_expr="1.00+0.025*(on/66)",
        x_expr="(iw-iw/zoom)/2",
        y_expr="(ih-ih/zoom)/2",
        fade_in_s=0.3,
    )
    clips.append((c0, 2.2, "fade"))

    for idx, sc in enumerate(scenes, start=1):
        canvas_png = WORK_DIR / f"canvas_{idx}.png"
        overlay_png = WORK_DIR / f"overlay_{idx}.png"
        clip_mp4 = WORK_DIR / f"clip{idx}_{sc['name']}.mp4"
        compose_ui_canvas(sc["src"], canvas_png, dark_mode=sc["dark"])
        compose_caption_overlay(
            overlay_png,
            kicker=sc["kicker"],
            title=sc["title"],
            accent_rgb=sc["accent"],
        )
        render_zoom_clip(
            canvas_png,
            overlay_png,
            clip_mp4,
            duration_s=sc["dur"],
            zoom_expr=sc["zoom"],
            x_expr=sc["x"],
            y_expr=sc["y"],
        )
        transition = "smoothleft" if sc["name"] in {"filters", "playbook"} else "fade"
        clips.append((clip_mp4, sc["dur"], transition))

    c5 = WORK_DIR / "clip5_outro.mp4"
    render_zoom_clip(
        outro_png,
        None,
        c5,
        duration_s=6.0,
        zoom_expr="1.02-0.02*(on/180)",
        x_expr="(iw-iw/zoom)/2",
        y_expr="(ih-ih/zoom)/2",
        fade_out_s=0.45,
    )
    clips.append((c5, 6.0, "fade"))

    # Chain xfade transitions cleanly to produce exact 30.00s output
    inputs: list[str] = []
    for clip_path, _, _ in clips:
        inputs += ["-i", str(clip_path)]

    filter_parts: list[str] = []
    cum = clips[0][1]
    prev_label = "[0:v]"
    for i in range(1, len(clips)):
        offset = cum - FADE_S
        out_label = f"[v{i}]" if i < len(clips) - 1 else "[vout]"
        trans = clips[i][2]
        filter_parts.append(
            f"{prev_label}[{i}:v]xfade=transition={trans}:duration={FADE_S:.3f}:offset={offset:.3f}{out_label}"
        )
        cum = offset + clips[i][1]
        prev_label = out_label

    filter_complex = ";".join(filter_parts)
    run(
        [
            "ffmpeg",
            "-y",
            *inputs,
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(OUT_MP4),
        ]
    )

    shutil.rmtree(WORK_DIR, ignore_errors=True)
    print(f"Exported {OUT_MP4} ({cum:.2f}s)")


if __name__ == "__main__":
    main()
