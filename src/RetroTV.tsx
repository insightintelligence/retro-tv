import { useEffect, useRef, useState } from 'react'

export type RetroTVChannel = {
  name: string
  kind: string
  tier: 'Free' | 'Pro'
  desc: string
  video: string
  poster: string
  preview: string
  motion: string
}

export type RetroTVProps = {
  eyebrow?: string
  eyebrowHref?: string
  title?: string
  subtitle?: string
  channels?: RetroTVChannel[]
  tvImage?: string
  initialChannel?: number
  autoCycle?: boolean
}

export const DEFAULT_TV_IMAGE = 'https://fsu.creght.com/site/2130671569767239680/1796826672213__tv.jpg'

export const DEFAULT_CHANNELS: RetroTVChannel[] = [
  { name: 'Facet', kind: 'Spectral Glass SaaS Landing', tier: 'Free', desc: 'A real-time glass dispersion shader in the hero, four shapes and six palettes, no 3D models.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826672901__ch1.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826678945__ch1.jpg', preview: 'https://qfo8ayal0g3m.site.talizen.com/', motion: 'https://motion.talizen.com/templates/facet-spectral-glass-landing' },
  { name: 'Annulo', kind: 'Particle Fox Landing', tier: 'Pro', desc: 'A 3D fox made of glowing particles leads one continuous scroll through the product.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826673744__ch2.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826679509__ch2.jpg', preview: 'https://qewxs69vwn0i.site.talizen.com/', motion: 'https://motion.talizen.com/templates/annulo-particle-fox-landing' },
  { name: 'In Between', kind: '3D Bloom', tier: 'Pro', desc: 'A real-time flower buds, blooms and turns into another flower as you scroll.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826674538__ch3.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826680207__ch3.jpg', preview: 'https://qepyx7cy6e0y.site.talizen.com/', motion: 'https://motion.talizen.com/templates/in-between-botanical' },
  { name: 'Stillwater', kind: 'Pool Hotel Landing', tier: 'Pro', desc: 'Live water caustics stay behind the whole page and change from dawn to night.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826675165__ch4.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826680680__ch4.jpg', preview: 'https://qe17vrecn8eq.site.talizen.com/', motion: 'https://motion.talizen.com/templates/stillwater-pool-hotel-landing' },
  { name: 'Lattice', kind: 'Particle Morph AI Landing', tier: 'Pro', desc: '20,000 particles flow from a torus knot to a Lorenz attractor to a galaxy as you scroll.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826675893__ch5.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826681198__ch5.jpg', preview: 'https://qe083zm5is1u.site.talizen.com/', motion: 'https://motion.talizen.com/templates/lattice-particle-morph-landing' },
  { name: 'Fennec', kind: '3D Video Wall Studio', tier: 'Pro', desc: 'Nineteen clips play on four perspective walls that fly in around the wordmark.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826676734__ch6.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826681812__ch6.jpg', preview: 'https://qficpqikcyaa.site.talizen.com/', motion: 'https://motion.talizen.com/templates/fennec-perspective-video-wall' },
  { name: 'Maison Lune', kind: '3D Art Gallery', tier: 'Free', desc: 'Glide through a sunlit curved gallery and dolly into a private viewing room.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826677509__ch7.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826682369__ch7.jpg', preview: 'https://qgmqf63qlriq.site.talizen.com/', motion: 'https://motion.talizen.com/templates/maison-lune-gallery' },
  { name: 'Horizon Arc', kind: 'Planet Light Footer', tier: 'Free', desc: 'A white-hot arc of light curves over a dark planet, with a pulse every few seconds.', video: 'https://fsu.creght.com/site/2130671569767239680/1796826678253__ch8.mp4', poster: 'https://fsu.creght.com/site/2130671569767239680/1796826682966__ch8.jpg', preview: 'https://motion.talizen.com/tools/horizon-arc', motion: 'https://motion.talizen.com/tools/horizon-arc' },
]

const SWITCH_MS = 480
const AUTO_MS = 6500
const KNOB_FROM = -120
const KNOB_SPAN = 240

