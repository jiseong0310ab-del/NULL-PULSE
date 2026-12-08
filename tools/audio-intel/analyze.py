#!/usr/bin/env python3
"""EXTERNAL AUDIO INTELLIGENCE — analyse a finished recording (not one this project composed).

    python tools/audio-intel/analyze.py <audio.mp3> --out <dir> --work <cache-dir> [--corrections <json>]

Writes, into <dir>:
  audio-metadata.json      file, codec, hashes, loudness (BS.1770), true peak, clipping, silence, stereo
  beat-map.json            three beat trackers, cross-agreement, refined beats, downbeats, bars
  tempo-map.json           beat anchors (song seconds), local tempo curve, constant-tempo comparison
  onset-map.json           per-stem onsets (kick / snare / hat estimates, bass, keys, vocal syllables)
  vocal-map.json           vocal activity, phrases (entry / exit), per-phrase pitch range
  melody-map.json          vocal notes (Basic Pitch) cross-checked against pYIN and Melodia
  harmony-map.json         key (four profiles), chords per beat and bar
  section-map.json         novelty boundaries, stem activity per bar, sections (auto + corrected)
  energy-map.json          per-bar loudness, band energy, centroid, onset density, stem levels
  analysis-confidence.json what agrees, what does not, and where a human must listen

Every detected value carries the method that produced it. Nothing here is composed: a value that
no method detected is absent, never filled in. Manual corrections (--corrections) are applied on
top of the automatic result and every corrected item is marked `source: "corrected"` with the reason.

Requires the venv described in tools/audio-intel/README.md (librosa, essentia, madmom, demucs,
basic-pitch + onnxruntime, pyloudnorm, soundfile) and ffmpeg/ffprobe on PATH.
"""
import argparse, hashlib, json, os, subprocess, sys, math, re
import numpy as np

SR = 44100
STEMS = ['drums', 'bass', 'other', 'vocals']


# ── helpers ──────────────────────────────────────────────────────────────────────────────────────
def r(x, n=4):
    if isinstance(x, (list, tuple)): return [r(v, n) for v in x]
    if isinstance(x, np.ndarray): return [r(float(v), n) for v in x]
    if x is None: return None
    x = float(x)
    return None if not math.isfinite(x) else round(x, n)


def db(x, floor=1e-12): return 10 * np.log10(np.maximum(x, floor))


def write(out, name, obj):
    # small summaries stay indented for reading and diffs; long event lists are written compactly
    text = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    if len(text) < 40000: text = json.dumps(obj, ensure_ascii=False, indent=1)
    with open(os.path.join(out, name), 'w') as f: f.write(text + '\n')
    print(f'  wrote {name}')


def decode(path, sr=SR, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-acodec', 'pcm_f32le',
                          '-ac', str(ch), '-ar', str(sr), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, ch).copy()


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()


def load_stem(work, name):
    import soundfile as sf
    x, sr = sf.read(os.path.join(work, 'stems', f'{name}.wav'), dtype='float32')
    assert sr == SR, sr
    return x.mean(axis=1) if x.ndim == 2 else x


# ── 1. metadata, loudness, peaks ─────────────────────────────────────────────────────────────────
def mp3_headers(path):
    """Xing/Info/LAME/VBRI tags decide whether decoders can trim the encoder delay (gapless)."""
    with open(path, 'rb') as f: head = f.read(1 << 16)
    off = 0
    if head[:3] == b'ID3':
        size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]
        off = 10 + size
    first = head[off:off + 2048]
    return {'id3v2': head[:3] == b'ID3', 'xing': b'Xing' in first, 'info': b'Info' in first,
            'lame': b'LAME' in first, 'vbri': b'VBRI' in first, 'firstFrameOffset': off}


def provenance(path):
    """Content Credentials (C2PA) embedded in the file, if any. Facts about origin — never a licence."""
    try:
        from c2pa import Reader
    except ImportError:
        return {'c2pa': 'not checked (pip install c2pa-python)'}
    try:
        j = json.loads(Reader(path).json())
    except Exception as e:  # no manifest, or unreadable
        return {'c2pa': None, 'note': str(e)[:200]}
    m = j['manifests'][j['active_manifest']]
    return {'c2pa': {
        'claimGenerator': m.get('claim_generator_info'),
        'actions': [a for x in m.get('assertions', []) if x['label'].startswith('c2pa.actions') for a in x['data'].get('actions', [])],
        'signature': m.get('signature_info'),
        'validationState': j.get('validation_state'),
        'validationStatus': j.get('validation_status'),
    }, 'note': 'provenance only: it says who generated / signed the file, not what use is permitted'}


def kweight(x, fs=SR):
    from scipy import signal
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


def ffmpeg_ebur128(path):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True)
    tail = p.stderr[p.stderr.rfind('Summary:'):]
    grab = lambda k: float(re.search(k + r':\s+(-?[\d.]+|-inf)', tail).group(1).replace('-inf', '-1e9'))
    return {'integratedLUFS': grab('I'), 'lraLU': grab('LRA'), 'truePeakDBTP': grab('Peak')}


def stage_meta(path, x, out):
    import pyloudnorm as pyln
    from scipy import signal
    probe = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_format', '-show_streams', '-of', 'json', path],
                                      check=True, capture_output=True, text=True).stdout)
    st = probe['streams'][0]
    mono = x.mean(axis=1)
    lufs = pyln.Meter(SR).integrated_loudness(x.astype(np.float64))
    up = signal.resample_poly(x, 4, 1, axis=0)
    tp = 20 * np.log10(np.abs(up).max())
    peak = 20 * np.log10(np.abs(x).max())
    lvl = np.abs(x).max(axis=1)
    above = lambda thr: int((np.abs(x) >= thr).sum())
    # runs of ≥ 3 consecutive near-full-scale samples = audible clipping candidates
    hot = (np.abs(x) >= 0.999)
    runs = 0
    for c in range(x.shape[1]):
        d = np.diff(np.concatenate([[0], hot[:, c].astype(int), [0]]))
        starts, ends = np.where(d == 1)[0], np.where(d == -1)[0]
        runs += int(((ends - starts) >= 3).sum())
    thr = 10 ** (-60 / 20)
    nz = np.where(lvl > thr)[0]
    l, rr = x[:, 0].astype(np.float64), x[:, 1].astype(np.float64)
    mid, side = (l + rr) / 2, (l - rr) / 2
    ff = ffmpeg_ebur128(path)
    meta = {
        'file': os.path.basename(path), 'bytes': os.path.getsize(path), 'sha256': sha256(path),
        'codec': st.get('codec_name'), 'sampleRate': int(st['sample_rate']), 'channels': st['channels'],
        'bitrateKbps': round(int(probe['format'].get('bit_rate', st.get('bit_rate', 0))) / 1000),
        'durationSec': float(probe['format']['duration']), 'tags': probe['format'].get('tags', {}),
        'headers': mp3_headers(path),
        'provenance': provenance(path),
        'decodedWith': 'ffmpeg ' + subprocess.run(['ffmpeg', '-version'], capture_output=True, text=True).stdout.split()[2],
        'decodedSamples': int(len(x)),
        'loudness': {'integratedLUFS': r(lufs, 2), 'method': 'pyloudnorm (BS.1770-4)', 'ffmpeg': ff},
        'peaks': {'samplePeakDBFS': r(peak, 2), 'truePeakDBTP_4x': r(tp, 2),
                  'samplesAtOrAbove0dBFS': above(1.0), 'samplesAtOrAbove_0_999': above(0.999), 'clipRuns3plus': runs},
        'dcOffset': r(x.mean(axis=0), 6),
        'silence': {'thresholdDBFS': -60, 'firstSoundSec': r(nz[0] / SR, 4), 'lastSoundSec': r(nz[-1] / SR, 4)},
        'stereo': {'lrCorrelation': r(np.corrcoef(l, rr)[0, 1], 3),
                   'sideToMidDB': r(10 * np.log10(np.mean(side ** 2) / np.mean(mid ** 2)), 2)},
        'rmsDBFS': r(10 * np.log10(np.mean(mono.astype(np.float64) ** 2)), 2),
    }
    write(out, 'audio-metadata.json', meta)
    return meta


