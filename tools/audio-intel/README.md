# tools/audio-intel — external audio intelligence

Reusable pipeline for a track whose audio was **not composed in this repository** (first used by
TRACK 05 FALSE MEMORY). The DSP tracks (01–04) know every note because they rendered them; here
every note, beat and section has to be *detected*, cross-checked and — where the methods disagree —
decided by a person with the evidence written down. Nothing in these outputs is composed.

| File | Role |
|---|---|
| `analyze.py` | audio → ten JSON maps (metadata, beats, tempo, onsets, vocals, melody, harmony, sections, energy, confidence) |
| `mp3-gain.mjs` | lossless MP3 gain (global_gain ± n × 1.5 dB, no re-encode). **Not** used when the file carries Content Credentials (see below) |
| `build-track-data.mjs` | analysis JSON + game MP3 → `src/tracks/<id>/audio-meta.js` and `analysis-data.js` (runtime adapter data) |

## Environment (reproducible)

Python 3.13 venv, ffmpeg/ffprobe on PATH. Versions used for TRACK 05:

```
librosa==1.0.1  essentia==2.1b6.dev1389  madmom==0.17.dev0 (git, --no-build-isolation)
demucs==4.1.0 (htdemucs weights from dl.fbaipublicfiles.com)  torch==2.15.0
basic-pitch==0.4.0 (--no-deps) + onnxruntime==1.32.0 + pretty_midi + mir_eval + resampy
pyloudnorm==0.2.0  soundfile==0.14.0  numpy==2.5.5  scipy==1.18.1  c2pa-python==0.39.1
```

```
python -m venv aenv && . aenv/bin/activate
pip install numpy scipy cython librosa essentia pyloudnorm soundfile demucs onnxruntime pretty_midi mir_eval resampy c2pa-python
pip install --no-build-isolation git+https://github.com/CPJKU/madmom.git
pip install --no-deps basic-pitch
```

## Commands (TRACK 05)

```
# 1. analysis (≈ 1 min with cached stems; Demucs adds ≈ 45 s on CPU the first time)
python tools/audio-intel/analyze.py <original.mp3> \
  --out src/tracks/false-memory/analysis --work <scratch>/fm-work \
  --corrections src/tracks/false-memory/analysis/corrections.json
# 2. runtime data (audio-meta.js, analysis-data.js) from the analysis + the committed MP3
node tools/audio-intel/build-track-data.mjs false-memory
# 3. notes and rests (same as every track)
node tools/build-rhythm.mjs false-memory
```

## Method (what each map trusts, and why)

* **Stems first.** Demucs htdemucs separates drums / bass / other / vocals. Drum timing comes from the
  drum stem, vocal activity and pitch from the vocal stem, harmony from other + bass. Stems are cached
  in `--work` and never committed.
* **Beats: three trackers + physical evidence.** madmom (RNN + DBN), essentia multifeature and librosa
  are compared (F-measure at ±25 / ±70 ms). The trackers are not the ground truth: kick and snare
  attacks on the drum stem (50 % point of a 1 ms RMS envelope rise, within ±45 ms of a tracker beat)
  are. The **tempo model is chosen by the evidence**: one line when every drum region sits within
  ±5 ms of it and the drumless windows agree within ±12 ms; otherwise a local-linear (±6 beat,
  Tukey-reweighted) beat-by-beat map. The runtime always receives explicit beat anchors, so a
  variable-tempo song needs no code change.
* **Downbeats and meter.** madmom's DBN keeps one meter for a whole song, so it cannot report an
  irregular bar. The tool therefore also reports, per 16-beat window, which beat phase carries the
  downbeat activation, and the kick/snare pattern per 16th slot for each drum region. A phase jump
  between windows means an irregular bar; its exact place is decided from stem entries and written
  to `corrections.json` (`bars.meters`, E1 METER MAP format).
* **Onsets** are picked per stem (band flux, hop 128 = 2.9 ms), refined to attack times and gated
  30 dB under the stem's loud level (separation residue). Drum hits are labelled kick / snare / hat by
  band-energy rises — an estimate, with a confidence per hit. Every onset carries its beat position,
  its nearest 16th / triplet slot and the error in ms.
* **Vocal notes**: Basic Pitch on the vocal stem, confirmed by pYIN (stem) and Melodia (mix) within
  ±0.6 semitone. Notes outside vocal activity are dropped (stem bleed). Phrase boundaries are breath
  dips; a long phrase may still hide breaths that reverb bridges — use note gaps when charting.
* **Sections**: Foote novelty on a bar-level SSM plus stem on/off changes give candidates; the final
  sections are chosen by a person in `corrections.json`, each with its evidence.

## Corrections

`src/tracks/<id>/analysis/corrections.json` is the only hand-edited input. Each entry carries a
`reason`. Supported: `bars.firstDownbeatIndex`, `bars.beatsPerBar`, `bars.count`, `bars.meters`,
`tempo.model` ('constant' | 'local'), `beats.anchors` ([{i, t, reason}]), `sections`.

## Content Credentials (C2PA) and gain

`audio-metadata.json → provenance` lists the file's C2PA manifest (who generated and signed it).
That is provenance, **not a licence**. Editing the MP3 frames — even `mp3-gain.mjs`'s lossless gain —
breaks the manifest's hash binding, so a credentialed file is shipped **byte-identical** and the
loudness correction is applied after decoding (`audio-meta.playbackGainDb`, see
`src/engine/audio-loader.js`). Use `mp3-gain.mjs` only for files without credentials.

## Known failure cases (and the fix used)

| Symptom | Cause | Fix |
|---|---|---|
| tracker beats 10 ms early everywhere | madmom 10 ms frames, network latency | evidence = drum-stem attacks; tracker bias measured and reported |
| tempo "drifts" 0.5–1 BPM between windows | keys/pad onsets used as beat evidence | evidence restricted to kick/snare attacks |
| drop's groove looks like "snare on 1" | an irregular (2/4) bar before the drop, invisible to madmom's DBN | phase-by-window + groove table → `bars.meters` correction |
| 1000+ bass onsets in a song with 30 bars of bass | separation residue in a silent stem | gate attacks 30 dB under the stem's loud level |
| vocal notes in an instrumental drop | lead synth leaking into the vocal stem | keep notes inside vocal activity only |
| outro beats scattered (±40 ms) | trackers lose the pulse in a fade | constant model extrapolates; window flagged inconsistent |