function drawStatic(cv: HTMLCanvasElement, t: number) {
  const w = 160
  const h = 120
  if (cv.width !== w) {
    cv.width = w
    cv.height = h
  }
  const ctx = cv.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(w, h)
  const d = img.data
  const band = (((t * 0.9) % 1.4) - 0.2) * h
  for (let y = 0; y < h; y++) {
    const lift = Math.max(0, 1 - Math.abs(y - band) / 14) * 70
    for (let x = 0; x < w; x++) {
      const v = Math.min(255, Math.random() * 230 + lift)
      const i = (y * w + x) * 4
      d[i] = v
      d[i + 1] = v
      d[i + 2] = v
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

let ac: AudioContext | null = null
let noiseBuf: AudioBuffer | null = null

function audioCtx() {
  if (typeof window === 'undefined') return null
  if (!ac) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ac = new C()
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const ch = noiseBuf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
  }
  if (ac.state === 'suspended') ac.resume()
  return ac
}

function playStatic(seconds: number, volume = 0.07) {
  const a = audioCtx()
  if (!a || !noiseBuf) return
  const src = a.createBufferSource()
  src.buffer = noiseBuf
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 3200
  band.Q.value = 0.6
  const g = a.createGain()
  const now = a.currentTime
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(volume, now + 0.02)
  g.gain.setValueAtTime(volume, now + Math.max(0.04, seconds - 0.08))
  g.gain.linearRampToValueAtTime(0, now + seconds)
  src.connect(band).connect(g).connect(a.destination)
  src.start(now)
  src.stop(now + seconds + 0.05)
}

function playClick(volume = 0.25) {
  const a = audioCtx()
  if (!a) return
  const o = a.createOscillator()
  o.type = 'square'
  o.frequency.value = 1800
  const g = a.createGain()
  const now = a.currentTime
  g.gain.setValueAtTime(volume, now)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035)
  o.connect(g).connect(a.destination)
  o.start(now)
  o.stop(now + 0.05)
}

function playHum(volume = 0.08) {
  const a = audioCtx()
  if (!a) return
  const o = a.createOscillator()
  o.type = 'sawtooth'
  o.frequency.value = 60
  const f = a.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 400
  const g = a.createGain()
  const now = a.currentTime
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(volume, now + 0.05)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6)
  o.connect(f).connect(g).connect(a.destination)
  o.start(now)
  o.stop(now + 0.65)
}

