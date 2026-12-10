# Retro TV

![Retro TV](https://fsu.creght.com/site/2121561300969459712/1796897730853__retro_tv_cover_main.jpg?w=1200&fmt=jpg)

An interactive 1970s CRT television showcase block where every channel plays a looping video clip behind curved glass, scanlines, and live static snow. Part of the **Tactile Objects** series on [Talizen Motion](https://motion.talizen.com/blocks/retro-tv).

## Features

- **Tactile channel knob**: click, drag horizontally, scroll wheel, or use keyboard `← →` and `1–8` to tune channels.
- **CRT warm-up & static burst**: horizontal line expand on power-on, procedural canvas static between channels, and Web Audio click/static/hum sound effects (with mute knob and power switch).
- **Drop-in channel config**: pass any array of `{ name, kind, tier, desc, video, poster, preview, motion }` to showcase products, templates, or reels.
- **Demo auto-cycle**: pass `autoCycle` or append `?auto` to cycle channels automatically for screen recordings.

## Quick start

```bash
npm install
npm run dev
```

## Props

```tsx
import { RetroTV } from './RetroTV'

<RetroTV
  eyebrow="YOUR STUDIO · TV"
  title="Tune in to our work."
  subtitle="Turn the knob to browse recent launches."
  channels={myChannels}
/>
```

## License

MIT © Talizen
