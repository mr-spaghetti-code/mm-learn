import type { PitTable } from './pit/table'
import type { Bar, Plot } from './engine'
import { random } from './random'
import * as T from 'three'
import { deck, halo, monitor, texture, ticker } from './textures'

const tau = Math.PI * 2
const solid = (color: string, metal = 18) =>
  new T.MeshPhongMaterial({ color, shininess: metal, specular: 0x496688 })
const ink = (color: string) => new T.MeshBasicMaterial({ color })
const picture = (map: T.Texture, color = '#fff') => new T.MeshBasicMaterial({ map, color })
const plane = new T.PlaneGeometry(1, 1),
  cube = new T.BoxGeometry(1, 1, 1)
const UP = '#14ffc3',
  DOWN = '#ff4055'
const smooth = (v: number, to: number, k: number) => v + (to - v) * k
const pattern = [
  0, 2.1, 1, 4, 7.8, 6, 4.7, 1.3, 2.7, 5.8, 4.8, 8, 13.6, 12.4, 10.4, 11.9, 16, 18, 16.7, 12.9, 9.3, 12.5,
  11, 14.7, 19, 17.2, 20.5, 22,
]
type Candle = {
  body: T.Mesh
  wick: T.Mesh
  glow: T.Sprite
  beam: T.Mesh
  spec: T.Mesh
  light: T.Mesh
  mirror: T.Mesh
}

