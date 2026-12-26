# Sound Effects Brief: Coagulation Lab

Every sound effect planned for the first FlowLab v2 lab, written so it can be handed
to Codex CLI as is. Narration is separate: `docs/narration/coagulation-lab-script.md`.

## What it should sound like

A clean, quiet, modern water lab. Real objects: glass, water, switches, a small motor.
Soft and close, never cartoonish. No music, voices, alarms or game-style jingles.
Sounds sit under the narration.

## Rules for every file

- Original sound, synthesized in code. No samples or downloaded recordings.
- WAV, mono, 48 kHz, 16-bit, in `sfx/`, named with the ID below, such as `jar-set.wav`.
- Mono matters: the app places each sound at its object in 3D.
- Dry, with no room echo. The app adds the room.
- Peak no higher than -3 dBFS. No clipping or clicks at the edges.
- One-shots start within 10 ms and fade fully to silence.
- Loops are 8 to 12 seconds with no audible seam, and steady with no standout moment
  that gives away the repeat.
- Where variants are listed, add `-1`, `-2`, `-3`. They are small natural differences.
- Keep the generator script and fixed random seeds, so any sound can be remade.

## One-shots

| ID               | When it plays                       | Length | Sound                                    | Variants |
| ---------------- | ----------------------------------- | ------ | ---------------------------------------- | -------- |
| `ui-hover`       | Pointing at something usable        | 0.05 s | Barely there soft tick                   | 1        |
| `ui-press`       | Pressing a button                   | 0.12 s | Soft, solid push button                  | 3        |
| `ui-back`        | Closing or going back               | 0.15 s | Same button, slightly lower              | 1        |
| `dial-tick`      | Each step of a dose or speed dial   | 0.04 s | Small precise detent click               | 3        |
| `switch-flip`    | Turning equipment on or off         | 0.15 s | Solid toggle switch                      | 2        |
| `jar-pick`       | Picking up glassware                | 0.25 s | Light glass lift with a tiny water slosh | 3        |
| `jar-set`        | Setting glassware down              | 0.35 s | Glass on a hard bench, gentle            | 3        |
| `drop-water`     | One drop of alum or alkalinity      | 0.3 s  | Single clean drop into a beaker          | 3        |
| `pour-short`     | Adding a larger dose                | 1.2 s  | Small pour into water                    | 2        |
| `paddle-start`   | Stirrer starting                    | 0.8 s  | Small motor easing up to speed           | 1        |
| `paddle-stop`    | Stirrer stopping                    | 1.0 s  | Motor easing down, water settling        | 1        |
| `lens-open`      | Opening the close-up particle lens  | 0.5 s  | Soft airy glass slide                    | 1        |
| `book-open`      | Opening a living book               | 0.7 s  | Heavy cover and paper                    | 1        |
| `page-turn`      | Turning a page                      | 0.4 s  | One paper page                           | 3        |
| `book-close`     | Closing the book                    | 0.4 s  | Soft paper thump                         | 1        |
| `tv-on`          | Turning on the Lab TV               | 0.5 s  | Quiet click and a soft rise              | 1        |
| `tv-off`         | Turning it off                      | 0.4 s  | Quiet click and a soft fall              | 1        |
| `result-ready`   | A run finishes, whatever the result | 0.8 s  | Two soft glass notes, neutral            | 1        |
| `challenge-pass` | Meeting the challenge goal          | 1.2 s  | Three warm rising glass notes, modest    | 1        |

There is no failure sound on purpose. A poor result is something to look into, not a
penalty.

## Loops

| ID             | When it plays              | Sound                                                    |
| -------------- | -------------------------- | -------------------------------------------------------- |
| `room-tone`    | Always, very quiet         | Clean lab air handling, no hum that tires the ear        |
| `mix-fast`     | Rapid mix                  | Brisk stirred water with a small motor under it          |
| `mix-slow`     | Slow mixing                | Gentle, slow water movement, much calmer than `mix-fast` |
| `settle-still` | Settling                   | Nearly silent, still water                               |
| `flow-pipe`    | Near the glass plant model | Light water moving through glass pipe                    |

The app fades between loops and adjusts speed and volume to match the stirrer, so
`mix-fast` and `mix-slow` should share the same character. They must never suggest a
result by themselves: the stirrer setting changes them, not the water quality.

## Timing

Lab sounds need no video. The app plays each one the moment its event happens.

Video timing is for the Lab TV pieces, where picture and sound are fixed. When those
clips exist, give Codex the video and ask for one soundtrack per clip:

- WAV, 48 kHz, exactly the length of the video, named like `tv-02-floc-sfx.wav`.
- Effects only. Narration stays a separate file so it can be muted.
- Include a cue list with the time, the sound and what happens on screen.
- Keep effects about 12 dB below the narration while the voice is speaking.

## What to hand back

One zip with `sfx/`, the generator script, and a `manifest.json` listing each file's ID,
length, peak level and whether it loops. Add a short note naming the tool and date for
`docs/ASSET_PROVENANCE.md`.

## Prompt to paste into Codex

> Read `docs/audio/sound-effects-brief.md` and follow it exactly. Work in a new folder
> outside this repository and do not change any repository files. First make only
> `jar-set`, `drop-water`, `page-turn` and `mix-slow`, so I can listen before you make
> the rest. Check every file for format, length, peak level, clicks and, for loops, a
> clean seam. Report anything that fails.
