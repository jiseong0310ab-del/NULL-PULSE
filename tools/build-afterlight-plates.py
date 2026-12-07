#!/usr/bin/env python3
"""Generate deterministic 35mm analog-film photographic collage plates for TRACK 03: AFTERLIGHT.

All plates are synthesized mathematically from scratch (no external stock imagery) and calibrated
strictly to AFTERLIGHT's daylight editorial palette:
  Paper White #F7F8F6 · Pale Blue #BCD3E6 · Faded Gold #C2A15E · Ink Black #101418

Outputs:
  assets/art/afterlight-sky.jpg      Overexposed summer sky & cumulus halation
  assets/art/afterlight-prism.jpg    Sunlit glass refraction, diagonal rays & caustics
  assets/art/afterlight-horizon.jpg  Quiet summer horizon haze & warm 35mm light leak
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "art"
OUT_DIR.mkdir(parents=True, exist_ok=True)

PAPER = np.array([247, 248, 246], dtype=np.float32) / 255.0
PALE  = np.array([188, 211, 230], dtype=np.float32) / 255.0
DEEP_SKY = np.array([142, 178, 210], dtype=np.float32) / 255.0
GOLD  = np.array([194, 161, 94],  dtype=np.float32) / 255.0
WARM  = np.array([239, 217, 173], dtype=np.float32) / 255.0
INK   = np.array([16,  20,  24],  dtype=np.float32) / 255.0


def smooth_noise(h, w, sigma, rng):
    raw = rng.standard_normal((h, w)).astype(np.float32)
    sm = gaussian_filter(raw, sigma=sigma, mode="reflect")
    sm -= sm.min()
    return sm / (sm.max() + 1e-6)


def fbm(h, w, sigmas, weights, rng):
    acc = np.zeros((h, w), dtype=np.float32)
    total = 0.0
    for s, wt in zip(sigmas, weights):
        acc += smooth_noise(h, w, s, rng) * wt
        total += wt
    acc /= total
    acc -= acc.min()
    return acc / (acc.max() + 1e-6)


def domain_warped_clouds(h, w, rng):
    wx = fbm(h, w, [48, 20, 8], [0.55, 0.3, 0.15], rng)
    wy = fbm(h, w, [44, 18, 7], [0.55, 0.3, 0.15], rng)
    base = fbm(h, w, [64, 28, 12, 5], [0.48, 0.28, 0.16, 0.08], rng)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    sx = np.clip((xx + (wx - 0.5) * 95.0).astype(np.int32), 0, w - 1)
    sy = np.clip((yy + (wy - 0.5) * 60.0).astype(np.int32), 0, h - 1)
    warped = base[sy, sx]
    return gaussian_filter(warped, sigma=1.8)


def add_film_grain(img, rng, strength=0.018):
    h, w, _ = img.shape
    luma_grain = rng.standard_normal((h, w, 1)).astype(np.float32)
    luma_grain = gaussian_filter(luma_grain, sigma=(0.55, 0.55, 0))
    chroma_grain = rng.standard_normal((h, w, 3)).astype(np.float32) * 0.25
    grain = (luma_grain + chroma_grain) * strength
    return np.clip(img + grain, 0.0, 1.0)


def save_jpg(img, name, quality=88):
    arr = np.clip(img * 255.0 + 0.5, 0, 255).astype(np.uint8)
    path = OUT_DIR / name
    Image.fromarray(arr, mode="RGB").save(path, format="JPEG", quality=quality, optimize=True, progressive=True)
    print(f"wrote {path} ({path.stat().st_size // 1024} KB)")


def build_sky(h=512, w=768):
    rng = np.random.default_rng(14601)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / (w - 1)
    v = yy / (h - 1)

    # Clear high-key summer sky vertical gradient (richer pale summer azure at zenith)
    sky_t = np.clip((1.0 - v) ** 0.95, 0, 1)[..., None]
    zenith = np.array([128, 169, 206], dtype=np.float32) / 255.0
    sky = PAPER * (1.0 - sky_t * 0.88) + zenith * (sky_t * 0.56) + PALE * (sky_t * 0.32)

    # Towering bright summer cumulus clouds with soft sunlit crests & pale-blue bellies
    cloud_field = domain_warped_clouds(h, w, rng)
    dome = np.exp(-(((u - 0.58) / 0.44) ** 2 + ((v - 0.72) / 0.52) ** 2))
    clouds = np.clip((cloud_field * (0.42 + 0.68 * dome) - 0.25) * 2.4, 0, 1) ** 0.92
    clouds = gaussian_filter(clouds, sigma=1.4)

    crest = np.clip(clouds - np.roll(clouds, 18, axis=0) * 0.52 - np.roll(clouds, -14, axis=1) * 0.38, 0, 1)
    crest = gaussian_filter(crest, sigma=7.0)
    crest /= (crest.max() + 1e-6)

    belly = np.clip(clouds * (1.0 - crest * 0.78), 0, 1)[..., None]
    img = sky * (1.0 - clouds[..., None] * 0.88) + PAPER * (clouds[..., None] * 0.88)
    img = img * (1.0 - belly * 0.28) + PALE * (belly * 0.28)
    img = np.clip(img + WARM * (crest[..., None] * 0.28), 0, 1)

    # Off-center afternoon golden solar halation + subtle right-edge 35mm light leak
    sun_d = np.hypot((u - 0.78) * 1.25, (v - 0.26))
    halo = np.exp(-sun_d * 2.6)[..., None]
    core = np.exp(-(sun_d ** 2) * 16.0)[..., None]
    leak = (np.exp(-((1.0 - u) * 4.4) ** 2) * (0.35 + 0.65 * np.sin(v * np.pi)))[..., None]

    img = img * (1.0 - halo * 0.40) + WARM * (halo * 0.40)
    img = np.clip(img + PAPER * (core * 0.45) + GOLD * (leak * 0.34), 0, 1)

    img = add_film_grain(img, rng, strength=0.017)
    save_jpg(img, "afterlight-sky.jpg")


def build_prism(h=512, w=768):
    rng = np.random.default_rng(14602)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / (w - 1)
    v = yy / (h - 1)

    # Serene sunlit glass atmosphere: pale cerulean left melting into warm afternoon ivory right
    cool = np.clip(1.0 - u * 0.85 - v * 0.25, 0, 1)[..., None]
    warm_w = np.clip(u * 0.8 + (1.0 - v) * 0.35 - 0.15, 0, 1)[..., None]
    img = PAPER * 0.56 + PALE * (0.44 * cool + 0.18 * (1.0 - cool)) + WARM * (0.28 * warm_w)
    img = np.clip(img, 0, 1)

    # Soft architectural window-mullion / venetian shadow shafts (summer afternoon light on wall)
    diag = u * 0.82 + v * 0.57
    ray1 = np.exp(-((diag - 0.42) / 0.11) ** 2)
    ray2 = np.exp(-((diag - 0.76) / 0.085) ** 2)
    ray3 = np.exp(-((diag - 1.04) / 0.13) ** 2)
    rays = np.clip(ray1 * 0.62 + ray2 * 0.75 + ray3 * 0.55, 0, 1)
    # Chromatic prism fringe along rays (slight blue shift left, warm gold shift right)
    fringe_b = np.exp(-((diag - 0.735) / 0.03) ** 2)[..., None]
    fringe_g = np.exp(-((diag - 0.785) / 0.035) ** 2)[..., None]
    img = img * (1.0 - rays[..., None] * 0.36) + PAPER * (rays[..., None] * 0.36)
    img = img * (1.0 - fringe_b * 0.28) + DEEP_SKY * (fringe_b * 0.28)
    img = img * (1.0 - fringe_g * 0.34) + GOLD * (fringe_g * 0.34)

    # Delicate horizontal anamorphic sun flare & soft circular lens ghosts
    flare_y = np.exp(-((v - 0.37) / 0.014) ** 2) * np.exp(-((u - 0.62) / 0.42) ** 2)
    flare_glow = np.exp(-((v - 0.37) / 0.07) ** 2) * np.exp(-((u - 0.62) / 0.36) ** 2)
    img = np.clip(img + PAPER * (flare_y[..., None] * 0.45) + WARM * (flare_glow[..., None] * 0.30), 0, 1)

    for bx, by, br, col, alpha in [
        (0.22, 0.58, 0.15, DEEP_SKY, 0.18),
        (0.39, 0.48, 0.085, WARM,    0.26),
        (0.62, 0.37, 0.14, PAPER,    0.34),
        (0.76, 0.29, 0.19, GOLD,     0.22),
        (0.84, 0.66, 0.11, PALE,     0.20),
    ]:
        d = np.hypot((u - bx) * 1.48, v - by)
        disc = np.clip((br - d) / 0.022, 0, 1)
        rim = np.exp(-((d - br * 0.94) / 0.011) ** 2) * 0.55
        mask = gaussian_filter(np.clip(disc * 0.58 + rim, 0, 1), sigma=3.0)[..., None]
        img = img * (1.0 - mask * alpha) + col * (mask * alpha)

    # Subtle out-of-focus architectural vertical glass mullions
    for pos, wline, col, a in [(0.31, 0.012, INK, 0.07), (0.67, 0.008, INK, 0.05)]:
        bar = np.exp(-((u - pos) / wline) ** 2)[..., None]
        img = img * (1.0 - bar * a) + col * (bar * a)

    img = add_film_grain(img, rng, strength=0.016)
    save_jpg(img, "afterlight-prism.jpg")


def build_horizon(h=512, w=768):
    rng = np.random.default_rng(14603)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / (w - 1)
    v = yy / (h - 1)

    horizon_y = 0.56
    above = np.clip((horizon_y - v) / horizon_y, 0, 1)
    below = np.clip((v - horizon_y) / (1.0 - horizon_y), 0, 1)

    # Sky above: pale blue zenith melting into bright overexposed white haze at the horizon
    sky = PAPER * (1.0 - above[..., None] * 0.68) + PALE * (above[..., None] * 0.68)
    clouds = domain_warped_clouds(h, w, rng)
    sky = np.clip(sky + PAPER * (clouds[..., None] * 0.26 * (1.0 - above[..., None] * 0.3)), 0, 1)

    # Water / memory sheen below: soft horizontal rippled pale blue + silver paper reflections
    ripples = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), sigma=(1.2, 18.0))
    ripples = (ripples - ripples.min()) / (ripples.max() - ripples.min() + 1e-6)
    sea = PALE * (0.55 + 0.32 * below[..., None]) + PAPER * (0.45 - 0.32 * below[..., None])
    sea = sea * (0.92 + 0.12 * ripples[..., None])

    # Blend seamlessly across the misty horizon
    blend = 1.0 / (1.0 + np.exp(-(v - horizon_y) * 58.0))
    img = sky * (1.0 - blend[..., None]) + sea * blend[..., None]

    # Golden sun reflection pillar & atmospheric horizon glow
    glint_x = np.exp(-((u - 0.54) / (0.09 + 0.14 * below)) ** 2)
    glint_y = np.exp(-((v - horizon_y) / 0.18) ** 2)
    shimmer = glint_x * glint_y * (0.65 + 0.35 * ripples)
    img = img * (1.0 - shimmer[..., None] * 0.45) + WARM * (shimmer[..., None] * 0.45)
    img = np.clip(img + GOLD * (glint_x[..., None] * np.exp(-((v - horizon_y) / 0.045) ** 2)[..., None] * 0.28), 0, 1)

    # Left-edge warm 35mm film leak
    leak = np.exp(-(u * 6.5) ** 2)[..., None] * 0.24
    img = img * (1.0 - leak) + GOLD * leak

    img = add_film_grain(img, rng, strength=0.018)
    save_jpg(img, "afterlight-horizon.jpg")


if __name__ == "__main__":
    build_sky()
    build_prism()
    build_horizon()