# ── 2. stems (Demucs) ────────────────────────────────────────────────────────────────────────────
def stage_stems(wav, work):
    dst = os.path.join(work, 'stems')
    if all(os.path.exists(os.path.join(dst, f'{s}.wav')) for s in STEMS):
        print('  stems cached'); return
    sep = os.path.join(work, 'sep')
    subprocess.run([sys.executable, '-m', 'demucs.separate', '-n', 'htdemucs', '-o', sep, wav], check=True)
    name = os.path.splitext(os.path.basename(wav))[0]
    os.makedirs(dst, exist_ok=True)
    for s in STEMS: os.replace(os.path.join(sep, 'htdemucs', name, f'{s}.wav'), os.path.join(dst, f'{s}.wav'))


# ── 3. onsets with precise attack times ──────────────────────────────────────────────────────────
HOP = 128


def band_flux(y, lo, hi, n_fft=2048):
    import librosa
    S = np.abs(librosa.stft(y, n_fft=n_fft, hop_length=HOP, center=True)) ** 2
    f = librosa.fft_frequencies(sr=SR, n_fft=n_fft)
    band = S[(f >= lo) & (f < hi)].sum(axis=0)
    L = db(band + 1e-10)
    flux = np.maximum(0, np.diff(L, prepend=L[0]))
    return flux, L


def pick(env, delta, wait_frames, pre=6, post=6, avg=24):
    import librosa
    e = env / (np.percentile(env, 99) + 1e-9)
    return librosa.util.peak_pick(e, pre_max=pre, post_max=post, pre_avg=avg, post_avg=avg, delta=delta, wait=wait_frames), e


def attack_time(y, t, before=0.025, after=0.030):
    """Refine an onset to the 50 % point of its envelope rise (1 ms RMS envelope)."""
    a, b = max(0, int((t - before) * SR)), min(len(y), int((t + after) * SR))
    seg = y[a:b].astype(np.float64)
    if len(seg) < 200: return t, 0.0
    w = 44
    env = np.sqrt(np.convolve(seg ** 2, np.ones(w) / w, mode='same'))
    k = int(np.argmax(env))
    pre = env[:max(1, k - int(0.004 * SR))]
    floor = float(np.percentile(pre, 20)) if len(pre) else 0.0
    peak = float(env[k])
    if peak <= floor * 1.5: return t, 0.0
    thr = floor + 0.5 * (peak - floor)
    i = k
    while i > 0 and env[i] >= thr: i -= 1
    return (a + i) / SR, float(20 * np.log10(peak / max(floor, 1e-9)))


def detect(y, lo, hi, delta, min_gap, n_fft=2048, refine=True):
    flux, L = band_flux(y, lo, hi, n_fft)
    idx, e = pick(flux, delta, max(1, int(min_gap * SR / HOP)))
    loud = np.percentile(L, 95)
    out = []
    for i in idx:
        # a stem that is (nearly) silent still has separation residue: ignore attacks 30 dB under its loud level
        if L[min(len(L) - 1, i + 3)] < loud - 30: continue
        t = i * HOP / SR
        ta, rise = attack_time(y, t) if refine else (t, 0.0)
        out.append({'t': ta, 'tFlux': t, 'strength': float(e[i]), 'riseDB': rise, 'levelDB': float(L[i])})
    return out


def band_rise(y, t, lo, hi, n_fft=2048):
    """Band energy just after vs just before an onset (dB), and the level after."""
    a, b = int((t - 0.035) * SR), int((t + 0.045) * SR)
    if a < 0 or b > len(y): return 0.0, -120.0
    seg = y[a:b]
    pre, post = seg[: int(0.03 * SR)], seg[int(0.035 * SR):]
    def e(s):
        F = np.abs(np.fft.rfft(s * np.hanning(len(s)), n_fft)) ** 2
        f = np.fft.rfftfreq(n_fft, 1 / SR)
        return F[(f >= lo) & (f < hi)].sum()
    E0, E1 = e(pre), e(post)
    return float(db(E1) - db(E0)), float(db(E1))


DRUM_BANDS = {'kick': (35, 130), 'snare': (150, 350), 'noise': (1500, 5000), 'hat': (7000, 15000)}


def stage_onsets(work):
    y = {s: load_stem(work, s) for s in STEMS}
    res = {}
    # drums: one broadband pick on the drum stem, then label each hit by band rises (multi-label)
    hits = detect(y['drums'], 30, 16000, 0.06, 0.05, n_fft=1024)
    lab = []
    for h in hits:
        rises = {k: band_rise(y['drums'], h['t'], *v) for k, v in DRUM_BANDS.items()}
        h['bands'] = {k: [round(a, 1), round(b, 1)] for k, (a, b) in rises.items()}
        lab.append(rises)
    # Thresholds are relative to each DRUM REGION's own loud hits (a verse kit can sit 15 dB under the
    # drop's): regions are runs of hits with gaps < 3 s; level reference = 90th percentile per band.
    regions, start = [], 0
    for k in range(1, len(hits) + 1):
        if k == len(hits) or hits[k]['t'] - hits[k - 1]['t'] > 3.0:
            regions.append(range(start, k)); start = k
    for reg in regions:
        lv = {k: np.percentile([lab[i][k][1] for i in reg], 90) for k in DRUM_BANDS}
        for i in reg:
            h, x = hits[i], lab[i]
            rise = {k: x[k][0] for k in DRUM_BANDS}; lev = {k: x[k][1] for k in DRUM_BANDS}
            kick = rise['kick'] >= 4 and lev['kick'] >= lv['kick'] - 12
            # snare: its body band rises and is not just the kick's skirt (body level within 6 dB of the kick band)
            snare = rise['snare'] >= 6 and lev['snare'] >= lv['snare'] - 10 and lev['snare'] - lev['kick'] >= -6
            hat = rise['hat'] >= 4 and lev['hat'] >= lv['hat'] - 14 and not snare and not kick
            cls = [c for c, v in (('kick', kick), ('snare', snare), ('hat', hat)) if v]
            h['class'] = cls or ['other']
            margin = []
            if kick: margin.append(min(1, (rise['kick'] - 4) / 10))
            if snare: margin.append(min(1, (rise['snare'] - 6) / 10))
            if hat: margin.append(min(1, (rise['hat'] - 4) / 10))
            h['confidence'] = round(float(np.mean(margin)) if margin else 0.2, 2)
    # Second pass for kicks: broadband peak picking can swallow a kick that follows a fill hit by
    # < 80 ms (the adaptive threshold is still high). A low-band (35–130 Hz) pick finds them; a hit is
    # added when its kick band rises ≥ 6 dB to within 12 dB of its region's loud kicks.
    kicks = [h['t'] for h in hits if 'kick' in h['class']]
    for c in detect(y['drums'], 35, 130, 0.08, 0.08):
        if any(abs(c['t'] - k) < 0.035 for k in kicks): continue
        reg = next((rg for rg in regions if hits[rg.start]['t'] - 0.5 <= c['t'] <= hits[rg.stop - 1]['t'] + 0.5), None)
        if reg is None: continue
        lvk = np.percentile([lab[i]['kick'][1] for i in reg], 90)
        rise, lev = band_rise(y['drums'], c['t'], *DRUM_BANDS['kick'])
        if rise >= 6 and lev >= lvk - 12:
            hits.append({**c, 'class': ['kick'], 'confidence': round(min(1, (rise - 6) / 10), 2), 'addedBy': 'low-band kick pass'})
            kicks.append(c['t'])
    hits.sort(key=lambda h: h['t'])
    res['drums'] = hits
    res['bass'] = detect(y['bass'], 30, 400, 0.10, 0.08)
    res['keys'] = detect(y['other'], 150, 6000, 0.10, 0.07)
    res['vocal'] = detect(y['vocals'], 150, 5000, 0.12, 0.09)
    for k, v in res.items():
        print(f'  onsets {k}: {len(v)}')
    return res


