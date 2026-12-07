#!/usr/bin/env python3
"""Developer analysis for rendered tracks (optional; needs numpy, scipy, matplotlib).

  python3 tools/analyze-audio.py build/lost-signal.wav [--png build/spectrogram.png] [--json build/analysis.json]
  python3 tools/analyze-audio.py build/synaptic-error.wav --track synaptic-error

Reports integrated loudness (ITU-R BS.1770 K-weighting with gating), per-section loudness,
peak, crest factor, spectral band balance, discontinuity ("click") candidates, and the
envelope of the limiter's work. It cannot judge musical quality — only measurable faults.
"""
import json, sys, argparse
import numpy as np
from scipy.io import wavfile
from scipy import signal

TRACKS = {
    'lost-signal': (130, [('INTRO', 1, 8), ('BUILD', 9, 16), ('DROP', 17, 28), ('BREAKDOWN', 29, 36), ('FINAL DROP', 37, 44), ('OUTRO', 45, 48)]),
    'synaptic-error': (155, [('INTRO', 1, 8), ('BUILD', 9, 16), ('DROP A', 17, 32), ('SWITCH', 33, 40), ('BREAK', 41, 48), ('DROP B', 49, 64), ('OUTRO', 65, 68)]),
    'afterlight': (146, [('DAWN', 1, 8), ('GLOW', 9, 16), ('LIGHT A', 17, 32), ('AFTERIMAGE', 33, 40), ('ASCENT', 41, 48), ('LIGHT B', 49, 60), ('FADE', 61, 64)]),
}
BPM, SECTIONS = TRACKS['lost-signal']; SPS = 60 / BPM / 4; LEAD_IN = 0.5


def kweight(x, fs):
    # pyloudnorm-style coefficients computed for arbitrary fs
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = np.tan(np.pi * f0 / fs); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    b = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]
    a = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    y = signal.lfilter(b, a, x, axis=0)
    f0, Q = 38.13547087602444, 0.5003270373238773
    K = np.tan(np.pi * f0 / fs)
    a = [1, 2 * (K * K - 1) / (1 + K / Q + K * K), (1 - K / Q + K * K) / (1 + K / Q + K * K)]
    return signal.lfilter([1, -2, 1], a, y, axis=0)


def lufs_blocks(x, fs, win=0.4, hop=0.1):
    y = kweight(x, fs)
    n, h = int(win * fs), int(hop * fs)
    out = []
    for s in range(0, len(y) - n, h):
        ms = np.mean(y[s:s + n] ** 2, axis=0).sum()
        out.append(-0.691 + 10 * np.log10(ms + 1e-12))
    return np.array(out)


def integrated(x, fs):
    b = lufs_blocks(x, fs)
    b = b[b > -70]
    if len(b) == 0: return -70
    rel = -0.691 + 10 * np.log10(np.mean(10 ** ((b + 0.691) / 10))) - 10
    b2 = b[b > rel]
    return -0.691 + 10 * np.log10(np.mean(10 ** ((b2 + 0.691) / 10)))