export function RetroTV({
  eyebrow = 'INSIGHT INTELLIGENCE · AI AUTOMATION',
  eyebrowHref = 'https://motion.talizen.com',
  title = 'Intelligence that moves business forward.',
  subtitle = 'Explore our interactive showcase and AI automation solutions.',
  channels = DEFAULT_CHANNELS,
  tvImage = DEFAULT_TV_IMAGE,
  initialChannel = 0,
  autoCycle,
}: RetroTVProps) {
  const list = channels.length > 0 ? channels : DEFAULT_CHANNELS
  const count = list.length
  const safeInit = ((initialChannel % count) + count) % count

  const [power, setPower] = useState(false)
  const [ch, setCh] = useState(safeInit)
  const [switching, setSwitching] = useState(false)
  const [osd, setOsd] = useState(0)
  const [muted, setMuted] = useState(false)
  const [auto, setAuto] = useState(Boolean(autoCycle))
  const noiseRef = useRef<HTMLCanvasElement>(null)
  const heard = useRef(false)
  const timers = useRef<number[]>([])
  const drag = useRef<{ x: number; moved: boolean } | null>(null)
  const lastWheel = useRef(0)
  const state = useRef({ power, ch, muted, count })
  state.current = { power, ch, muted, count }

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  const sound = () => heard.current && !state.current.muted

  function tune(next: number) {
    if (!state.current.power) return
    const n = ((next % state.current.count) + state.current.count) % state.current.count
    if (sound()) {
      playClick()
      playStatic(SWITCH_MS / 1000)
    }
    setCh(n)
    setSwitching(true)
    later(() => {
      setSwitching(false)
      setOsd((v) => v + 1)
    }, SWITCH_MS)
  }

  function togglePower() {
    const on = !state.current.power
    if (on && sound()) playHum()
    if (!on && sound()) playClick(0.15)
    setPower(on)
    if (on) {
      setSwitching(true)
      later(() => {
        setSwitching(false)
        setOsd((v) => v + 1)
      }, 900)
    }
  }

  const user = () => {
    heard.current = true
    setAuto(false)
  }

  useEffect(() => {
    setCh(safeInit)
  }, [safeInit])

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('auto')) {
      setAuto(true)
    }
    later(() => togglePower(), 650)
    return () => {
      timers.current.forEach(clearTimeout)
      timers.current = []
    }
  }, [])

  useEffect(() => {
    if (!auto) return
    const id = window.setInterval(() => tune(state.current.ch + 1), AUTO_MS)
    return () => clearInterval(id)
  }, [auto])

  useEffect(() => {
    if (!switching) return
    let raf = 0
    const loop = (t: number) => {
      if (noiseRef.current) drawStatic(noiseRef.current, t / 1000)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [switching])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const k = e.key
      if (k === 'ArrowRight' || k === 'ArrowUp') { user(); tune(state.current.ch + 1) }
      else if (k === 'ArrowLeft' || k === 'ArrowDown') { user(); tune(state.current.ch - 1) }
      else if (/^[1-9]$/.test(k) && Number(k) <= state.current.count) { user(); tune(Number(k) - 1) }
      else if (k === 'p' || k === 'P') { user(); togglePower() }
      else if (k === 'm' || k === 'M') { user(); setMuted((m) => !m) }
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const knobDown = (e: React.PointerEvent) => {
    user()
    drag.current = { x: e.clientX, moved: false }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const knobMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 26) {
      tune(state.current.ch + Math.sign(dx))
      d.x = e.clientX
      d.moved = true
    }
  }
  const knobUp = () => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) tune(state.current.ch + 1)
  }
  const knobWheel = (e: React.WheelEvent) => {
    const now = performance.now()
    if (now - lastWheel.current < 260) return
    lastWheel.current = now
    user()
    tune(state.current.ch + (e.deltaY > 0 ? 1 : -1))
  }

  const c = list[ch] || list[0]
  const knobAngle = count > 1 ? KNOB_FROM + ch * (KNOB_SPAN / (count - 1)) : 0
  const chLabel = `CH ${String(ch + 1).padStart(2, '0')}`

  return (
    <main className="rtv-page">
      <style>{STYLES}</style>
      <header className="rtv-header">
        <a href={eyebrowHref} className="rtv-eyebrow">{eyebrow}</a>
        <h1 className="rtv-title">{title}</h1>
        <p className="rtv-subtitle">{subtitle}</p>
      </header>

      <section className="rtv-stage-wrap">
        <div className="rtv-stage">
          <img src={tvImage} alt="A 1970s wooden television set on a sideboard" className="rtv-img" draggable={false} />

          <div className={`rtv-screen ${power ? 'rtv-is-on' : 'rtv-is-off'}`} aria-live="polite">
            {power && (
              <div className="rtv-screen-inner">
                <video key={c.video} className="rtv-screen-video" src={c.video} poster={c.poster} autoPlay muted loop playsInline />
                <canvas ref={noiseRef} className={`rtv-screen-noise ${switching ? 'rtv-on' : ''}`} aria-hidden="true" />
                <div className="rtv-osd-ch">{chLabel}</div>
                <div key={osd} className="rtv-osd-name">
                  <span>{c.name}</span>
                  <span style={{ opacity: 0.7 }}> · {c.tier}</span>
                </div>
                {muted && <div className="rtv-osd-mute">MUTE</div>}
              </div>
            )}
            <div className="rtv-screen-glass" aria-hidden="true" />
          </div>

          <button
            type="button"
            className="rtv-knob rtv-knob-ch"
            aria-label={`Channel knob, now ${chLabel}. Click for next channel`}
            onPointerDown={knobDown}
            onPointerMove={knobMove}
            onPointerUp={knobUp}
            onPointerCancel={() => { drag.current = null }}
            onWheel={knobWheel}
          >
            <span className="rtv-knob-cap" style={{ transform: `rotate(${knobAngle}deg)` }} />
          </button>

          <button
            type="button"
            className="rtv-knob rtv-knob-vol"
            aria-label={muted ? 'Sound off. Click to turn on' : 'Sound on. Click to mute'}
            onClick={() => { user(); setMuted((m) => !m); playClick(0.15) }}
          >
            <span className="rtv-knob-cap" style={{ transform: `rotate(${muted ? -130 : 40}deg)` }} />
          </button>

          <button
            type="button"
            className={`rtv-power ${power ? 'rtv-on' : ''}`}
            aria-label={power ? 'Turn the TV off' : 'Turn the TV on'}
            onClick={() => { user(); togglePower() }}
          />
          <div className="rtv-knob-hint" aria-hidden="true">turn me</div>
        </div>
      </section>

      <section className="rtv-details">
        <div className="rtv-info">
          <div className="rtv-info-copy">
            <div className="rtv-info-meta">
              <span className="rtv-mono rtv-info-ch">{chLabel}</span>
              <span className={`rtv-tier ${c.tier === 'Pro' ? 'rtv-tier-pro' : 'rtv-tier-free'}`}>{c.tier}</span>
            </div>
            <h2 className="rtv-info-title">
              {c.name} <span className="rtv-info-kind">— {c.kind}</span>
            </h2>
            <p className="rtv-info-desc">{c.desc}</p>
          </div>
          <div className="rtv-actions">
            <a href={c.preview} target="_blank" rel="noreferrer" className="rtv-btn-primary">Live preview ↗</a>
            <a href={c.motion} target="_blank" rel="noreferrer" className="rtv-btn-secondary">View on Motion</a>
          </div>
        </div>

        <div className="rtv-chips">
          {list.map((x, i) => (
            <button
              key={x.name}
              type="button"
              onClick={() => { user(); if (!power) togglePower(); tune(i) }}
              className={`rtv-chip ${i === ch ? 'rtv-active' : ''}`}
              aria-label={`Channel ${i + 1}: ${x.name}`}
            >
              <img src={x.poster} alt="" className="rtv-chip-img" loading="lazy" />
              <span className="rtv-mono rtv-chip-label">{String(i + 1).padStart(2, '0')} {x.name}</span>
            </button>
          ))}
        </div>

        <p className="rtv-help">
          Click or drag the channel knob · ← → or 1–{count} on the keyboard · volume knob mutes · red button powers off
        </p>
      </section>

      <section className="ii-products" aria-labelledby="ii-products-title">
        <div className="ii-products-heading">
          <span className="ii-kicker">INSIGHT INTELLIGENCE · SOLUTIONS</span>
          <h2 id="ii-products-title">AI Automation Products</h2>
          <p>Practical automation systems designed to reduce repetitive work and help businesses scale.</p>
        </div>
        <div className="ii-product-grid">
          <article className="ii-product-card"><span className="ii-product-index">01 / STARTER</span><h3>AI Workflow Starter</h3><p>Basic business workflow automation for everyday repetitive tasks.</p><div className="ii-product-price">$99 <small>one-time</small></div></article>
          <article className="ii-product-card"><span className="ii-product-index">02 / PRO</span><h3>Business Automation Pro</h3><p>Multi-step workflows, app integrations and automated notifications.</p><div className="ii-product-price">$299 <small>one-time</small></div></article>
          <article className="ii-product-card"><span className="ii-product-index">03 / AI AGENTS</span><h3>AI Agent System</h3><p>Custom AI agents connected to your business processes and tools.</p><div className="ii-product-price">$599 <small>one-time</small></div></article>
          <article className="ii-product-card ii-product-featured"><span className="ii-product-index">04 / ENTERPRISE</span><h3>Enterprise AI Automation</h3><p>Advanced, tailored automation solutions for complex business needs.</p><div className="ii-product-price">$1,500<small>+ · one-time</small></div></article>
        </div>
        <p className="ii-products-note">One-time purchase · Final scope and pricing confirmed after requirements review.</p>
      </section>
    </main>
  )
}