# ── 4. beats: three trackers, refinement, local tempo ───────────────────────────────────────────
def trackers(wav):
    import librosa, essentia.standard as es
    from madmom.features.beats import RNNBeatProcessor, DBNBeatTrackingProcessor
    from madmom.features.downbeats import RNNDownBeatProcessor, DBNDownBeatTrackingProcessor
    y, _ = librosa.load(wav, sr=SR, mono=True)
    tempo, lb = librosa.beat.beat_track(y=y, sr=SR, hop_length=256, units='time', tightness=100)
    ya = es.MonoLoader(filename=wav, sampleRate=SR)()
    bpm, ticks, conf, _, _ = es.RhythmExtractor2013(method='multifeature')(ya)
    act = RNNBeatProcessor()(wav)
    mb = DBNBeatTrackingProcessor(fps=100, min_bpm=60, max_bpm=200)(act)
    dact = RNNDownBeatProcessor()(wav)
    dbt = DBNDownBeatTrackingProcessor(beats_per_bar=[3, 4], fps=100)(dact)
    return {
        'madmom': {'method': 'madmom RNNBeatProcessor + DBNBeatTrackingProcessor (fps 100, 60–200 BPM)', 'beats': [float(b) for b in mb]},
        'essentia': {'method': 'essentia RhythmExtractor2013 multifeature', 'bpm': float(bpm), 'confidence': float(conf), 'beats': [float(b) for b in ticks]},
        'librosa': {'method': 'librosa beat_track (hop 256, tightness 100)', 'bpm': float(np.atleast_1d(tempo)[0]), 'beats': [float(b) for b in lb]},
        'downbeats': {'method': 'madmom RNNDownBeatProcessor + DBNDownBeatTrackingProcessor (3 or 4 beats per bar)',
                      'beats': [[float(t), int(p)] for t, p in dbt]},
        'downbeatActivation': np.asarray(dact, dtype=np.float32),
    }


def agreement(a, b, tol):
    a, b = np.asarray(a), np.asarray(b)
    if not len(a) or not len(b): return {'matched': 0}
    j = np.clip(np.searchsorted(b, a), 1, len(b) - 1)
    near = np.where(np.abs(b[j] - a) < np.abs(b[j - 1] - a), j, j - 1)
    d = b[near] - a
    ok = np.abs(d) <= tol
    p, rc = ok.sum() / len(a), ok.sum() / len(b)
    return {'fMeasure': r(2 * p * rc / max(p + rc, 1e-9), 3), 'matched': int(ok.sum()), 'of': [len(a), len(b)],
            'meanOffsetMs': r(d[ok].mean() * 1000, 1) if ok.any() else None, 'sdMs': r(d[ok].std() * 1000, 1) if ok.any() else None}


def local_fit(t, w, half=6, iters=4, c=0.030):
    """Weighted local-linear regression of beat times on beat index with Tukey reweighting.
    Returns the smoothed time and slope (seconds per beat) at each beat."""
    n = len(t); s = np.array(t, dtype=float); slope = np.zeros(n)
    rw = np.ones(n)
    for _ in range(iters):
        for i in range(n):
            a, b = max(0, i - half), min(n, i + half + 1)
            if b - a < 4: a, b = max(0, b - 4), min(n, a + 4)
            k = np.arange(a, b); ww = w[a:b] * rw[a:b] * (1 - (np.abs(k - i) / (half + 1)) ** 3) ** 3
            if ww.sum() <= 0: ww = np.ones_like(ww)
            A = np.vstack([np.ones_like(k, dtype=float), k - i]).T
            W = np.diag(ww)
            coef = np.linalg.lstsq(A.T @ W @ A, A.T @ W @ t[a:b], rcond=None)[0]
            s[i], slope[i] = coef
        e = t - s
        u = np.abs(e) / c
        rw = np.where(u < 1, (1 - u ** 2) ** 2, 0.0)
    return s, slope, rw