def main():
    global BPM, SECTIONS, SPS
    ap = argparse.ArgumentParser(); ap.add_argument('wav'); ap.add_argument('--png'); ap.add_argument('--json')
    ap.add_argument('--track', default='lost-signal', choices=sorted(TRACKS))
    a = ap.parse_args()
    BPM, SECTIONS = TRACKS[a.track]; SPS = 60 / BPM / 4
    fs, x = wavfile.read(a.wav)
    x = x.astype(np.float64)
    if x.dtype.kind == 'i': x /= 32768
    rep = {'file': a.wav, 'seconds': len(x) / fs}
    rep['peak_dbfs'] = float(20 * np.log10(np.max(np.abs(x)) + 1e-12))
    rep['integrated_lufs'] = float(integrated(x, fs))
    rep['dc_offset'] = [float(np.mean(x[:, 0])), float(np.mean(x[:, 1]))]
    sec = []
    bands = [(20, 60), (60, 250), (250, 1000), (1000, 4000), (4000, 12000), (12000, 20000)]
    for name, b0, b1 in SECTIONS:
        s, e = int((LEAD_IN + (b0 - 1) * 16 * SPS) * fs), int((LEAD_IN + b1 * 16 * SPS) * fs)
        seg = x[s:e]
        rms = np.sqrt(np.mean(seg ** 2))
        f, P = signal.welch(seg.mean(axis=1), fs, nperseg=8192)
        tot = P.sum()
        bal = {f'{lo}-{hi}': round(float(10 * np.log10(P[(f >= lo) & (f < hi)].sum() / tot + 1e-12)), 1) for lo, hi in bands}
        sec.append({'section': name, 'lufs': round(float(integrated(seg, fs)), 1), 'rms_db': round(float(20 * np.log10(rms + 1e-12)), 1),
                    'peak_db': round(float(20 * np.log10(np.max(np.abs(seg)) + 1e-12)), 1),
                    'crest_db': round(float(20 * np.log10(np.max(np.abs(seg)) / (rms + 1e-12))), 1),
                    'centroid_hz': round(float((f * P).sum() / tot)), 'bands_db_rel': bal,
                    'stereo_corr': round(float(np.corrcoef(seg[:, 0], seg[:, 1])[0, 1]), 2)})
    rep['sections'] = sec
    # discontinuity candidates: second difference far above its local level, outside drum hits
    d2 = np.abs(np.diff(x.mean(axis=1), 2))
    loc = signal.medfilt(d2[::32], 31).repeat(32)[:len(d2)] + 1e-5
    cand = np.where(d2 > 60 * loc)[0]
    groups = []
    for c in cand:
        if not groups or c - groups[-1][-1] > fs * 0.01: groups.append([c])
        else: groups[-1].append(c)
    rep['click_candidates'] = [round(g[0] / fs, 3) for g in groups][:40]
    rep['click_candidate_count'] = len(groups)
    print(json.dumps(rep, indent=1, ensure_ascii=False))
    if a.json:
        open(a.json, 'w').write(json.dumps(rep, indent=1))
    if a.png:
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, ax = plt.subplots(3, 1, figsize=(18, 11), gridspec_kw={'height_ratios': [3, 1, 1]})
        m = x.mean(axis=1)
        f, t, S = signal.spectrogram(m, fs, nperseg=4096, noverlap=3072)
        ax[0].pcolormesh(t, f, 10 * np.log10(S + 1e-14), shading='auto', vmin=-130, vmax=-40, cmap='magma')
        ax[0].set_yscale('symlog', linthresh=200); ax[0].set_ylim(30, 18000); ax[0].set_ylabel('Hz')
        st = lufs_blocks(x, fs, 3.0, 0.25)
        ax[1].plot(np.arange(len(st)) * 0.25 + 1.5, st, color='k'); ax[1].set_ylim(-45, -5); ax[1].set_ylabel('short-term LUFS')
        env = np.sqrt(signal.resample_poly(m ** 2, 1, 441))
        ax[2].plot(np.arange(len(env)) / 100, 20 * np.log10(env + 1e-9), lw=0.5); ax[2].set_ylim(-60, 0); ax[2].set_ylabel('RMS dB')
        for a_ in ax:
            for name, b0, b1 in SECTIONS:
                t0 = LEAD_IN + (b0 - 1) * 16 * SPS
                a_.axvline(t0, color='c', lw=0.8)
            a_.set_xlim(0, len(x) / fs)
        for name, b0, b1 in SECTIONS:
            ax[0].text(LEAD_IN + (b0 - 1) * 16 * SPS + 0.3, 12000, name, color='w', fontsize=9)
        plt.tight_layout(); plt.savefig(a.png, dpi=80)


if __name__ == '__main__':
    main()