const STYLES = `
.ii-products{max-width:1024px;margin:0 auto;padding:12px 20px 88px;color:#f1ead8}
.ii-products-heading{max-width:620px;margin:0 auto 28px;text-align:center}
.ii-kicker{color:#9fd4b8;font:600 10px Inter,sans-serif;letter-spacing:.28em}
.ii-products-heading h2{margin:12px 0 8px;font:400 clamp(30px,4vw,44px) 'Instrument Serif',Georgia,serif}
.ii-products-heading p,.ii-product-card p{color:rgba(241,234,216,.65);font-size:13px;line-height:1.65}
.ii-product-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.ii-product-card{display:flex;flex-direction:column;min-height:210px;padding:22px;border:1px solid rgba(241,234,216,.12);border-radius:16px;background:rgba(241,234,216,.045)}
.ii-product-featured{border-color:rgba(159,212,184,.5);background:linear-gradient(145deg,rgba(159,212,184,.12),rgba(241,234,216,.035))}
.ii-product-index{color:#9fd4b8;font:12px 'VT323',monospace;letter-spacing:.12em}
.ii-product-card h3{margin:18px 0 4px;font:400 23px 'Instrument Serif',Georgia,serif}
.ii-product-card p{margin:4px 0 18px}
.ii-product-price{margin-top:auto;font:400 30px 'Instrument Serif',Georgia,serif;color:#f1ead8}
.ii-product-price small{font:11px Inter,sans-serif;color:rgba(241,234,216,.55)}
.ii-products-note{margin:18px 0 0;text-align:center;color:rgba(241,234,216,.45);font-size:11px}
@media(max-width:560px){.ii-product-grid{grid-template-columns:1fr}.ii-product-card{min-height:175px}}

.rtv-page {
  min-height: 100vh;
  background:
    radial-gradient(70% 50% at 50% 38%, rgba(60, 110, 96, 0.28), transparent 70%),
    #0d1816;
  color: #f1ead8;
  font-family: "Inter", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
}
.rtv-header {
  max-width: 1024px;
  margin: 0 auto;
  padding: 40px 20px 0;
  text-align: center;
}
@media (min-width: 640px) {
  .rtv-header { padding-top: 56px; }
}
.rtv-eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.35em;
  color: #9fd4b8;
  text-decoration: none;
  text-transform: uppercase;
}
.rtv-eyebrow:hover { color: #fff; }
.rtv-title {
  margin: 12px 0 0;
  font-family: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  font-size: clamp(36px, 6vw, 60px);
  font-weight: 400;
  line-height: 1.08;
  letter-spacing: -0.01em;
}
.rtv-subtitle {
  max-width: 500px;
  margin: 12px auto 0;
  font-size: 15px;
  line-height: 1.55;
  color: rgba(241, 234, 216, 0.65);
  text-wrap: balance;
}
.rtv-mono {
  font-family: "VT323", "SF Mono", Menlo, monospace;
  letter-spacing: 0.06em;
}
.rtv-stage-wrap {
  max-width: 1024px;
  margin: 24px auto 0;
  padding: 0 8px;
}
@media (min-width: 640px) {
  .rtv-stage-wrap { margin-top: 32px; padding: 0 20px; }
}
.rtv-stage {
  --screen-x: 16.8%;
  --screen-y: 22.3%;
  --screen-w: 50.7%;
  --screen-h: 53%;
  position: relative;
  aspect-ratio: 1200 / 896;
  container-type: inline-size;
  user-select: none;
}
.rtv-stage::after {
  content: "";
  position: absolute;
  inset: -1px;
  pointer-events: none;
  background:
    linear-gradient(90deg, #0d1816 0%, transparent 9%, transparent 91%, #0d1816 100%),
    linear-gradient(180deg, #0d1816 0%, transparent 10%, transparent 86%, #0d1816 100%);
}
.rtv-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}
.rtv-screen {
  position: absolute;
  left: var(--screen-x);
  top: var(--screen-y);
  width: var(--screen-w);
  height: var(--screen-h);
  border-radius: 9% / 12%;
  overflow: hidden;
}
.rtv-screen-inner {
  position: absolute;
  inset: 0;
  background: #050807;
  animation: rtv-crt-on 0.75s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.rtv-screen-video {
  position: absolute;
  inset: -2%;
  width: 104%;
  height: 104%;
  object-fit: cover;
  filter: saturate(1.15) contrast(1.08) brightness(1.02) blur(0.35px);
}
.rtv-screen-noise {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  opacity: 0;
  transition: opacity 0.12s;
  mix-blend-mode: screen;
}
.rtv-screen-noise.rtv-on { opacity: 1; }
.rtv-screen-inner::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.28) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(90deg, rgba(255, 0, 0, 0.035) 0 1px, rgba(0, 255, 0, 0.03) 1px 2px, rgba(0, 0, 255, 0.035) 2px 3px),
    radial-gradient(120% 120% at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.6) 100%);
  animation: rtv-flicker 0.12s steps(2) infinite;
}
.rtv-screen-glass {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background:
    radial-gradient(60% 40% at 28% 18%, rgba(255, 255, 255, 0.16), transparent 70%),
    linear-gradient(160deg, rgba(255, 255, 255, 0.06), transparent 40%);
  box-shadow: inset 0 0 2.5cqi rgba(0, 0, 0, 0.7), inset 0 0 0.4cqi rgba(0, 0, 0, 0.9);
}
.rtv-is-off .rtv-screen-glass {
  background: radial-gradient(60% 40% at 28% 18%, rgba(255, 255, 255, 0.08), transparent 70%);
}
.rtv-osd-ch, .rtv-osd-name, .rtv-osd-mute {
  position: absolute;
  font-family: "VT323", "SF Mono", Menlo, monospace;
  color: #7dffb0;
  text-shadow: 0 0 0.6cqi rgba(80, 255, 150, 0.8), 0.15cqi 0 0 rgba(255, 0, 80, 0.4);
  letter-spacing: 0.08em;
  pointer-events: none;
}
.rtv-osd-ch { top: 7%; right: 7%; font-size: 4cqi; }
.rtv-osd-name { left: 7%; bottom: 8%; font-size: 2.6cqi; animation: rtv-osd 3.2s ease forwards; }
.rtv-osd-mute { top: 7%; left: 7%; font-size: 2.6cqi; }
@keyframes rtv-crt-on {
  0% { transform: scale(1, 0.004); filter: brightness(6); }
  35% { transform: scale(1, 0.004); filter: brightness(6); }
  60% { transform: scale(1, 1); filter: brightness(2); }
  100% { transform: scale(1, 1); filter: brightness(1); }
}
@keyframes rtv-flicker { 50% { opacity: 0.92; } }
@keyframes rtv-osd { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
.rtv-knob {
  position: absolute;
  padding: 0;
  border: 0;
  background: transparent;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  cursor: grab;
  touch-action: none;
}
.rtv-knob:active { cursor: grabbing; }
.rtv-knob:focus-visible { outline: 2px solid #9fd4b8; outline-offset: 3px; }
.rtv-knob-ch { left: 78.6%; top: 30.8%; width: 6.3%; }
.rtv-knob-vol { left: 78.6%; top: 45.6%; width: 7.6%; cursor: pointer; }
.rtv-knob-cap {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.28), transparent 45%),
    repeating-conic-gradient(#2a1d16 0 6deg, #3d2a20 6deg 12deg);
  box-shadow: 0 0.5cqi 0.9cqi rgba(0, 0, 0, 0.55), inset 0 0 0 0.25cqi rgba(0, 0, 0, 0.35);
  transition: transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.rtv-knob-cap::before {
  content: "";
  position: absolute;
  inset: 22%;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, #5a4134, #2a1c15);
  box-shadow: 0 0 0 0.12cqi rgba(255, 255, 255, 0.12);
}
.rtv-knob-cap::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 6%;
  width: 9%;
  height: 38%;
  transform: translateX(-50%);
  border-radius: 99px;
  background: #f4ecd8;
  box-shadow: 0 0 0.3cqi rgba(255, 255, 255, 0.5);
}
.rtv-knob-hint {
  position: absolute;
  left: 86.5%;
  top: 29%;
  font-family: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  font-style: italic;
  font-size: 2.2cqi;
  color: #f1ead8;
  opacity: 0.85;
  animation: rtv-nudge 2.2s ease-in-out infinite;
  pointer-events: none;
}
.rtv-knob-hint::before { content: "← "; }
@keyframes rtv-nudge { 50% { transform: translateX(-0.6cqi); } }
.rtv-power {
  position: absolute;
  left: 75.3%;
  top: 57.1%;
  width: 2.6%;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  background: transparent;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  cursor: pointer;
}
.rtv-power.rtv-on { box-shadow: 0 0 1.2cqi 0.3cqi rgba(255, 60, 40, 0.55); }
.rtv-details {
  max-width: 1024px;
  margin: 0 auto;
  padding: 0 20px 64px;
}
.rtv-info {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-top: 8px;
  padding: 22px 24px;
  border-radius: 18px;
  background: rgba(241, 234, 216, 0.04);
  border: 1px solid rgba(241, 234, 216, 0.1);
}
@media (min-width: 768px) {
  .rtv-info { flex-direction: row; align-items: flex-end; }
}
.rtv-info-copy { flex: 1; min-width: 0; }
.rtv-info-meta { display: flex; align-items: center; gap: 12px; }
.rtv-info-ch { font-size: 18px; color: #9fd4b8; }
.rtv-tier {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}
.rtv-tier-pro { background: #f3c969; color: #2a1d05; }
.rtv-tier-free { background: #9fd4b8; color: #0d231a; }
.rtv-info-title {
  margin: 8px 0 0;
  font-family: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  font-size: clamp(24px, 3vw, 30px);
  font-weight: 400;
}
.rtv-info-kind { color: rgba(241, 234, 216, 0.5); }
.rtv-info-desc {
  max-width: 560px;
  margin: 8px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: rgba(241, 234, 216, 0.7);
}
.rtv-actions { display: flex; flex-wrap: wrap; gap: 12px; flex-shrink: 0; }
.rtv-btn-primary, .rtv-btn-secondary {
  padding: 10px 20px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.2s, border-color 0.2s;
}
.rtv-btn-primary { background: #f1ead8; color: #12201b; }
.rtv-btn-primary:hover { background: #fff; }
.rtv-btn-secondary { border: 1px solid rgba(241, 234, 216, 0.3); color: #f1ead8; }
.rtv-btn-secondary:hover { border-color: rgba(241, 234, 216, 0.7); }
.rtv-chips {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-top: 24px;
}
@media (min-width: 640px) {
  .rtv-chips { grid-template-columns: repeat(8, 1fr); gap: 12px; }
}
.rtv-chip {
  padding: 6px;
  border-radius: 10px;
  text-align: left;
  border: 1px solid transparent;
  background: transparent;
  transition: border-color 0.2s, background 0.2s;
  cursor: pointer;
}
.rtv-chip:hover { background: rgba(241, 234, 216, 0.05); }
.rtv-chip.rtv-active { border-color: rgba(159, 212, 184, 0.6); background: rgba(159, 212, 184, 0.08); }
.rtv-chip-img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 6px;
  object-fit: cover;
}
.rtv-chip-label {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: rgba(241, 234, 216, 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rtv-chip.rtv-active .rtv-chip-label { color: #9fd4b8; }
.rtv-help {
  margin-top: 32px;
  text-align: center;
  font-size: 12px;
  color: rgba(241, 234, 216, 0.45);
}
@media (prefers-reduced-motion: reduce) {
  .rtv-screen-inner, .rtv-screen-inner::after, .rtv-knob-hint { animation: none; }
}
`