def stage_beats(wav, work, onsets, out, corr, duration):
    T = trackers(wav)
    mm, es_, lb = T['madmom']['beats'], T['essentia']['beats'], T['librosa']['beats']
    agree = {f'{a}~{b}@{tol}ms': agreement(A, B, tol / 1000)
             for (a, A), (b, B) in [(('madmom', mm), ('essentia', es_)), (('madmom', mm), ('librosa', lb)), (('essentia', es_), ('librosa', lb))]
             for tol in (25, 70)}
    base = np.array(mm)
    drum = [o for o in onsets['drums'] if set(o['class']) & {'kick', 'snare'}]
    dt = np.array([o['t'] for o in drum]); ds = np.array([o['strength'] for o in drum])
    beats = []
    for i, t in enumerate(base):
        rec = {'i': i, 'madmom': r(t), 'votes': 1}
        for B in (es_, lb):
            B = np.asarray(B)
            if len(B) and np.min(np.abs(B - t)) <= 0.070: rec['votes'] += 1
        m = np.where(np.abs(dt - t) <= 0.045)[0]
        if len(m):
            j = m[np.argmax(ds[m] - np.abs(dt[m] - t) * 8)]
            rec.update(evidence=r(dt[j]), evidenceBy='kick/snare attack (drum stem)')
        beats.append(rec)

    # ── tempo model chosen by the evidence (not assumed) ──
    ev = np.array([[b['i'], b['evidence']] for b in beats if 'evidence' in b])
    fit = np.polyfit(ev[:, 0], ev[:, 1], 1)
    res = (ev[:, 1] - np.polyval(fit, ev[:, 0])) * 1000
    # contiguous drum regions (gaps ≤ 8 beats)
    regions, cur = [], [0]
    for k in range(1, len(ev)):
        if ev[k, 0] - ev[k - 1, 0] > 8: regions.append(cur); cur = []
        cur.append(k)
    regions.append(cur)
    reg = []
    for idx in regions:
        if len(idx) < 4: continue
        e = ev[idx]
        f = np.polyfit(e[:, 0], e[:, 1], 1)
        reg.append({'fromBeat': int(e[0, 0]), 'toBeat': int(e[-1, 0]), 'n': len(idx), 'bpm': r(60 / f[0], 3),
                    'meanResidualMs': r(res[idx].mean(), 1), 'sdMs': r(res[idx].std(), 1),
                    'bySlotMs': [r(res[idx][(e[:, 0] % 4) == m].mean(), 1) if ((e[:, 0] % 4) == m).any() else None for m in range(4)]})
    gbpm = 60 / fit[0]
    constant = all(abs(x['meanResidualMs']) <= 5 and (x['n'] < 16 or abs(x['bpm'] - gbpm) <= 0.25) for x in reg)
    # where there are no drums, the trackers must agree with the model (madmom's own bias removed)
    bias = float(np.median([(b['madmom'] - b['evidence']) for b in beats if 'evidence' in b])) * 1000
    gaps = []
    for w0 in range(0, len(beats), 16):
        ws = [b for b in beats[w0:w0 + 16] if 'evidence' not in b]
        if len(ws) < 8: continue
        d = np.array([(b['madmom'] - np.polyval(fit, b['i'])) * 1000 - bias for b in ws])
        gaps.append({'fromBeat': w0, 'n': len(ws), 'meanMs': r(d.mean(), 1), 'sdMs': r(d.std(), 1), 'consistent': bool(abs(d.mean()) <= 12)})
    model = corr.get('tempo', {}).get('model') or ('constant' if constant and all(g['consistent'] for g in gaps[:-1]) else 'local')
    if model == 'constant':
        anchor = lambda i: float(np.polyval(fit, i))
        n_total = int(math.ceil((duration - fit[1]) / fit[0])) + 1
        anchors = np.array([anchor(i) for i in range(n_total)])
    else:
        rt = np.array([b.get('evidence', b['madmom'] - bias / 1000) for b in beats])
        w = np.array([1.0 if 'evidence' in b else 0.3 for b in beats])
        s, slope, _ = local_fit(rt, w)
        anchors = s
    for b in beats:
        if b['i'] < len(anchors):
            b['anchor'] = r(anchors[b['i']])
            if 'evidence' in b: b['residualMs'] = r((b['evidence'] - anchors[b['i']]) * 1000, 1)
            b['trackerMinusAnchorMs'] = r((b['madmom'] - anchors[b['i']]) * 1000, 1)
            b['confidence'] = r(0.4 * b['votes'] / 3 + (0.6 if 'evidence' in b and abs(b['residualMs']) <= 20 else
                                                     0.4 if abs(b['trackerMinusAnchorMs'] - bias) <= 20 else 0.1), 2)
    for fix in corr.get('beats', {}).get('anchors', []):
        anchors[fix['i']] = fix['t']

    # ── downbeats: phase evidence per 16-beat window ──
    act = T['downbeatActivation'][:, 1]
    fr = lambda tt: min(len(act) - 1, max(0, int(round(tt * 100))))
    dtimes = np.array([t for t, p in T['downbeats']['beats'] if p == 1])
    di = sorted({int(np.argmin(np.abs(anchors - t))) for t in dtimes if np.min(np.abs(anchors - t)) < 0.07})
    phase = []
    for w0 in range(0, len(anchors), 16):
        idx = [k for k in range(w0, min(len(anchors), w0 + 16)) if anchors[k] < duration - 0.1]
        if len(idx) < 8: continue
        score = [float(sum(act[fr(anchors[k])] for k in idx if (k - di[0]) % 4 == ph)) for ph in range(4)]
        srt = sorted(score)
        phase.append({'fromBeat': w0, 'best': int(np.argmax(score)), 'margin': r(srt[-1] - srt[-2], 3), 'scores': r(score, 3)})
    # drum-groove evidence: kick / snare counts per 16th slot (relative to the tracker's first downbeat) per drum region
    groove = []
    for x in reg:
        K, S = np.zeros(16, int), np.zeros(16, int)
        for o in onsets['drums']:
            bt = (o['t'] - anchors[0]) / fit[0]
            if x['fromBeat'] <= bt < x['toBeat'] + 1:
                q = int(round((bt - di[0]) * 4)) % 16
                if 'kick' in o['class']: K[q] += 1
                if 'snare' in o['class']: S[q] += 1
        groove.append({'fromBeat': x['fromBeat'], 'toBeat': x['toBeat'], 'kickBySlot': K.tolist(), 'snareBySlot': S.tolist()})
    first = corr.get('bars', {}).get('firstDownbeatIndex', di[0])
    bpb = corr.get('bars', {}).get('beatsPerBar', 4)
    meters = corr.get('bars', {}).get('meters', [])
    nbars = corr.get('bars', {}).get('count')
    bars, k, bar = [], first, 1
    meter = {m['bar']: m['beats'] for m in meters}
    cur = bpb
    while k < len(anchors) - 1 and (nbars is None or bar <= nbars):
        cur = meter.get(bar, cur)
        if nbars is None and anchors[min(len(anchors) - 1, k)] > duration: break
        bars.append({'bar': bar, 'beat': k, 'beats': cur, 'sec': r(anchors[k])})
        k += int(cur); bar += 1
    beat_map = {
        'methods': {kk: {k2: (v2 if k2 != 'beats' else len(v2)) for k2, v2 in v.items()} for kk, v in T.items() if kk != 'downbeatActivation'},
        'raw': {kk: r(T[kk]['beats']) for kk in ('madmom', 'essentia', 'librosa')},
        'rawDownbeats': [[r(t), p] for t, p in T['downbeats']['beats']],
        'agreement': agree,
        'evidence': {'what': 'kick / snare attacks on the Demucs drum stem within ±45 ms of a madmom beat (50 % envelope-rise point)',
                     'beats': int(len(ev)), 'regions': reg, 'trackerBiasMs': r(bias, 1), 'drumlessWindows': gaps},
        'model': {'chosen': model, 'source': 'corrected' if corr.get('tempo', {}).get('model') else 'auto',
                  'globalFit': {'bpm': r(gbpm, 4), 'offsetSec': r(fit[1], 4), 'residualSdMs': r(res.std(), 2), 'maxAbsResidualMs': r(np.abs(res).max(), 1)},
                  'rule': 'constant when every drum region sits within ±5 ms of one line (and long regions within ±0.25 BPM of it) '
                          'and drumless windows agree with it within ±12 ms; otherwise local-linear smoothing of the evidence'},
        'beats': beats,
        'downbeats': {'madmomBeatIndices': di, 'phaseByWindow': phase, 'grooveByRegion': groove,
                      'note': 'phase = which beat (mod 4, counted from the tracker\'s first downbeat) carries the downbeat activation'},
        'meter': {'beatsPerBar': bpb, 'irregular': meters, 'source': 'corrected' if meters else 'auto'},
        'bars': bars,
        'anchorsFileSec': r(anchors, 5),
    }
    write(out, 'beat-map.json', beat_map)
    return beat_map


