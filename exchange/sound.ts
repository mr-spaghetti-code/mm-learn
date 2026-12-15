type Voice = 'open' | 'news' | 'block' | 'buyer' | 'seller' | 'rush' | 'close'
type Clip = Voice | 'bell' | 'floor' | 'theme' | 'fill' | 'surge'
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('mm3.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, val: unknown) {
  try {
    localStorage.setItem('mm3.' + key, JSON.stringify(val))
    return true
  } catch {
    return false
  }
}
export const prefs = read('prefs', { sound: true, music: 0.34, effects: 0.7, motion: true, quality: 1 })
class Mix {
  ac?: AudioContext
  buffers = new Map<Clip, AudioBuffer>()
  music?: GainNode
  crowd?: GainNode
  effects?: GainNode
  live = false
  demo = false
  speech?: AudioBufferSourceNode
  init() {
    if (!prefs.sound) return
    if (this.ac) {
      void this.ac.resume()
      return
    }
    const ctx = (this.ac = new AudioContext())
    this.music = ctx.createGain()
    this.crowd = ctx.createGain()
    this.effects = ctx.createGain()
    for (const g of [this.music, this.crowd, this.effects]) g.connect(ctx.destination)
    this.update()
    for (const name of [
      'bell',
      'fill',
      'floor',
      'open',
      'theme',
      'surge',
      'news',
      'block',
      'seller',
      'buyer',
      'rush',
      'close',
    ] as Clip[]) {
      fetch('/audio/' + name + '.mp3')
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((b) => {
          this.buffers.set(name, b)
          if (name === 'floor' || name === 'theme') {
            const src = ctx.createBufferSource()
            src.buffer = b
            src.loop = true
            src.connect(name === 'floor' ? this.crowd! : this.music!)
            src.start()
          }
        })
        .catch(() => {})
    }
  }
  update() {
    const gain = prefs.sound && !document.hidden && !this.demo ? 1 : 0
    const t = this.ac?.currentTime ?? 0
    this.effects?.gain.setTargetAtTime(prefs.effects * gain, t, 0.03)
    this.music?.gain.setTargetAtTime(prefs.music * gain * (this.live ? 0.48 : 0.68), t, 0.2)
    this.crowd?.gain.setTargetAtTime(prefs.effects * gain * (this.live ? 0.52 : 0.3), t, 0.15)
  }
  say(name: Voice) {
    const ctx = this.ac,
      buffer = this.buffers.get(name)
    if (!ctx || !buffer || !prefs.sound || !read<boolean>('voice', true)) return
    this.speech?.stop()
    const src = (this.speech = ctx.createBufferSource()),
      g = ctx.createGain()
    src.buffer = buffer
    g.gain.value = 0.86
    src.connect(g).connect(this.effects!)
    src.start()
  }
  play(name: Clip, pan = 0, rate = 1) {
    const ctx = this.ac,
      b = this.buffers.get(name)
    if (!b || !ctx || !prefs.sound) return
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner()
    p.pan.value = pan
    s.playbackRate.value = rate
    s.buffer = b
    g.gain.value = name === 'fill' ? 0.39 : name === 'bell' ? 0.42 : 0.2
    s.connect(g).connect(p).connect(this.effects!)
    s.start()
  }
  // Filtered paper noise follows the staggered card deal in the Pit.
  private paper?: AudioBuffer
  deal(count: number) {
    const ctx = this.ac
    if (!ctx || !prefs.sound || !this.effects) return
    if (!this.paper) {
      const buf = ctx.createBuffer(1, Math.round(0.15 * ctx.sampleRate), ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.paper = buf
    }
    for (let i = 0; i < count; i++) {
      const now = ctx.currentTime + i * 0.064,
        node = ctx.createBufferSource()
      node.buffer = this.paper
      const filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(3400 + i * 140, now)
      filter.frequency.exponentialRampToValueAtTime(470, now + 0.12)
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(0.145, now + 0.009)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
      node.connect(filter).connect(gain).connect(this.effects)
      node.start(now)
    }
  }
  key(f = 600, length = 0.07, volume = 0.065) {
    const c = this.ac
    if (!c || !prefs.sound) return
    const o = c.createOscillator(),
      g = c.createGain()
    o.type = 'sine'
    o.frequency.value = f
    o.frequency.exponentialRampToValueAtTime(f * 1.47, c.currentTime + length)
    g.gain.value = volume
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length)
    o.connect(g).connect(this.effects!)
    o.start()
    o.stop(c.currentTime + length)
  }
}
export const sound = new Mix()
document.addEventListener('visibilitychange', () => sound.update())
