import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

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
  { name: 'Workflow Automation', kind: 'Connected business workflows', tier: 'Pro', desc: 'Automate repetitive operations across your business with connected workflows.', video: '', poster: '', preview: '#services', motion: '#services' },
  { name: 'AI Agents', kind: 'Autonomous task systems', tier: 'Pro', desc: 'Deploy AI agents that understand tasks, use tools and move work forward.', video: '', poster: '', preview: '#agents', motion: '#agents' },
  { name: 'n8n Solutions', kind: 'Visual workflow orchestration', tier: 'Pro', desc: 'Connect your apps, data and AI models with reliable n8n workflows.', video: '', poster: '', preview: '#n8n', motion: '#n8n' },
  { name: 'Live Analytics', kind: 'Automation performance', tier: 'Pro', desc: 'Monitor workflow activity, execution health and business outcomes.', video: '', poster: '', preview: '#services', motion: '#services' },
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
  eyebrow = 'INSIGHT INTELLIGENCE',
  eyebrowHref = '#home',
  title = 'INSIGHT INTELLIGENCE',
  subtitle = 'AI Automation • AI Agents • Workflow Automation • n8n Solutions',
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

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    const ctx = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
      intro.fromTo('.ii-eyebrow', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .7 })
        .fromTo('.rtv-title', { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: .9 }, '-=.35')
        .fromTo('.rtv-stage', { y: 34, opacity: 0, rotateX: 3 }, { y: 0, opacity: 1, rotateX: 0, duration: 1.1 }, '-=.4')
      gsap.utils.toArray<HTMLElement>('.ii-reveal').forEach((el) => {
        gsap.fromTo(el, { y: 42, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } })
      })
      gsap.to('.ai-core-wrap', { y: -5, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut' })
    })
    return () => ctx.revert()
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
      <nav className="ii-nav"><a className="ii-wordmark" href="#home">INSIGHT <span>INTELLIGENCE</span></a><div className="ii-nav-links"><a href="#home">Home</a><a href="#services">Services</a><a href="#agents">AI Agents</a><a href="#n8n">n8n</a><a href="#pricing">Pricing</a><a href="#about">About</a><a href="#contact">Contact</a></div><a className="ii-nav-cta" href="#contact">Get Started <span>↗</span></a></nav>
      <header className="rtv-header ii-hero" id="home">
        <span className="ii-eyebrow"><i/> INTELLIGENCE, IN MOTION</span>
        <h1 className="rtv-title">{title}</h1>
        <p className="rtv-subtitle">{subtitle}</p>
        <a className="ii-primary-button" href="#contact">Get Started <span>↗</span></a>
        <div className="ii-hero-caption"><span>01 — INTELLIGENT SYSTEMS</span><span>DESIGNED TO MOVE BUSINESS FORWARD</span></div>

      <section className="rtv-stage-wrap">
        <div className="rtv-stage" onPointerMove={(e) => { const r=e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', ((e.clientX-r.left)/r.width-.5).toFixed(3)); e.currentTarget.style.setProperty('--my', ((e.clientY-r.top)/r.height-.5).toFixed(3)); }} onPointerLeave={(e) => { e.currentTarget.style.setProperty('--mx','0'); e.currentTarget.style.setProperty('--my','0'); }}>
          <img src={tvImage} alt="A 1970s wooden television set on a sideboard" className="rtv-img" draggable={false} />

          <div className={`rtv-screen ${power ? 'rtv-is-on' : 'rtv-is-off'}`} aria-live="polite">
            {power && (
              <div className="rtv-screen-inner rtv-original-screen">
                <div className="rtv-original-title">INSIGHT<br/>INTELLIGENCE</div>
                <canvas ref={noiseRef} className={`rtv-screen-noise ${switching ? 'rtv-on' : ''}`} aria-hidden="true" />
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

      </header>

      <section className="ii-intro ii-reveal" id="about"><div className="ii-section-kicker">01 / WHAT WE DO</div><div className="ii-intro-grid"><h2>Make your business<br/><em>work smarter.</em></h2><p>We design intelligent automation systems that connect your tools, streamline operations and give your team more room to focus on meaningful work.</p></div></section>
      <section className="ii-services ii-reveal" id="services"><div className="ii-section-top"><div><div className="ii-section-kicker">02 / CAPABILITIES</div><h2>Systems built for<br/><em>what comes next.</em></h2></div><p>From one focused workflow to an interconnected AI operating layer.</p></div><div className="ii-service-grid"><article><span>01</span><div className="ii-service-icon">⌘</div><h3>Workflow Automation</h3><p>Connect apps, remove manual steps and orchestrate business processes end to end.</p><a href="#contact">Explore service ↗</a></article><article id="agents"><span>02</span><div className="ii-service-icon">◎</div><h3>AI Agents</h3><p>Purpose-built agents that reason, retrieve information and take action with guardrails.</p><a href="#contact">Explore service ↗</a></article><article id="n8n"><span>03</span><div className="ii-service-icon">⌁</div><h3>n8n Solutions</h3><p>Flexible n8n workflows, integrations and AI-powered automations tailored to your stack.</p><a href="#contact">Explore service ↗</a></article></div></section>
      <section className="ii-pricing ii-reveal" id="pricing"><div className="ii-section-kicker">03 / START WITH THE RIGHT SYSTEM</div><div className="ii-pricing-head"><h2>Automation that<br/><em>scales with you.</em></h2><p>Clear starting points. Thoughtful implementation. Scope confirmed before work begins.</p></div><div className="ii-price-grid"><article><span>01 / STARTER</span><h3>AI Workflow Starter</h3><p>One focused workflow to remove a repetitive business task.</p><strong>$99</strong><small>one-time · starting price</small></article><article className="ii-price-featured"><span>02 / GROWTH</span><h3>Business Automation Pro</h3><p>Multi-step workflows, integrations and automated notifications.</p><strong>$299</strong><small>one-time · starting price</small></article><article><span>03 / INTELLIGENCE</span><h3>AI Agent System</h3><p>A custom AI agent connected to your business tools and processes.</p><strong>$599</strong><small>one-time · starting price</small></article><article><span>04 / ENTERPRISE</span><h3>Enterprise AI Automation</h3><p>Advanced automation architecture for complex business operations.</p><strong>$1,500+</strong><small>custom scope · one-time</small></article></div></section>
      <section className="ii-contact ii-reveal" id="contact"><div className="ii-section-kicker">04 / LET'S BUILD WHAT'S NEXT</div><h2>Turn complexity<br/><em>into clarity.</em></h2><p>Tell us what slows your business down. We'll help map the right intelligent system.</p><a className="ii-primary-button" href="mailto:hello@insightintelligence.online">Get Started <span>↗</span></a><div className="ii-contact-foot"><span>INSIGHT INTELLIGENCE</span><span>AI AUTOMATION · AI AGENTS · n8n</span></div></section>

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

:root{color-scheme:dark;scroll-behavior:smooth}
.rtv-page{background:#050816;color:#f8fafc;overflow:hidden;background-image:radial-gradient(ellipse at 50% 28%,rgba(59,130,246,.16),transparent 42%),radial-gradient(ellipse at 85% 72%,rgba(34,211,238,.07),transparent 35%)}
.rtv-header{padding-top:78px}
.ii-nav{position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:18px max(24px,calc((100vw - 1200px)/2));background:rgba(5,8,22,.78);border-bottom:1px solid rgba(148,163,184,.12);backdrop-filter:blur(18px)}
.ii-wordmark{color:#f8fafc;text-decoration:none;font-size:12px;font-weight:800;letter-spacing:.16em;white-space:nowrap}.ii-wordmark span{color:#22d3ee}
.ii-nav-links{display:flex;align-items:center;gap:clamp(12px,2vw,28px)}.ii-nav-links a{color:#94a3b8;text-decoration:none;font-size:12px;transition:color .2s}.ii-nav-links a:hover{color:#22d3ee}
.ii-nav-cta{color:#f8fafc;text-decoration:none;border:1px solid rgba(59,130,246,.55);padding:10px 15px;border-radius:999px;font-size:12px;white-space:nowrap}.ii-nav-cta span,.ii-primary-button span{color:#22d3ee;margin-left:8px}
.ii-hero{position:relative;padding-top:100px;padding-bottom:0;max-width:1080px}.ii-eyebrow,.ii-section-kicker{color:#22d3ee;font:600 10px Inter,sans-serif;letter-spacing:.24em}.ii-eyebrow{display:inline-flex;align-items:center;gap:10px}.ii-eyebrow i,.ai-live i{width:6px;height:6px;border-radius:50%;background:#22d3ee;box-shadow:0 0 12px #22d3ee}
.rtv-title{font:600 clamp(42px,7vw,82px)/.98 Inter,sans-serif;letter-spacing:-.065em;color:#f8fafc}.rtv-subtitle{max-width:720px;color:#94a3b8;font-size:14px;letter-spacing:.01em}
.ii-primary-button{display:inline-flex;align-items:center;margin-top:26px;padding:14px 22px;border-radius:999px;background:linear-gradient(110deg,#2563eb,#0891b2);color:white;text-decoration:none;font-size:13px;font-weight:700;box-shadow:0 10px 36px rgba(37,99,235,.22);transition:transform .25s,box-shadow .25s}.ii-primary-button:hover{transform:translateY(-3px);box-shadow:0 14px 44px rgba(34,211,238,.28)}
.ii-hero-caption{display:flex;justify-content:space-between;margin:84px 0 0;padding:14px 2px;border-top:1px solid rgba(148,163,184,.15);color:#64748b;font:10px Inter,sans-serif;letter-spacing:.14em}
.rtv-stage-wrap{max-width:1120px;margin:30px auto 0}.rtv-stage{transform:perspective(1200px) rotateY(calc(var(--mx,0)*-1.8deg)) rotateX(calc(var(--my,0)*1.4deg));transition:transform .25s ease-out;filter:drop-shadow(0 35px 70px rgba(0,0,0,.4))}
.rtv-stage::after{background:linear-gradient(90deg,#050816 0%,transparent 9%,transparent 91%,#050816 100%),linear-gradient(180deg,#050816 0%,transparent 10%,transparent 86%,#050816 100%)}
.rtv-screen-inner{background:#050816}.rtv-screen-video{display:none}.rtv-screen-inner::after{background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 1px,transparent 1px 4px),radial-gradient(120% 120% at 50% 50%,transparent 55%,rgba(0,0,0,.38) 100%);animation:rtv-flicker .2s steps(2) infinite}
.rtv-screen-glass{background:linear-gradient(160deg,rgba(255,255,255,.08),transparent 42%);box-shadow:inset 0 0 2.5cqi rgba(0,0,0,.4),inset 0 0 0 .4cqi rgba(34,211,238,.08)}
.rtv-knob-hint{display:none}.rtv-knob:focus-visible{outline-color:#22d3ee}
.ai-os{position:absolute;inset:0;padding:3.5% 4%;display:flex;flex-direction:column;gap:5%;overflow:hidden;background:radial-gradient(ellipse at 27% 48%,rgba(37,99,235,.18),transparent 38%),linear-gradient(135deg,#07152d,#071020 58%,#06182a);color:#e2f7ff;font-family:Inter,sans-serif}
.ai-os-top,.ai-os-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#7f9bb8;font-size:clamp(4px,.68cqi,9px);letter-spacing:.12em;white-space:nowrap}.ai-os-top b,.ai-os-footer b{color:#22d3ee}.ai-live{display:flex;align-items:center;gap:6px;color:#8eeaff}.ai-live i{width:5px;height:5px}
.ai-os-main{display:grid;grid-template-columns:38% 62%;gap:3%;flex:1;min-height:0}.ai-os-left{position:relative;display:flex;flex-direction:column;min-width:0}.ai-os-label{font-size:clamp(4px,.65cqi,8px);letter-spacing:.16em;color:#4ba9da}.ai-os-left h3{font-size:clamp(12px,2.25cqi,28px);line-height:.98;letter-spacing:-.05em;margin:7% 0 3%;font-weight:600}.ai-os-left h3 em{font-style:normal;color:#22d3ee}.ai-os-left p{font-size:clamp(4px,.65cqi,8px);color:#7894b5;line-height:1.4;margin:0;max-width:90%}
.ai-core-wrap{position:absolute;width:66%;aspect-ratio:1;left:12%;bottom:0;display:grid;place-items:center}.ai-core{width:34%;aspect-ratio:1;border-radius:50%;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 35% 30%,#b8f5ff,#1688d7 25%,#0b2b61 58%,#06172f 74%);box-shadow:0 0 18px #1688d7,0 0 40px rgba(34,211,238,.42),inset 0 0 18px rgba(255,255,255,.45);z-index:2}.ai-core span{font-size:clamp(8px,1.4cqi,17px);font-weight:800;color:white}.ai-core small{font-size:clamp(4px,.45cqi,6px);letter-spacing:.2em;color:#b5f3ff}
.ai-core-ring{position:absolute;border:1px solid rgba(34,211,238,.52);border-radius:50%;inset:9%;box-shadow:0 0 10px rgba(34,211,238,.1)}.ring-a{transform:rotateX(65deg);animation:orbitA 7s linear infinite}.ring-b{inset:18%;transform:rotateY(66deg) rotateX(20deg);border-color:rgba(59,130,246,.75);animation:orbitB 5s linear infinite}.ring-c{inset:2%;transform:rotateX(72deg) rotateZ(55deg);border-style:dashed;animation:orbitA 12s linear infinite reverse}
.ai-orbit-dot{position:absolute;width:5px;height:5px;border-radius:50%;background:#67e8f9;box-shadow:0 0 9px #22d3ee}.dot-a{top:12%;left:18%}.dot-b{right:10%;top:42%}.dot-c{bottom:10%;left:45%}
.ai-os-right{display:flex;flex-direction:column;gap:3%;min-width:0}.ai-panel{border:1px solid rgba(71,153,210,.28);border-radius:6px;background:linear-gradient(145deg,rgba(17,49,83,.7),rgba(5,19,39,.78));padding:3.5%;min-height:0;box-shadow:inset 0 1px rgba(255,255,255,.035)}.ai-panel-head{display:flex;justify-content:space-between;gap:5px;color:#8cb2d1;font-size:clamp(4px,.58cqi,7px);letter-spacing:.1em}.ai-panel-head b{color:#4adeb5;font-size:clamp(4px,.52cqi,6px)}
.ai-metrics{display:flex;gap:12%;margin:4% 0 0}.ai-metrics div{display:flex;flex-direction:column;gap:2px}.ai-metrics strong{font-size:clamp(9px,1.4cqi,17px);letter-spacing:-.04em;color:#e7faff}.ai-metrics small{font-size:clamp(4px,.52cqi,6px);color:#7194b5}.ai-chart{height:22%;min-height:14px;margin-top:2%}.ai-chart svg{width:100%;height:100%;overflow:visible}
.ai-flow{display:flex;align-items:center;justify-content:space-between;margin:5% 0 3%;gap:2%}.ai-flow-node{padding:4px 6px;border:1px solid rgba(34,211,238,.36);border-radius:3px;color:#b9efff;font-size:clamp(4px,.52cqi,6px);white-space:nowrap;background:rgba(34,211,238,.07)}.ai-flow>i{height:1px;flex:1;background:linear-gradient(90deg,#3b82f6,#22d3ee);position:relative}.ai-flow>i:after{content:"";position:absolute;right:0;top:-2px;border:3px solid transparent;border-left-color:#22d3ee}.ai-flow-foot{display:flex;justify-content:space-between;font-size:clamp(4px,.52cqi,6px);color:#7894b5}.ai-flow-foot b{color:#4adeb5;font-size:clamp(4px,.5cqi,6px)}
.ai-network{position:relative;height:35px;margin-top:3%;display:flex;justify-content:space-around;align-items:center}.ai-network svg{position:absolute;inset:0;width:100%;height:100%}.ai-network i{width:5px;height:5px;border-radius:50%;background:#22d3ee;box-shadow:0 0 8px #22d3ee;z-index:1;animation:nodePulse 2s ease-in-out infinite alternate}.ai-network i:nth-child(even){background:#60a5fa;animation-delay:.5s}
.ai-os-footer{border-top:1px solid rgba(71,153,210,.2);padding-top:2%;font-size:clamp(3px,.48cqi,6px)}
@keyframes orbitA{to{transform:rotateX(65deg) rotateZ(360deg)}}@keyframes orbitB{to{transform:rotateY(66deg) rotateX(20deg) rotateZ(-360deg)}}@keyframes nodePulse{to{opacity:.35;transform:scale(.65)}}
.ii-intro,.ii-services,.ii-pricing,.ii-contact{max-width:1120px;margin:0 auto;padding:110px 28px}.ii-intro-grid,.ii-section-top,.ii-pricing-head{display:grid;grid-template-columns:1.2fr .8fr;gap:8%;align-items:end;margin-top:22px}.ii-intro h2,.ii-section-top h2,.ii-pricing-head h2,.ii-contact h2{font-size:clamp(36px,5.4vw,64px);line-height:1.02;letter-spacing:-.06em;font-weight:500;margin:0}.ii-intro h2 em,.ii-section-top h2 em,.ii-pricing-head h2 em,.ii-contact h2 em{font-style:normal;color:#22d3ee}.ii-intro-grid p,.ii-section-top>p,.ii-pricing-head>p,.ii-contact>p{color:#94a3b8;line-height:1.8;font-size:14px;max-width:440px;margin:0 0 5px}
.ii-service-grid,.ii-price-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:48px}.ii-service-grid article,.ii-price-grid article{position:relative;padding:26px;border:1px solid rgba(148,163,184,.16);border-radius:16px;background:linear-gradient(145deg,rgba(15,23,42,.86),rgba(8,15,32,.7));transition:transform .3s,border-color .3s}.ii-service-grid article:hover,.ii-price-grid article:hover{transform:translateY(-5px);border-color:rgba(34,211,238,.45)}.ii-service-grid article>span,.ii-price-grid article>span{color:#22d3ee;font-size:10px;letter-spacing:.18em}.ii-service-icon{display:grid;place-items:center;width:46px;height:46px;margin:28px 0 20px;border:1px solid rgba(34,211,238,.35);border-radius:13px;color:#67e8f9;font-size:24px;background:rgba(34,211,238,.07)}.ii-service-grid h3,.ii-price-grid h3{font-size:20px;font-weight:500;margin:0 0 10px}.ii-service-grid p,.ii-price-grid p{color:#94a3b8;font-size:13px;line-height:1.7;min-height:66px}.ii-service-grid a{display:inline-block;margin-top:15px;color:#67e8f9;text-decoration:none;font-size:12px}
.ii-pricing{padding-top:80px}.ii-pricing-head{margin-top:22px}.ii-price-grid{grid-template-columns:repeat(4,1fr)}.ii-price-grid article{padding:22px}.ii-price-grid article h3{margin-top:28px;min-height:48px}.ii-price-grid article p{min-height:90px}.ii-price-grid article strong{display:block;font-size:32px;letter-spacing:-.05em;margin-top:22px}.ii-price-grid article small{color:#64748b;font-size:10px}.ii-price-featured{border-color:rgba(34,211,238,.55)!important;background:linear-gradient(145deg,rgba(14,116,144,.2),rgba(15,23,42,.9))!important}
.ii-contact{max-width:none;text-align:center;padding:120px 24px 34px;background:radial-gradient(ellipse at 50% 50%,rgba(37,99,235,.15),transparent 55%);border-top:1px solid rgba(148,163,184,.12)}.ii-contact h2{margin:22px 0}.ii-contact>p{margin:0 auto}.ii-contact .ii-primary-button{margin:26px auto 80px}.ii-contact-foot{max-width:1120px;margin:0 auto;padding-top:18px;border-top:1px solid rgba(148,163,184,.15);display:flex;justify-content:space-between;color:#64748b;font-size:10px;letter-spacing:.14em}
@media(max-width:850px){.ii-nav-links{gap:10px}.ii-nav-links a{font-size:10px}.ii-nav{padding:14px 18px}.ii-price-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:620px){.ii-nav{flex-wrap:wrap;justify-content:center}.ii-wordmark{margin-right:auto}.ii-nav-links{order:3;width:100%;overflow:auto;justify-content:flex-start;padding:8px 0 2px}.ii-nav-cta{margin-left:auto}.rtv-header{padding-top:58px}.ii-hero-caption{margin-top:56px;font-size:8px}.rtv-stage-wrap{margin-top:20px;padding:0 4px}.ii-intro,.ii-services,.ii-pricing{padding:76px 22px}.ii-intro-grid,.ii-section-top,.ii-pricing-head{grid-template-columns:1fr;gap:22px}.ii-service-grid{grid-template-columns:1fr}.ii-service-grid p{min-height:0}.ii-price-grid{grid-template-columns:1fr}.ii-price-grid article h3,.ii-price-grid article p{min-height:0}.ii-contact{padding-top:80px}.ii-contact-foot{font-size:8px;gap:12px}.ai-os{padding:3%}.ai-os-top,.ai-os-footer{font-size:4px}.ai-os-main{grid-template-columns:36% 64%;gap:2%}.ai-panel{padding:2.5%}.ai-core-wrap{width:78%;left:6%}}
@media(prefers-reduced-motion:reduce){:root{scroll-behavior:auto}.rtv-stage{transition:none}.ai-core-ring,.ai-orbit-dot,.ai-network i{animation:none!important}}


/* Full-viewport original Retro TV hero: preserve the supplied TV artwork and its globe. */
.ii-nav{position:relative}
.ii-hero{height:calc(100svh - 66px);min-height:620px;max-width:none;box-sizing:border-box;padding:clamp(18px,3vh,34px) 24px 12px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;overflow:hidden}
.ii-hero .rtv-title{margin:9px 0 0;font-size:clamp(32px,5vw,64px)}
.ii-hero .rtv-subtitle{margin-top:8px}
.ii-hero .ii-primary-button{margin-top:12px}
.ii-hero .ii-hero-caption{display:none}
.ii-hero .rtv-stage-wrap{width:min(100%,1280px);max-width:1280px;flex:1;min-height:0;margin:8px auto 0;padding:0;display:flex;align-items:center;justify-content:center}
.ii-hero .rtv-stage{width:100%;max-height:100%;aspect-ratio:1200/896}
.rtv-original-screen{background:transparent!important;overflow:hidden}
.rtv-original-title{position:absolute;left:5%;top:28%;width:43%;height:44%;display:flex;align-items:center;justify-content:center;padding:2%;box-sizing:border-box;background:linear-gradient(90deg,rgba(2,5,12,.98),rgba(2,5,12,.94) 84%,rgba(2,5,12,0));color:#f8fafc;font:700 clamp(8px,2.3cqi,28px)/1.08 Inter,sans-serif;letter-spacing:-.045em;text-shadow:0 0 18px rgba(34,211,238,.28);z-index:1}
.rtv-original-screen .rtv-screen-noise{z-index:2;pointer-events:none}
.rtv-original-screen::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.16) 0 1px,transparent 1px 4px);z-index:3}
@media(max-width:620px){
 .ii-nav{position:relative}
 .ii-hero{height:calc(100svh - 104px);min-height:560px;padding:14px 12px 8px}
 .ii-hero .rtv-title{font-size:clamp(28px,8vw,42px)}
 .ii-hero .rtv-subtitle{font-size:11px;max-width:360px}
 .ii-hero .ii-primary-button{margin-top:8px;padding:10px 18px;font-size:11px}
 .ii-hero .rtv-stage-wrap{width:100%;margin-top:10px}
 .ii-hero .rtv-stage{width:100%;max-height:100%;aspect-ratio:1200/896}
 .rtv-original-title{font-size:clamp(7px,2.6cqi,15px);left:5%;width:43%}
}

/* Responsive brand treatment for the original TV hero — desktop and mobile */
.rtv-original-title{
  left:5.2%;
  top:29%;
  width:42%;
  height:42%;
  justify-content:flex-start;
  text-align:left;
  padding:0 1.5% 0 0;
  background:linear-gradient(90deg,rgba(2,5,12,.90) 0%,rgba(2,5,12,.62) 72%,rgba(2,5,12,0) 100%);
  font-size:clamp(9px,2.7cqi,34px);
  line-height:1.04;
  letter-spacing:-.055em;
  text-transform:uppercase;
}
@media(min-width:621px){
  .ii-hero{height:calc(100svh - 66px);min-height:620px}
  .ii-hero .rtv-stage-wrap{width:min(100%,1280px)}
}
@media(max-width:620px){
  .ii-hero{height:calc(100svh - 104px);min-height:560px}
  .ii-hero .rtv-stage-wrap{width:100%;padding:0 2px}
  .rtv-original-title{
    left:5%;
    top:30%;
    width:42%;
    height:40%;
    padding-right:1%;
    font-size:clamp(7px,2.9cqi,17px);
    line-height:1.02;
    letter-spacing:-.05em;
    background:linear-gradient(90deg,rgba(2,5,12,.86) 0%,rgba(2,5,12,.55) 70%,rgba(2,5,12,0) 100%);
  }
}

`