def stage_tempo(beat_map, out, corr):
    bars = beat_map['bars']
    first = bars[0]['beat']; last = bars[-1]['beat'] + bars[-1]['beats']
    a = np.array(beat_map['anchorsFileSec'])
    t0 = a[first]
    song = a[first:last + 1] - t0
    ibi = np.diff(song)
    win = []
    for i in range(0, len(song) - 8, 4):
        sl = np.polyfit(np.arange(8), song[i:i + 8], 1)[0]
        win.append({'fromBeat': i, 'bpm': r(60 / sl, 3)})
    tempo = {
        'songZero': {'fileSec': r(t0, 5), 'beatIndex': first, 'meaning': 'bar 1 beat 1 = song second 0'},
        'model': beat_map['model'],
        'anchors': r(song, 5),
        'beats': int(last - first),
        'songSec': r(song[-1], 5),
        'meters': [{'bar': m['bar'], 'beats': m['beats']} for m in beat_map['meter']['irregular']],
        'bars': len(bars),
        'windowBpm8': win,
        'ibiMs': {'mean': r(ibi.mean() * 1000, 3), 'sd': r(ibi.std() * 1000, 3)},
        'nominalBpm': r(60 / ibi.mean(), 4),
    }
    write(out, 'tempo-map.json', tempo)
    return tempo


# ── 5. grid annotation (onset ↔ beat anchors) ────────────────────────────────────────────────────
def to_beat(anchors, t):
    a = np.asarray(anchors)
    if t <= a[0]: return (t - a[0]) / (a[1] - a[0])
    if t >= a[-1]: return len(a) - 1 + (t - a[-1]) / (a[-1] - a[-2])
    k = int(np.searchsorted(a, t)) - 1
    return k + (t - a[k]) / (a[k + 1] - a[k])


def to_sec(anchors, b):
    a = np.asarray(anchors)
    if b <= 0: return a[0] + b * (a[1] - a[0])
    if b >= len(a) - 1: return a[-1] + (b - len(a) + 1) * (a[-1] - a[-2])
    k = int(math.floor(b))
    return a[k] + (b - k) * (a[k + 1] - a[k])


class Bars:
    """Beat ↔ (bar, step) with irregular bars (E1 meters): beat 0 = bar 1 beat 1."""
    def __init__(self, tempo):
        meters = {m['bar']: m['beats'] for m in tempo['meters']}
        self.starts, cur, b = [], 4, 0.0
        for bar in range(1, tempo['bars'] + 2):
            cur = meters.get(bar, cur)
            self.starts.append((bar, b, cur)); b += cur

    def pos(self, beat):
        bar, s, n = self.starts[0]
        for x in self.starts:
            if x[1] <= beat + 1e-9: bar, s, n = x
            else: break
        return bar, (beat - s) * 4