export class Floor {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(37, 1, 0.08, 115)
  renderer: T.WebGLRenderer
  motion = true
  quality = 1
  play = false
  training = false
  cardTable?: PitTable
  chart: Plot | null = null
  transition = 0
  time = 0
  last = 0
  px = 0
  py = 0
  mx = 0
  my = 0
  chartGroup = new T.Group()
  w = 0
  h = 0
  halo = halo()
  scroll = ticker()
  candles: Candle[] = []
  pointer = new T.Vector3()
  bars: Bar[] = []
  points: T.Points
  line: T.Line
  cursor: T.Sprite
  tip = document.createElement('div')
  hovering = false
  private marker: T.Mesh
  private limitLines: T.Line[] = []
  sky: T.Mesh
  flash: T.Mesh
  private shapes = new Map<T.Material, T.Matrix4[]>()
  private dummy = new T.Object3D()
  private sideColors = [UP, DOWN].map((color, i) => {
    const tex = texture(128, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 128, 100)
      g.addColorStop(0, i ? '#ffb49b' : '#c3fff6')
      g.addColorStop(0.14, i ? '#ff514c' : '#29ffcc')
      g.addColorStop(0.8, i ? '#e9112c' : '#00c58c')
      g.addColorStop(1, i ? '#ff6550' : '#15fbc0')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = '#ffffff29'
      for (let y = 0; y < 128; y += 4) c.fillRect(0, y, 128, 1)
      c.strokeStyle = '#ffffffaa'
      c.lineWidth = 4
      c.strokeRect(0, 0, 128, 128)
    })
    return {
      face: picture(tex),
      edge: picture(tex, i ? '#a71e50' : '#0083a5'),
      top: ink(i ? '#ff9482' : '#aaffed'),
      wick: ink(color),
      glow: new T.SpriteMaterial({
        color,
        map: this.halo,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      ray: new T.MeshBasicMaterial({
        map: texture(32, 128, (c) => {
          const g = c.createLinearGradient(0, 0, 0, 128)
          g.addColorStop(0, '#fff0')
          g.addColorStop(1, color)
          c.fillStyle = g
          c.fillRect(0, 0, 32, 128)
        }),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      reflect: new T.MeshBasicMaterial({
        map: this.halo,
        color,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    }
  })
  constructor(parent: HTMLElement) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    }))
    parent.appendChild(renderer.domElement)
    this.scene.background = new T.Color('#0c1d30')
    this.scene.fog = new T.FogExp2('#051023', 0.025)
    this.scene.add(new T.HemisphereLight('#e3f1ff', '#415783', 0.58))
    const sun = new T.DirectionalLight('#8ccaff', 1.45)
    sun.position.set(-5, 12, -6)
    this.scene.add(sun)
    const rim = new T.PointLight('#6bbcff', 95, 15, 2)
    rim.position.set(0, 5, 1)
    this.scene.add(rim)
    const light = new T.DirectionalLight('#ccdfff', 0.48)
    light.position.set(5, 4, 4)
    this.scene.add(light)
    const sky = new T.TextureLoader().load('/skyline.png')
    sky.colorSpace = T.SRGBColorSpace
    const bg = picture(sky, '#bbcbec')
    bg.fog = false
    this.sky = this.mesh(plane, bg, 0, -0.7, -40, 125, 42, 1)
    this.room()
    this.pit()
    this.flush()
    this.scene.add(this.chartGroup)
    this.flash = this.circle(4.32, 4.45, 1.398, '#7fd8ff')
    const rng = random(2746)
    for (let i = 0; i < pattern.length - 1; i++) {
      const o = pattern[i],
        c = pattern[i + 1]
      this.bars.push({
        o,
        c,
        h: Math.max(o, c) + rng() * 1.8 + 0.45,
        l: Math.min(o, c) - rng() * 1.95 - 0.3,
      })
      const build = (geometry: T.BufferGeometry) => {
        const m = new T.Mesh(geometry, this.sideColors[0].wick)
        this.chartGroup.add(m)
        return m
      }
      const glow = new T.Sprite(this.sideColors[0].glow)
      this.chartGroup.add(glow)
      const bar = {
        body: build(cube),
        wick: build(cube),
        glow,
        beam: build(plane),
        spec: build(cube),
        light: build(plane),
        mirror: build(plane),
      }
      bar.light.rotation.x = bar.mirror.rotation.x = -Math.PI / 2
      bar.spec.material = ink('#eaffff')
      bar.beam.renderOrder = 1
      this.candles.push(bar)
    }
    this.line = new T.Line(
      new T.BufferGeometry(),
      new T.LineDashedMaterial({
        color: '#a3faff',
        dashSize: 0.065,
        gapSize: 0.056,
        transparent: true,
        opacity: 0.58,
      }),
    )
    this.chartGroup.add(this.line)
    for (const color of [UP, DOWN]) {
      const l = new T.Line(
        new T.BufferGeometry().setFromPoints([new T.Vector3(1.83, 0, 0.32), new T.Vector3(3.79, 0, 0.32)]),
        new T.LineDashedMaterial({
          color,
          dashSize: 0.095,
          gapSize: 0.03,
          transparent: true,
          opacity: 0.8,
        }),
      )
      l.computeLineDistances()
      this.limitLines.push(l)
      this.chartGroup.add(l)
    }
    this.marker = new T.Mesh(
      cube,
      new T.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    this.chartGroup.add(this.marker)
    this.tip.className = 'candle-tip'
    this.tip.hidden = true
    parent.append(this.tip)
    this.cursor = new T.Sprite(
      new T.SpriteMaterial({
        map: this.halo,
        color: '#baffee',
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.chartGroup.add(this.cursor)
    const dots = []
    for (let i = 0; i < 1250; i++) dots.push((rng() - 0.5) * 11, rng() * 5 + 1.5, (rng() - 0.5) * 8)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
    this.points = new T.Points(
      geo,
      new T.PointsMaterial({
        color: '#82cbfa',
        map: this.halo,
        size: 0.049,
        transparent: true,
        opacity: 0.79,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.scene.add(this.points)
    window.addEventListener('pointermove', (e) => {
      this.hovering = !(e.target as HTMLElement).closest('button,.panel,.console')
      this.mx = e.clientX / innerWidth - 0.5
      this.my = e.clientY / innerHeight - 0.5
    })
    document.addEventListener('pointerleave', () => {
      this.hovering = false
    })
    document.addEventListener('visibilitychange', () => {
      this.last = 0
    })
    requestAnimationFrame(this.render)
  }
  private mesh(geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, w = 1, h = 1, d = 1) {
    const obj = new T.Mesh(geo, m)
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    this.scene.add(obj)
    return obj
  }
  private box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a = 0,
    tilt = 0,
  ) {
    const obj = this.dummy
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(tilt, a, 0, 'YXZ')
    obj.updateMatrix()
    if (!this.shapes.has(m)) this.shapes.set(m, [])
    this.shapes.get(m)!.push(obj.matrix.clone())
  }
  private flush() {
    for (const [m, boxes] of this.shapes) {
      const i = new T.InstancedMesh(cube, m, boxes.length)
      boxes.forEach((x, j) => i.setMatrixAt(j, x))
      this.scene.add(i)
    }
    this.shapes.clear()
  }
  private circle(ri: number, ro: number, y: number, color: string | T.Material) {
    const m = this.mesh(
      new T.RingGeometry(ri, ro, 144),
      typeof color === 'string' ? ink(color) : color,
      0,
      y,
      0,
    )
    m.rotation.x = -Math.PI / 2
    return m
  }
  private band(r: number, y: number, h: number, m: T.Material) {
    return this.mesh(new T.CylinderGeometry(r, r, h, 160, 1, true), m, 0, y, 0)
  }
  private glow(x: number, y: number, z: number, w: number, h: number, color: string, opacity: number) {
    const obj = new T.Sprite(
      new T.SpriteMaterial({
        map: this.halo,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity,
        transparent: true,
      }),
    )
    obj.scale.set(w, h, 1)
    obj.position.set(x, y, z)
    this.scene.add(obj)
  }
  private pit() {
    const metal = solid('#16263f'),
      black = solid('#080e18'),
      ice = ink('#8bdaff')
    this.scroll.wrapS = T.RepeatWrapping
    this.scroll.repeat.x = 3
    this.band(4.45, 0.69, 1.38, metal)
    this.band(4.5, 0.27, 0.25, black)
    this.band(4.52, 0.71, 0.59, picture(this.scroll))
    this.band(4.55, 1.07, 0.075, metal)
    this.band(4.56, 1.12, 0.035, ice)
    this.band(4.55, 0.366, 0.031, ice)
    this.band(4.5, 0.11, 0.047, ink('#287bc2'))
    this.band(4.46, 1.26, 0.18, black)
    this.band(4.51, 1.34, 0.064, metal)
    this.band(4.525, 1.38, 0.024, ice)
    this.circle(0, 4.53, 1.391, black)
    this.circle(4.01, 4.29, 1.4, metal)
    this.circle(4.15, 4.17, 1.41, ice)
    this.circle(3.96, 3.99, 1.42, '#50bffc')
    const top = this.mesh(new T.CircleGeometry(3.96, 128), picture(deck()), 0, 1.415, 0)
    top.rotation.x = -Math.PI / 2
    const dark = ink('#111f36')
    for (let i = 0; i < 128; i++) {
      const a = (i * tau) / 128,
        s = Math.sin(a),
        c = Math.cos(a)
      this.box(i % 4 ? dark : ice, 4.47 * s, 1.23, 4.47 * c, 0.132, 0.045, 0.02, a)
      this.box(black, 4.22 * s, 1.41, 4.22 * c, 0.023, 0.018, 0.29, a)
      if (i % 8 === 0) this.glow(4.52 * s, 1.15, 4.52 * c, 2.7, 0.45, '#219aff', 0.43)
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24
      this.glow(4.54 * Math.sin(a), 0.34, 4.54 * Math.cos(a), 1.8, 0.43, '#277bff', 0.4)
    }
    this.glow(0, 1.74, -1, 11, 3, '#368dff', 0.32)
  }
  private room() {
    const steel = solid('#263955'),
      dark = solid('#0a111f'),
      chair = solid('#0d1829', 7),
      trim = ink('#467ca3'),
      lit = ink('#b8eaff'),
      azure = ink('#418eda')
    const screens = Array.from({ length: 9 }, (_, i) => picture(monitor(i), '#759cc2'))
    const rng = random(48)
    this.circle(0, 23, -0.05, solid('#152539', 48))
    for (let i = 0; i < 18; i++)
      this.circle(4.7 + i * 0.57, 4.72 + i * 0.57, -0.044, i % 6 === 1 ? azure : dark)
    for (let i = 0; i < 90; i++) {
      const a = (i * tau) / 90
      this.box(dark, Math.sin(a) * 10, -0.038, Math.cos(a) * 10, 0.022, 0.018, 13, a)
    }
    const row = (r: number, n: number, base: number, phase: number, skip: number) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + phase) / n) * tau,
          c = Math.cos(a),
          s = Math.sin(a)
        if (c > skip) continue
        const w = ((tau * r) / n) * 0.93
        const part = (
          m: T.Material,
          x: number,
          y: number,
          z: number,
          width: number,
          height: number,
          depth: number,
          t = 0,
          rot = 0,
        ) =>
          this.box(
            m,
            s * (r - z) - c * x,
            base + y,
            c * (r - z) + s * x,
            width,
            height,
            depth,
            a + rot + Math.PI,
            t,
          )
        part(steel, 0, 0.69, 0, w, 1.29, 0.76)
        part(dark, 0, 1.31, 0, w + 0.045, 0.13, 1.19)
        part(trim, 0, 1.16, -0.417, w, 0.025, 0.014)
        part(i % 3 ? azure : lit, 0, 1.26, 0.6, w * 0.95, 0.019, 0.025)
        part(dark, 0, 0.7, 0.39, w * 0.9, 0.7, 0.038)
        part(azure, 0.2, 0.94, 0.42, w * 0.42, 0.017, 0.015)
        for (let j = -1; j <= 1; j++) {
          const x = j * w * 0.315
          part(dark, x, 1.78, -0.16, 0.075, 0.92, 0.09)
          const rows = r > 8.5 && r < 14 ? 2 : 1
          for (let l = 0; l < rows; l++) {
            const mw = w * 0.306,
              mh = mw * 0.563
            const y = 1.5 + mh / 2 + l * (mh + 0.047),
              z = -0.14 + Math.abs(j) * 0.087 - l * 0.04
            part(dark, x, y, z, mw + 0.034, mh + 0.032, 0.062, -0.085, -j * 0.14)
            part(
              screens[Math.floor(rng() * 9)],
              x - j * 0.006,
              y + 0.004,
              z + 0.034,
              mw - 0.02,
              mh - 0.018,
              0.004,
              -0.085,
              -j * 0.14,
            )
          }
        }
        part(dark, 0.07, 1.39, 0.395, 0.69, 0.037, 0.25)
        for (let j = 0; j < 4; j++) part(trim, 0.065, 1.413, 0.31 + j * 0.05, 0.63, 0.003, 0.012)
        part(steel, 0.59, 1.404, 0.41, 0.11, 0.06, 0.16)
        part(dark, 0, 0.49, 1.08, 0.12, 0.9, 0.12)
        part(chair, 0, 0.85, 1.08, 0.76, 0.18, 0.67)
        part(chair, 0, 1.32, 1.41, 0.72, 0.88, 0.17, -0.13)
        part(chair, 0, 1.77, 1.47, 0.47, 0.248, 0.153, -0.11)
        part(steel, 0, 1.25, 1.51, 0.08, 0.88, 0.055, -0.13)
        for (const j of [-1, 1]) part(chair, j * 0.403, 1.093, 1.12, 0.09, 0.1, 0.49)
        if (i % 3 === 0) this.glow(s * (r + 0.33), 1.75 + base, c * (r + 0.33), 3.5, 2, '#1e83ff', 0.23)
      }
    }
    row(6.54, 15, 0.16, 0.5, 0.69)
    row(9.4, 22, 0.56, 0, 0.73)
    row(12.15, 29, 0.71, 0.5, 0.67)
    row(15.1, 33, 1.01, 0, 0.45)
    for (const [r, h] of [
      [8.3, 0.5],
      [11, 0.68],
      [14.1, 0.99],
      [17, 2.4],
    ]) {
      this.circle(r, 21, h, steel)
      const wall = this.band(r, h / 2, h, solid('#0e2037'))
      wall.material.side = T.DoubleSide
      this.circle(r - 0.11, r, h, azure)
    }
    for (let i = 0; i < 42; i++) {
      const a = (tau * i) / 42,
        s = Math.sin(a),
        c = Math.cos(a)
      if (c > 0.13) continue
      const r = 19
      this.box(dark, r * s, 10.8, r * c, 0.117, 19, 0.52, a)
      this.box(steel, (r - 0.28) * s, 10.8, (r - 0.28) * c, 0.071, 19, 0.05, a)
      if (i % 4 === 0) {
        this.box(dark, r * s, 10, r * c, 0.69, 19, 1.38, a)
        this.box(trim, (r - 0.71) * s, 10, (r - 0.71) * c, 0.047, 19, 0.042, a)
      }
      this.box(lit, 18.6 * s, 3.7, 18.6 * c, 2.66, 0.043, 0.14, a)
    }
    for (const [y, h] of [
      [2.8, 1.32],
      [3.6, 0.09],
      [11, 0.12],
      [11.15, 0.046],
    ]) {
      const m = solid('#0d192b')
      m.side = T.BackSide
      this.band(18.9, y, h, m)
    }
    // The nearest workstations frame the pit.
    for (const sign of [-1, 1]) {
      const a = -sign * 0.38
      for (let j = -2; j < 3; j++) {
        const x = sign * 3.85 + Math.cos(a) * j * 1.21,
          z = 8.73 - Math.sin(a) * j * 1.21
        this.box(dark, x, 0.81, z, 1.26, 1.62, 1.3, a)
        this.box(steel, x, 1.7, z, 1.26, 0.14, 1.38, a)
        this.box(dark, x, 1.98, z, 0.12, 0.55, 0.1, a)
        for (let k = 0; k < (j * sign > 0 ? 2 : 1); k++) {
          const y = 2.29 + 0.702 * k
          this.box(dark, x, y, z, 1.198, 0.695, 0.076, a, -0.16)
          this.box(
            screens[Math.floor(rng() * 8)],
            x + 0.041 * Math.sin(a),
            y + 0.008,
            z + 0.041 * Math.cos(a),
            1.155,
            0.65,
            0.005,
            a,
            -0.16,
          )
        }
        this.box(trim, x, 1.8, z + 0.51, 0.69, 0.034, 0.22, a)
      }
      this.glow(sign * 3, 2.2, 7.96, 5, 1.9, '#2785ef', 0.18)
    }
  }
  // A fill sends an expanding ring across the physical deck.
  private waves: { obj: T.Mesh; born: number }[] = []
  pulse(qty: number) {
    if (!this.motion) return
    const mat = new T.MeshBasicMaterial({
      color: qty > 0 ? UP : DOWN,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const obj = this.circle(0.975, 1, 1.46, mat)
    this.waves.push({ obj, born: performance.now() })
  }
  private drawChart(t: number, p: number) {
    const plot = p > 0.45 ? this.chart : null
    const bars = plot?.bars ?? this.bars
    const end = bars.length - 1,
      offset = this.candles.length - bars.length
    const low = Math.min(...bars.map((b) => b.l), plot?.bid || Infinity),
      hi = Math.max(...bars.map((b) => b.h), plot?.ask || -Infinity)
    const mid = (hi + low) / 2,
      span = Math.max(plot ? 15 : 10, hi - low)
    const Y = (v: number) => 3.9 - 0.16 * p + ((v - mid) * (4.15 - 0.68 * p)) / span
    let y = 0,
      nearest = -1,
      distance = 1.25
    const t0 = t * 0.82
    this.candles.forEach((obj, i) => {
      const b = bars[i - offset]
      for (const m of Object.values(obj)) m.visible = !!b
      if (!b) return
      const x = (i - 13) * (0.265 - 0.012 * p)
      const wobble = plot ? 0 : Math.sin(t0 + i * 0.42) * 0.077
      const o = Y(b.o) + wobble,
        c = Y(b.c) + wobble + (!plot && end === i ? Math.sin(t * 1.47) * 0.102 : 0)
      const max = Math.max(o, c, Y(b.h) + wobble),
        min = Math.min(o, c, Y(b.l) + wobble)
      const z = 0.2 + 0.42 * Math.sin(i * 0.21) - 0.055 * x
      const color = this.sideColors[c >= o ? 0 : 1],
        h = Math.max(0.065, Math.abs(o - c))
      obj.body.material = [color.edge, color.edge, color.top, color.edge, color.face, color.edge]
      obj.body.scale.set(0.202, h, 0.185)
      obj.body.position.set(x, (o + c) / 2, z)
      obj.spec.scale.set(0.009, h, 0.007)
      obj.spec.position.set(x - 0.092, (o + c) / 2, z + 0.095)
      obj.wick.position.set(x, (min + max) / 2, z)
      obj.wick.scale.set(0.024, max - min, 0.024)
      obj.wick.material = color.wick
      obj.glow.material = color.glow
      obj.glow.scale.set(0.89, 0.91 + h, 1)
      obj.glow.position.set(x, (o + c) / 2, z - 0.1)
      obj.beam.material = color.ray
      obj.beam.position.set(x, (1.44 + min) / 2, z)
      obj.beam.scale.set(0.148, min - 1.44, 1)
      obj.light.material = color.reflect
      obj.light.scale.set(0.61, 1.75, 1)
      obj.light.position.set(x, 1.43, z)
      obj.mirror.material = color.reflect
      obj.mirror.scale.set(0.23, 2.77, 1)
      obj.mirror.position.set(x, 1.44, z + 1.19)
      if (this.hovering && plot && !this.training) {
        const xy = obj.body.position.clone().applyMatrix4(this.chartGroup.matrixWorld).project(this.camera)
        const diff = Math.hypot(((xy.x / 2 - this.mx) * this.w) / 17, ((xy.y / 2 + this.my) * this.h) / 65)
        if (diff < distance) {
          distance = diff
          nearest = i
        }
      }
      if (end === i - offset) {
        y = c
        this.pointer.set(x, y, z + 0.11)
      }
    })
    if (!this.line.geometry.hasAttribute('position')) {
      this.line.geometry.setFromPoints([new T.Vector3(-3.9, 0, 0.04), new T.Vector3(3.95, 0, 0.04)])
      this.line.computeLineDistances()
    }
    this.line.position.y = y
    this.cursor.position.copy(this.pointer)
    this.cursor.scale.setScalar(0.41 + Math.sin(t * 3) * 0.12)
    this.limitLines.forEach((line, i) => {
      const value = plot && (i === 0 ? plot.bid : plot.ask)
      line.visible = !!value
      if (value) line.position.y = Y(value)
    })
    this.marker.visible = nearest !== -1
    this.tip.hidden = !this.marker.visible
    if (nearest !== -1) {
      const obj = this.candles[nearest],
        b = bars[nearest - offset]
      this.marker.position.copy(obj.wick.position)
      this.marker.scale.set(0.232, Math.max(0.4, obj.wick.scale.y + 0.09), 0.223)
      const lag = end - nearest + offset
      const text =
        (lag ? lag + 's ago' : 'Now') +
        '   ' +
        (b.volume === undefined ? 'Pre-open' : b.volume + ' shares') +
        '\nHigh  $' +
        (b.h / 100).toFixed(2) +
        '   Low  $' +
        (b.l / 100).toFixed(2) +
        '\nOpen  $' +
        (b.o / 100).toFixed(2) +
        '   Last $' +
        (b.c / 100).toFixed(2)
      if (text !== this.tip.textContent) this.tip.textContent = text
      this.tip.style.left = Math.min(this.w - 240, Math.max(2, (this.mx + 0.5) * this.w - 114)) + 'px'
      this.tip.style.top = (this.my + 0.5) * this.h + 27 + 'px'
    }
  }
  render = (now: number) => {
    requestAnimationFrame(this.render)
    if (document.hidden) return
    if (document.body.classList.contains('modal-open') && now - this.last < 90) return
    if (this.last && now - this.last < (this.motion ? 14 : 40)) return
    const dt = Math.min(0.12, (now - this.last) / 1000)
    this.last = now
    const w = innerWidth,
      h = innerHeight,
      aspect = w / h
    if (w !== this.w || h !== this.h) {
      this.w = w
      this.h = h
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, Math.sqrt(2450000 / (w * h))) * this.quality,
      )
      this.renderer.setSize(w, h)
    }
    if (this.cardTable) {
      this.tip.hidden = true
      this.cardTable.draw(this.renderer, now, w, h, this.motion)
      return
    }
    this.time += dt * (this.motion ? 1 : 0)
    const t = this.time,
      k = 1 - Math.exp(-dt * 3.6)
    this.transition = smooth(this.transition, this.play ? 1 : 0, k * 1.27)
    this.px = smooth(this.px, this.motion ? this.mx : 0, k)
    this.py = smooth(this.py, this.motion ? this.my : 0, k)
    const p = this.transition,
      mobile = aspect < 0.92
    const compactLesson = this.training && (mobile || (w <= 760 && h >= 600))
    const cx = compactLesson ? 0.5 : this.training ? 0.715 : mobile ? 0.5 : 0.687 - 0.187 * p
    const cy = compactLesson ? 0.24 : this.training ? 0.485 : mobile ? 0.299 + 0.085 * p : 0.5 - 0.05 * p
    const factor = Math.max(1, (mobile ? 0.99 : 1.43) / aspect)
    this.camera.fov = (2 * Math.atan(0.319 * factor * (1 - 0.096 * p)) * 180) / Math.PI
    this.camera.position.set(
      0.64 * Math.sin(t * 0.13) + this.px * 1.52,
      6.75 + Math.cos(t * 0.24) * 0.11 + this.py * 0.59 + p * 0.56,
      15.75 + 0.24 * Math.cos(t * 0.14),
    )
    this.camera.lookAt(0, 2.69 + 0.4 * p, 0)
    this.camera.setViewOffset(w, h, (0.5 - cx) * w, (0.5 - cy) * h, w, h)
    this.camera.updateMatrixWorld()
    this.sky.position.set(-14 * (1 - p), -1.46, -40)
    this.sky.scale.set(Math.max(102, aspect * 59), 29 * factor, 1)
    this.points.rotation.y = 0.025 * t
    this.chartGroup.rotation.y = -0.13 + 0.06 * Math.sin(t * 0.27) + this.px * 0.13
    this.scroll.offset.x = t * 0.022
    const inv = this.chart?.position ?? 0
    ;(this.flash.material as T.MeshBasicMaterial).color.set(
      !this.play || !inv ? '#7fd8ff' : inv < 0 ? DOWN : UP,
    )
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const { obj, born } = this.waves[i],
        f = Math.max(0, (now - born) / 690)
      if (f >= 1 || !this.play) {
        this.scene.remove(obj)
        obj.geometry.dispose()
        ;(obj.material as T.Material).dispose()
        this.waves.splice(i, 1)
      } else {
        obj.scale.setScalar(0.25 + 3.76 * Math.sqrt(f))
        ;(obj.material as T.Material).opacity = 0.72 * (1 - f)
      }
    }
    this.drawChart(t, p)
    this.renderer.render(this.scene, this.camera)
  }
}