def grid(anchors, t, bars=None):
    """Beat position of a song-time onset, its nearest 16th and 8th-triplet, and the error of each."""
    b = to_beat(anchors, t)
    q16 = round(b * 4) / 4; q12 = round(b * 3) / 3
    e16 = (t - to_sec(anchors, q16)) * 1000; e12 = (t - to_sec(anchors, q12)) * 1000
    use = '16th' if abs(e16) <= abs(e12) + 4 else 'triplet'
    q = q16 if use == '16th' else q12
    bar, step = bars.pos(q) if bars else (int(q // 4) + 1, (q % 4) * 4)
    return {'beat': r(b, 4), 'grid': use, 'gridBeat': r(q, 4), 'bar': bar, 'step': r(step, 3),
            'errMs': r(e16 if use == '16th' else e12, 1)}


def stage_onset_map(onsets, tempo, out):
    t0 = tempo['songZero']['fileSec']
    anchors = np.array(tempo['anchors'])
    bars = Bars(tempo)
    res = {'timeBase': 'song seconds (file seconds − songZero.fileSec)', 'gridTolerance': 'onGrid = |errMs| ≤ 30', 'streams': {}}
    for k, lst in onsets.items():
        rows = []
        for o in lst:
            s = o['t'] - t0
            g = grid(anchors, s, bars)
            row = {'t': r(s), **g, 'onGrid': abs(g['errMs']) <= 30, 'strength': r(o['strength'], 3)}
            if 'class' in o: row['class'] = o['class']; row['confidence'] = o['confidence']
            rows.append(row)
        res['streams'][k] = rows
    prof = {}
    for k in ('drums', 'keys', 'bass', 'vocal'):
        rows = [x for x in res['streams'][k] if x['grid'] == '16th' and x['onGrid']]
        prof[k] = {str(slot): {'n': len(v), 'medianErrMs': r(np.median(v), 1) if v else None}
                   for slot in range(4) for v in [[x['errMs'] for x in rows if round(x['step']) % 4 == slot]]}
    res['timingProfileBySixteenth'] = prof
    write(out, 'onset-map.json', res)
    return res


# ── 6. vocals: activity, phrases, notes ──────────────────────────────────────────────────────────
def stage_vocals(work, tempo, beat_map, out, corr):
    import librosa
    from basic_pitch.inference import predict
    y = load_stem(work, 'vocals')
    t0 = tempo['songZero']['fileSec']; anchors = np.array(tempo['anchors']); bars_ = Bars(tempo)
    hop = 441  # 10 ms
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]
    L = db(rms ** 2)
    ref = np.percentile(L[L > -100], 95)
    # hysteresis: on above ref−22 dB, off below ref−30 dB; gaps < 200 ms are breaths inside a phrase
    on_thr, off_thr = ref - 22, ref - 30
    act = np.zeros(len(L), bool); st = False
    for i, v in enumerate(L):
        st = v > on_thr if not st else v > off_thr
        act[i] = st
    seg = []
    d = np.diff(np.concatenate([[0], act.astype(int), [0]]))
    for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0]): seg.append([a * hop / SR, b * hop / SR])
    merged = []
    for a, b in seg:
        if merged and a - merged[-1][1] < 0.20: merged[-1][1] = b
        else: merged.append([a, b])
    # phrases: split active spans at breaths — dips ≥ 120 ms more than 18 dB under the 3 s running max
    from scipy.ndimage import maximum_filter1d
    runmax = maximum_filter1d(L, 300)
    dip = L < runmax - 18
    dd = np.diff(np.concatenate([[0], dip.astype(int), [0]]))
    cuts = [(a2 * hop / SR, b2 * hop / SR) for a2, b2 in zip(np.where(dd == 1)[0], np.where(dd == -1)[0]) if (b2 - a2) * hop / SR >= 0.12]
    split = []
    for a, b in merged:
        cur = a
        for c0, c1 in cuts:
            if c0 > cur + 0.3 and c1 < b - 0.3:
                split.append([cur, c0]); cur = c1
        split.append([cur, b])
    merged = [m for m in split if m[1] - m[0] >= 0.4]
    # pYIN f0 (vocal stem, 22.05 kHz)
    y22 = librosa.resample(y, orig_sr=SR, target_sr=22050)
    f0, vflag, vprob = librosa.pyin(y22, fmin=75, fmax=1100, sr=22050, frame_length=2048, hop_length=220)
    ft = np.arange(len(f0)) * 220 / 22050
    midi = librosa.hz_to_midi(f0)
    # Basic Pitch notes on the vocal stem (polyphonic model; vocal range limits)
    _, _, notes = predict(os.path.join(work, 'stems', 'vocals.wav'), onset_threshold=0.5, frame_threshold=0.3,
                          minimum_note_length=80, minimum_frequency=80, maximum_frequency=1100, melodia_trick=True)
    notes = sorted(notes, key=lambda n: n[0])
    # Melodia on the full mix as the third pitch opinion
    import essentia.standard as es
    full = es.MonoLoader(filename=os.path.join(work, 'source.wav'), sampleRate=SR)()
    mel, mconf = es.PredominantPitchMelodia(frameSize=2048, hopSize=128)(es.EqualLoudness()(full))
    mt = np.arange(len(mel)) * 128 / SR
    mmidi = np.where(mel > 0, 69 + 12 * np.log2(np.maximum(mel, 1e-9) / 440), np.nan)
    rows, bleed = [], 0
    for s, e, p, amp, _ in notes:
        # the vocal stem carries a little of the lead synth where nobody sings: keep notes inside vocal activity only
        a0, a1 = int(s * SR / hop), max(int(s * SR / hop) + 1, int(e * SR / hop))
        if act[a0:a1].mean() < 0.5: bleed += 1; continue
        k = (ft >= s) & (ft < e) & vflag
        py = float(np.nanmedian(midi[k])) if k.sum() >= 3 else None
        km = (mt >= s) & (mt < e) & ~np.isnan(mmidi)
        me = float(np.nanmedian(mmidi[km])) if km.sum() >= 3 else None
        agree = []
        if py is not None: agree.append(('pyin', py - p))
        if me is not None: agree.append(('melodia', me - p))
        ok = [nm for nm, dd in agree if abs(dd) <= 0.6]
        octv = [nm for nm, dd in agree if abs(abs(dd) - 12) <= 0.6]
        ss = s - t0
        g = grid(anchors, ss, bars_)
        ge = grid(anchors, e - t0, bars_)
        rows.append({'t': r(ss), 'end': r(e - t0), 'midi': int(p), 'amp': r(amp, 3), 'pyinMidi': r(py, 2), 'melodiaMidi': r(me, 2),
                     'confirmedBy': ok, 'octaveOff': octv, 'confidence': r(min(1, 0.4 + 0.3 * len(ok) + 0.3 * min(1, amp * 2)), 2),
                     'beat': g['beat'], 'gridBeat': g['gridBeat'], 'bar': g['bar'], 'step': g['step'], 'errMs': g['errMs'],
                     'endBeat': ge['beat']})
    phrases = []
    for a, b in merged:
        ns = [n for n in rows if n['t'] >= a - t0 - 0.05 and n['t'] < b - t0]
        k = (ft >= a) & (ft < b) & vflag
        pm = midi[k]
        ga, gb = grid(anchors, a - t0, bars_), grid(anchors, b - t0, bars_)
        phrases.append({'start': r(a - t0), 'end': r(b - t0), 'startBeat': ga['beat'], 'endBeat': gb['beat'],
                        'startBar': ga['bar'], 'endBar': gb['bar'], 'notes': len(ns),
                        'pitch': {'low': r(np.nanpercentile(pm, 5), 1), 'median': r(np.nanmedian(pm), 1), 'high': r(np.nanpercentile(pm, 95), 1)} if len(pm) > 5 else None,
                        'voicedRatio': r(float(k.sum()) / max(1, ((ft >= a) & (ft < b)).sum()), 2)})
    # per bar: fraction of the bar with vocal activity
    per_bar = []
    for bar, s0, s1 in bar_edges(beat_map):
        k0, k1 = int(s0 * SR / hop), int(s1 * SR / hop)
        per_bar.append({'bar': bar, 'activity': r(act[k0:k1].mean() if k1 > k0 else 0, 2),
                        'levelDB': r(np.percentile(L[k0:k1], 90) - ref if k1 > k0 else -120, 1)})
    vm = {
        'method': {'stem': 'Demucs htdemucs vocals', 'activity': 'RMS 10 ms, hysteresis ref−22/−30 dB (ref = 95th pct), breath gaps < 200 ms merged',
                   'pitch': 'pYIN 75–1100 Hz (stem)'},
        'phraseRule': 'active spans split at breaths: dips ≥ 120 ms more than 18 dB under the 3 s running maximum; phrases < 0.4 s dropped',
        'refLevelDB': r(ref, 1), 'phrases': phrases, 'perBar': per_bar,
    }
    mm = {
        'method': {'notes': 'Basic Pitch ICASSP-2022 (ONNX) on the vocal stem, onset 0.5 / frame 0.3, ≥ 80 ms, 80–1100 Hz',
                   'crossCheck': 'median pYIN (stem) and Melodia (full mix) pitch inside each note; ±0.6 semitone = confirmed'},
        'vocalNotes': rows,
        'summary': {'notes': len(rows), 'droppedOutsideVocalActivity': bleed, 'confirmed2': sum(1 for n in rows if len(n['confirmedBy']) == 2),
                    'confirmed1': sum(1 for n in rows if len(n['confirmedBy']) == 1), 'unconfirmed': sum(1 for n in rows if not n['confirmedBy']),
                    'octaveDisagreement': sum(1 for n in rows if n['octaveOff'])},
    }
    write(out, 'vocal-map.json', vm)
    return vm, mm


def stage_lead(work, tempo, mm, out):
    """Instrumental melody: Basic Pitch on the 'other' stem, highest voice per onset, checked by Melodia (mix)."""
    from basic_pitch.inference import predict
    import essentia.standard as es
    t0 = tempo['songZero']['fileSec']; anchors = np.array(tempo['anchors']); bars_ = Bars(tempo)
    _, _, notes = predict(os.path.join(work, 'stems', 'other.wav'), onset_threshold=0.55, frame_threshold=0.3,
                          minimum_note_length=80, minimum_frequency=100, maximum_frequency=2000, melodia_trick=True)
    notes = sorted(notes, key=lambda n: (n[0], -n[2]))
    top = []
    for n in notes:
        if top and abs(n[0] - top[-1][0]) < 0.03:
            if n[2] > top[-1][2]: top[-1] = n
            continue
        top.append(n)
    rows = []
    for s, e, p, amp, _ in top:
        g = grid(anchors, s - t0, bars_)
        rows.append({'t': r(s - t0), 'end': r(e - t0), 'midi': int(p), 'amp': r(amp, 3), 'beat': g['beat'], 'gridBeat': g['gridBeat'],
                     'bar': g['bar'], 'step': g['step'], 'errMs': g['errMs']})
    mm['instrumentTopVoice'] = rows
    mm['method']['instrument'] = 'Basic Pitch on the Demucs "other" stem (keys / pads / leads), highest note per 30 ms onset cluster'
    write(out, 'melody-map.json', mm)
    return mm


# ── 7. harmony ───────────────────────────────────────────────────────────────────────────────────
def stage_harmony(work, tempo, beat_map, out):
    import essentia.standard as es
    t0 = tempo['songZero']['fileSec']
    y = (load_stem(work, 'other') + load_stem(work, 'bass')).astype(np.float32)
    keys = {}
    for prof in ('edma', 'krumhansl', 'temperley', 'bgate'):
        k, s, st = es.KeyExtractor(profileType=prof, sampleRate=SR)(y)
        keys[prof] = {'key': k, 'scale': s, 'strength': r(st, 3)}
    # HPCP frames → chords per beat
    w = es.Windowing(type='blackmanharris62'); sp = es.Spectrum(); pk = es.SpectralPeaks(orderBy='magnitude', magnitudeThreshold=1e-5, minFrequency=40, maxFrequency=5000, maxPeaks=60)
    hp = es.HPCP(size=36, referenceFrequency=440, harmonics=8, bandPreset=True, minFrequency=40, maxFrequency=5000, weightType='cosine', nonLinear=False, windowSize=1.0)
    frames = []
    for fr in es.FrameGenerator(y, frameSize=4096, hopSize=2048, startFromZero=True):
        f, m = pk(sp(w(fr))); frames.append(hp(f, m))
    frames = np.array(frames)
    anchors_file = np.array(beat_map['anchorsFileSec'])
    chords, strength = es.ChordsDetectionBeats(hopSize=2048, sampleRate=SR, chromaPick='interbeat_median')(frames, anchors_file.astype(np.float32))
    first = beat_map['bars'][0]['beat']
    per_beat = [{'beat': i - first, 't': r(anchors_file[i] - t0), 'chord': c, 'strength': r(s, 3)} for i, (c, s) in enumerate(zip(chords, strength)) if i >= first]
    bars = []
    for b in beat_map['bars']:
        cs = [per_beat[k] for k in range(b['beat'] - first, min(len(per_beat), b['beat'] - first + b['beats']))]
        if not cs: continue
        names = [c['chord'] for c in cs]
        top = max(set(names), key=names.count)
        bars.append({'bar': b['bar'], 'chord': top, 'agreement': r(names.count(top) / len(names), 2), 'beats': names,
                     'strength': r(np.mean([c['strength'] for c in cs]), 3)})
    # windowed key (8 bars) on the same signal
    win = []
    edges = bar_edges(beat_map)
    for i in range(0, len(edges), 8):
        b0, b1 = beat_map['bars'][i], beat_map['bars'][min(len(edges) - 1, i + 7)]
        s0 = int(edges[i][1] * SR); s1 = int(edges[min(len(edges) - 1, i + 7)][2] * SR)
        if s1 - s0 < SR * 4: continue
        k, s, st = es.KeyExtractor(profileType='edma', sampleRate=SR)(y[s0:s1])
        win.append({'fromBar': b0['bar'], 'toBar': b1['bar'], 'key': k, 'scale': s, 'strength': r(st, 3)})
    hm = {'method': {'signal': 'Demucs other + bass (vocals and drums removed)',
                     'key': 'essentia KeyExtractor, four profiles', 'chords': 'essentia HPCP (36 bins) + ChordsDetectionBeats on the beat anchors'},
          'key': keys, 'keyByWindow': win, 'chordsByBar': bars, 'chordsByBeat': per_beat}
    write(out, 'harmony-map.json', hm)
    return hm


# ── 8. energy and stems per bar ──────────────────────────────────────────────────────────────────
def bar_edges(beat_map):
    a = np.array(beat_map['anchorsFileSec'])
    out = []
    for b in beat_map['bars']:
        s1 = to_sec(a, b['beat'] + b['beats'])
        out.append((b['bar'], b['sec'], s1))
    return out


def stage_energy(x, work, beat_map, onset_map, tempo, out):
    import librosa
    t0 = tempo['songZero']['fileSec']
    mono = x.mean(axis=1).astype(np.float64)
    kw = kweight(x.astype(np.float64))
    stems = {s: load_stem(work, s).astype(np.float64) for s in STEMS}
    S = np.abs(librosa.stft(mono.astype(np.float32), n_fft=4096, hop_length=1024)) ** 2
    f = librosa.fft_frequencies(sr=SR, n_fft=4096)
    bands = {'sub': (20, 60), 'low': (60, 250), 'lowMid': (250, 2000), 'high': (2000, 8000), 'air': (8000, 20000)}
    cent = librosa.feature.spectral_centroid(S=np.sqrt(S), sr=SR)[0]
    rows = []
    stem_ref = {s: np.percentile(db(librosa.feature.rms(y=v.astype(np.float32), hop_length=4410)[0] ** 2), 95) for s, v in stems.items()}
    for bar, s0, s1 in bar_edges(beat_map):
        a, b = int(s0 * SR), int(s1 * SR)
        if b <= a: continue
        ms = np.mean(np.sum(kw[a:b] ** 2, axis=1))
        fa, fb = a // 1024, max(a // 1024 + 1, b // 1024)
        be = {k: r(db(S[(f >= lo) & (f < hi), fa:fb].sum(axis=0).mean()), 1) for k, (lo, hi) in bands.items()}
        st = {s: r(db(np.mean(v[a:b] ** 2)) - stem_ref[s], 1) for s, v in stems.items()}
        cnt = {}
        for k, rws in onset_map['streams'].items():
            cnt[k] = sum(1 for o in rws if s0 - t0 <= o['t'] < s1 - t0)
        rows.append({'bar': bar, 'start': r(s0 - t0), 'end': r(s1 - t0), 'loudnessLUFS': r(-0.691 + 10 * np.log10(ms + 1e-12), 1),
                     'rmsDBFS': r(db(np.mean(mono[a:b] ** 2)), 1), 'bandsDB': be, 'centroidHz': r(np.mean(cent[fa:fb]), 0),
                     'stemsRelDB': st, 'onsets': cnt})
    # short-term loudness (3 s window, 0.5 s hop) for presentation curves
    win, hop = int(3 * SR), int(0.5 * SR)
    st_curve = [[r(i / SR - t0, 2), r(-0.691 + 10 * np.log10(np.mean(np.sum(kw[i:i + win] ** 2, axis=1)) + 1e-12), 1)]
                for i in range(0, len(kw) - win, hop)]
    em = {'method': {'loudness': 'K-weighted mean square per bar (BS.1770 momentary formula over the bar)',
                     'stems': 'stem RMS per bar relative to that stem’s 95th-percentile 100 ms level (dB)',
                     'bands': 'STFT 4096 power per band (dB)'},
          'bars': rows, 'shortTermLUFS': st_curve}
    write(out, 'energy-map.json', em)
    return em


# ── 9. sections ──────────────────────────────────────────────────────────────────────────────────
def stage_sections(work, beat_map, energy, vocal, tempo, out, corr):
    import librosa
    y = load_stem(work, 'other') + load_stem(work, 'bass')
    full = (load_stem(work, 'drums') + y + load_stem(work, 'vocals')).astype(np.float32)
    edges = bar_edges(beat_map)
    t0 = tempo['songZero']['fileSec']
    C = librosa.feature.chroma_cqt(y=y.astype(np.float32), sr=SR, hop_length=1024)
    M = librosa.feature.mfcc(y=full, sr=SR, hop_length=1024, n_mfcc=13)
    feats = []
    for bar, s0, s1 in edges:
        a, b = int(s0 * SR / 1024), max(int(s0 * SR / 1024) + 1, int(s1 * SR / 1024))
        st = energy['bars'][bar - 1]['stemsRelDB']
        feats.append(np.concatenate([C[:, a:b].mean(axis=1), M[1:, a:b].mean(axis=1) / 50,
                                     [max(-40, st[s]) / 20 for s in STEMS]]))
    F = np.array(feats)
    F = (F - F.mean(axis=0)) / (F.std(axis=0) + 1e-9)
    Fn = F / np.linalg.norm(F, axis=1, keepdims=True)
    SSM = Fn @ Fn.T
    L = 4
    ker = np.kron(np.array([[1, -1], [-1, 1]]), np.ones((L, L)))
    nov = np.zeros(len(F))
    for i in range(L, len(F) - L): nov[i] = (SSM[i - L:i + L, i - L:i + L] * ker).sum()
    nov = np.maximum(0, nov) / (nov.max() + 1e-9)
    peaks = [i for i in range(1, len(nov) - 1) if nov[i] >= nov[i - 1] and nov[i] >= nov[i + 1] and nov[i] > 0.25]
    # stem on/off per bar (−20 dB below the stem's loud level = off)
    act = {s: [energy['bars'][k]['stemsRelDB'][s] > -20 for k in range(len(F))] for s in STEMS}
    changes = []
    for k in range(1, len(F)):
        ch = [f'{s} {"in" if act[s][k] else "out"}' for s in STEMS if act[s][k] != act[s][k - 1]]
        if ch: changes.append({'bar': k + 1, 'changes': ch})
    candidates = sorted({p + 1 for p in peaks} | {c['bar'] for c in changes})
    cand = [{'bar': b, 'novelty': r(nov[b - 1], 3), 'stemChanges': next((c['changes'] for c in changes if c['bar'] == b), [])} for b in candidates]
    auto = []
    bounds = [1] + [c['bar'] for c in cand if c['novelty'] >= 0.35 or c['stemChanges']] + [len(F) + 1]
    bounds = sorted(set(bounds))
    for a, b in zip(bounds, bounds[1:]):
        k = range(a - 1, b - 1)
        auto.append({'fromBar': a, 'toBar': b - 1, 'stems': {s: r(np.mean([act[s][i] for i in k]), 2) for s in STEMS},
                     'loudnessLUFS': r(np.mean([energy['bars'][i]['loudnessLUFS'] for i in k]), 1),
                     'vocalActivity': r(np.mean([vocal['perBar'][i]['activity'] for i in k]), 2)})
    final = []
    for s in corr.get('sections', []):
        rows = [energy['bars'][i] for i in range(s['fromBar'] - 1, s['toBar'])]
        final.append({**s, 'start': rows[0]['start'], 'end': rows[-1]['end'],
                      'loudnessLUFS': r(np.mean([x['loudnessLUFS'] for x in rows]), 1),
                      'stems': {st: r(np.mean([act[st][i] for i in range(s['fromBar'] - 1, s['toBar'])]), 2) for st in STEMS},
                      'vocalActivity': r(np.mean([vocal['perBar'][i]['activity'] for i in range(s['fromBar'] - 1, s['toBar'])]), 2)})
    sm = {'method': {'features': 'per bar: chroma (CQT, other+bass), MFCC 2–13 (mix), stem levels', 'novelty': 'Foote checkerboard kernel, 4 + 4 bars, cosine SSM',
                     'stemActivity': 'stem RMS ≥ −20 dB re its loud level'},
          'novelty': r(nov, 3), 'stemActivity': {s: [int(v) for v in act[s]] for s in STEMS},
          'candidates': cand, 'auto': auto, 'sections': final,
          'sectionsSource': 'corrected (labels and bar ranges chosen by listening against the candidates above)' if final else 'none'}
    write(out, 'section-map.json', sm)
    return sm


# ── 10. confidence summary ───────────────────────────────────────────────────────────────────────
def stage_confidence(meta, beat_map, tempo, onset_map, vocal, mm, hm, sm, out):
    beats = [b for b in beat_map['beats'] if 'confidence' in b]
    low = [b['i'] for b in beats if b['confidence'] < 0.5]
    big = [b['i'] for b in beats if abs(b.get('residualMs', 0)) > 20]
    keys = {v['key'] + ' ' + v['scale'] for v in hm['key'].values()}
    off = [o for o in onset_map['streams']['drums'] if not o['onGrid']]
    conf = {
        'beats': {'trackers': beat_map['agreement'], 'lowConfidenceBeats': low, 'evidenceResidualOver20ms': big,
                  'evidenceBeats': beat_map['evidence']['beats'], 'trackerBiasMs': beat_map['evidence']['trackerBiasMs']},
        'downbeats': {'windowsWithPhaseOtherThan0': [w for w in beat_map['downbeats']['phaseByWindow'] if w['best'] != 0],
                      'lowMarginWindows': [w['fromBeat'] for w in beat_map['downbeats']['phaseByWindow'] if w['margin'] < 0.3],
                      'irregularBars': beat_map['meter']},
        'tempo': {'model': beat_map['model'], 'regions': beat_map['evidence']['regions'], 'drumlessWindows': beat_map['evidence']['drumlessWindows']},
        'drums': {'hits': len(onset_map['streams']['drums']), 'offGrid': len(off), 'offGridShare': r(len(off) / max(1, len(onset_map['streams']['drums'])), 3)},
        'melody': mm['summary'],
        'key': {'profilesAgree': len(keys) == 1, 'estimates': sorted(keys)},
        'loudness': {'pyloudnorm': meta['loudness']['integratedLUFS'], 'ffmpeg': meta['loudness']['ffmpeg']['integratedLUFS'],
                     'truePeak4x': meta['peaks']['truePeakDBTP_4x'], 'ffmpegTruePeak': meta['loudness']['ffmpeg']['truePeakDBTP']},
        'sections': {'autoBoundaries': [s['fromBar'] for s in sm['auto']], 'final': [[s['id'], s['fromBar'], s['toBar']] for s in sm['sections']]},
        'notDetectable': ['lyrics / words (no transcription is attempted)', 'instrument identity beyond stem class',
                          'drum class is an estimate from band energy rises on the separated drum stem'],
    }
    write(out, 'analysis-confidence.json', conf)
    return conf


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('audio'); ap.add_argument('--out', required=True); ap.add_argument('--work', required=True)
    ap.add_argument('--corrections')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True); os.makedirs(a.work, exist_ok=True)
    corr = json.load(open(a.corrections)) if a.corrections else {}
    print('decode'); x = decode(a.audio)
    wav = os.path.join(a.work, 'source.wav')
    if not os.path.exists(wav):
        import soundfile as sf; sf.write(wav, x, SR, subtype='FLOAT')
    print('metadata'); meta = stage_meta(a.audio, x, a.out)
    print('stems'); stage_stems(wav, a.work)
    print('onsets'); onsets = stage_onsets(a.work)
    print('beats'); bm = stage_beats(wav, a.work, onsets, a.out, corr, len(x) / SR)
    tm = stage_tempo(bm, a.out, corr)
    om = stage_onset_map(onsets, tm, a.out)
    print('vocals'); vm, mm = stage_vocals(a.work, tm, bm, a.out, corr)
    print('melody'); mm = stage_lead(a.work, tm, mm, a.out)
    print('harmony'); hm = stage_harmony(a.work, tm, bm, a.out)
    print('energy'); em = stage_energy(x, a.work, bm, om, tm, a.out)
    print('sections'); sm = stage_sections(a.work, bm, em, vm, tm, a.out, corr)
    stage_confidence(meta, bm, tm, om, vm, mm, hm, sm, a.out)


if __name__ == '__main__':
    main()
