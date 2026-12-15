import * as T from 'three'
import { texture } from '../textures'
import { random } from '../random'

const tau = Math.PI * 2
const plane = new T.PlaneGeometry(1, 1)
const flat = (map: T.Texture) => new T.MeshBasicMaterial({ map, transparent: true })
const brass = () => new T.MeshStandardMaterial({ color: 0xdbac5d, roughness: 0.32, metalness: 0.64 })
const cardArt = new Map<number, T.CanvasTexture>()
function face(rank: number) {
  if (cardArt.has(rank)) return cardArt.get(rank)!
  const map = texture(480, 672, (c) => {
    const paper = !!rank,
      ink = paper ? '#072432' : '#efc579'
    const fade = c.createLinearGradient(24, 0, 436, 650)
    fade.addColorStop(0, paper ? '#fffbed' : '#173d43')
    fade.addColorStop(0.44, paper ? '#f8f2d9' : '#09282f')
    fade.addColorStop(1, paper ? '#c8bea1' : '#05121c')
    c.fillStyle = fade
    c.fillRect(0, 0, 480, 672)
    const rng = random(844)
    for (let i = 0; i < 45000; i++) {
      c.fillStyle = rng() > 0.5 ? '#ffffff0e' : '#0101010e'
      c.fillRect(rng() * 480, rng() * 672, 2, 2)
    }
    c.translate(240, 336)
    function outline(w: number, h: number, lw: number, r: number = 16) {
      c.lineWidth = lw
      c.beginPath()
      c.roundRect(-w / 2, -h / 2, w, h, r)
      c.stroke()
    }
    c.strokeStyle = paper ? '#998351' : '#d0a664'
    outline(448, 640, 4, 21)
    outline(432, 624, 1.6)
    c.strokeStyle = paper ? '#a5854633' : '#b7915355'
    for (let i = 0; i < 54; i++) {
      const t = (tau * i) / 54
      c.beginPath()
      c.ellipse(0, 0, 205, 80, t, 0, tau)
      c.lineWidth = 1.3
      c.stroke()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < 2; i++) {
      c.fillStyle = ink
      if (paper) {
        c.font = 'bold 60px Georgia,serif'
        c.fillText(String(rank), -164, -258)
      } else {
        for (const side of [-1, 1]) {
          c.beginPath()
          c.moveTo(side * 191, -284)
          c.lineTo(side * 191, -206)
          c.lineTo(side * 112, -284)
          c.closePath()
          c.stroke()
          c.fillRect(side * 174 - 6, -271, 12, 12)
        }
        for (let j = 0; j < 7; j++) {
          c.beginPath()
          c.moveTo(-181, -97 - j * 18)
          c.lineTo(0, -180 - j * 18)
          c.lineTo(181, -97 - j * 18)
          c.stroke()
        }
      }
      c.rotate(Math.PI)
    }
    if (paper) {
      c.fillStyle = ink
      c.font = '900 310px Georgia,serif'
      c.fillText(String(rank), 0, 22, 354)
      c.fillStyle = '#937038'
      for (const k of [-1, 1]) {
        c.fillRect(-84, k * 207, 168, 3)
        c.save()
        c.translate(0, k * 244)
        c.rotate(Math.PI / 4)
        c.fillRect(-11, -11, 22, 22)
        c.restore()
      }
    } else {
      c.save()
      c.rotate(Math.PI / 4)
      c.fillStyle = '#061e28'
      c.fillRect(-93, -93, 186, 186)
      c.strokeStyle = ink
      outline(182, 182, 4, 0)
      outline(198, 198, 2, 0)
      c.restore()
      c.fillStyle = ink
      c.transform(1, 0, -0.32, 1, 0, 0)
      ;[47, 91, 70, 34].forEach((h, i) => c.fillRect(i * 27 - 51, 40 - h, 19, h))
    }
  })
  cardArt.set(rank, map)
  return map
}
function surface() {
  return texture(2048, 1536, (c) => {
    const g = c.createRadialGradient(1024, 768, 25, 1024, 768, 993)
    g.addColorStop(0, '#146459')
    g.addColorStop(0.5, '#0a3735')
    g.addColorStop(1, '#041119')
    c.fillStyle = g
    c.fillRect(0, 0, 2048, 1536)
    const data = c.getImageData(0, 0, 2048, 1536),
      a = data.data,
      rng = random(44)
    for (let i = 0; i < a.length; i += 4) {
      const x = (rng() - 0.5) * 16
      a[i] += x
      a[i + 1] += x
      a[i + 2] += x
    }
    c.putImageData(data, 0, 0)
    c.translate(1024, 768)
    for (const [n, d] of [
      [460, 0],
      [487, 0],
      [493, 0],
      [501, 0],
      [526, 1],
      [545, 0],
      [550, 0],
    ]) {
      c.strokeStyle = '#caa56d4f'
      c.lineWidth = d ? 12 : 2
      c.setLineDash(d ? [2, 10] : [])
      c.beginPath()
      c.ellipse(0, 0, n * 1.75, n, 0, 0, tau)
      c.stroke()
    }
    c.strokeStyle = '#e5c3804a'
    c.setLineDash([9, 8])
    for (let j = -2; j <= 2; j++) {
      c.beginPath()
      c.roundRect(j * 221 - 102, -148, 204, 296, 14)
      c.stroke()
    }
    c.setLineDash([])
    for (const y of [-288, 288]) {
      c.fillStyle = '#e5c38055'
      c.fillRect(-348, y, 286, 2)
      c.fillRect(62, y, 286, 2)
      c.save()
      c.translate(0, y)
      c.rotate(Math.PI / 4)
      c.strokeStyle = '#e5c38070'
      for (let k = 0; k < 3; k++) c.strokeRect(-21 + k * 6, -21 + k * 6, 42 - k * 12, 42 - k * 12)
      c.restore()
    }
  })
}

export function drawFallback(target: HTMLElement, cards: number[]) {
  target.replaceChildren(
    ...cards.map((card) => {
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 672
      canvas.getContext('2d')!.drawImage(face(card).image, 0, 0)
      return canvas
    }),
  )
}

export class PitTable {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(38, 1, 0.1, 90)
  private cards: T.Group[] = []
  private shadows: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private labels: T.Mesh<T.ShapeGeometry, T.MeshBasicMaterial>[] = []
  private ranks = [0, 0, 0, 0, 0]
  private start = [0, 0, 0, 0, 0]
  private dealAt = 0
  private anchor?: HTMLElement

  constructor() {
    this.scene.background = new T.Color(0x030a10)
    this.scene.add(new T.HemisphereLight(0xfdffff, 0x427080, 1.75))
    const key = new T.DirectionalLight(0xffedc3, 3.6)
    key.position.set(-6, 7, 8)
    this.scene.add(key)
    const rim = new T.PointLight(0x6ffff0, 85)
    rim.position.set(5, 3, 4)
    this.scene.add(rim)
    const felt = new T.Mesh(plane, flat(surface()))
    felt.material.transparent = false
    felt.scale.set(16, 12, 1)
    this.scene.add(felt)
    for (const [r, z] of [
      [7.1, 0.09],
      [7.18, 0.08],
      [7.63, 0.09],
    ]) {
      const rail = new T.Mesh(new T.TorusGeometry(r, 0.035, 8, 112), brass())
      rail.scale.y = 0.59
      rail.position.z = z
      this.scene.add(rail)
    }
    const shade = texture(256, 256, (c) => {
      c.shadowBlur = 15
      c.shadowColor = '#000'
      c.fillStyle = '#000'
      c.beginPath()
      c.roundRect(20, 20, 216, 216, 12)
      c.fill()
    })
    const w = 1.46,
      h = 2.044
    const shape = new T.Shape()
    const radius = 0.106
    shape.moveTo(-w / 2 + radius, -h / 2)
    for (const [x, y, a] of [
      [1, -1, -1],
      [1, 1, 0],
      [-1, 1, 1],
      [-1, -1, 2],
    ]) {
      shape.absarc(
        x * (w / 2 - radius),
        y * (h / 2 - radius),
        radius,
        (a * Math.PI) / 2,
        ((a + 1) * Math.PI) / 2,
        false,
      )
    }
    shape.closePath()
    const slab = new T.ExtrudeGeometry(shape, {
      depth: 0.027,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 3,
    })
    const print = new T.ShapeGeometry(shape)
    const uv = print.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5)
    for (let j = 0; j < 5; j++) {
      const group = new T.Group(),
        edge = new T.Mesh(slab, brass())
      edge.position.z = -0.014
      const label = new T.Mesh(print, flat(face(0)))
      label.position.z = 0.03
      const back = new T.Mesh(print, flat(face(0)))
      back.position.z = -0.03
      back.rotation.y = Math.PI
      group.add(label, back, edge)
      this.scene.add(group)
      this.cards.push(group)
      this.labels.push(label)
      const shadow = new T.Mesh(plane, flat(shade))
      shadow.scale.set(w * 1.24, h * 1.25, 1)
      this.shadows.push(shadow)
      this.scene.add(shadow)
    }
    const chip = new T.CylinderGeometry(0.295, 0.295, 0.082, 32)
    const chipArt = texture(256, 256, (c) => {
      c.translate(128, 128)
      c.strokeStyle = '#fce9b1'
      c.lineWidth = 35
      c.setLineDash([18, 44])
      c.beginPath()
      c.arc(0, 0, 116, 0, tau)
      c.stroke()
      c.lineWidth = 4
      c.setLineDash([])
      for (const r of [90, 76]) {
        c.beginPath()
        c.arc(0, 0, r, 0, tau)
        c.stroke()
      }
      c.rotate(Math.PI / 4)
      c.strokeRect(-26, -26, 52, 52)
    })
    const artShape = new T.CircleGeometry(0.5, 48)
    const mats = [0x0f7167, 0xb33542, 0x1b324c].map((color) => new T.MeshStandardMaterial({ color }))
    const stamp = flat(chipArt)
    const rng = random(998)
    for (const [x, y, n, k] of [
      [-4.98, 1.31, 5, 1],
      [-4.63, 0.65, 8, 2],
      [-4.93, -0.18, 2, 0],
      [4.76, -0.72, 6, 0],
      [5.35, -0.41, 4, 1],
      [4.8, -1.42, 2, 2],
      [-3.95, 2.19, 1, 0],
      [4.61, 1.88, 1, 1],
    ]) {
      for (let j = 0; j < n; j++) {
        const piece = new T.Mesh(chip, mats[k])
        piece.rotation.x = Math.PI / 2
        piece.position.set(x + 0.023 * rng(), y + 0.023 * rng(), 0.05 + 0.09 * j)
        this.scene.add(piece)
        if (j === n - 1) {
          const art = new T.Mesh(artShape, stamp)
          art.scale.setScalar(0.565)
          art.rotation.z = rng() * tau
          art.position.copy(piece.position)
          art.position.z += 0.044
          this.scene.add(art)
        }
      }
    }
  }
  place(anchor: HTMLElement, ranks: number[], fresh: boolean) {
    this.anchor = anchor
    const now = performance.now()
    if (fresh) this.dealAt = now
    this.ranks = ranks.map((r, i) => {
      if (fresh || r !== this.ranks[i]) {
        this.start[i] = now + (fresh ? i * 64 : 0)
        this.labels[i].material.map = face(r)
      }
      return r
    })
  }
  draw(renderer: T.WebGLRenderer, now: number, w: number, h: number, motion: boolean) {
    const box = this.anchor?.getBoundingClientRect()
    if (!box || !box.width) return
    const scale = Math.min(box.width / 8.68, box.height / 2.53)
    this.camera.position.set(0, -4, 15)
    this.camera.lookAt(0, 0, 0)
    this.camera.fov = (Math.atan(h / (2 * scale * this.camera.position.length())) * 360) / Math.PI
    this.camera.setViewOffset(w, h, w / 2 - box.x - box.width / 2, h / 2 - box.y - box.height / 2, w, h)
    this.camera.updateProjectionMatrix()
    for (let i = 0; i < 5; i++) {
      const group = this.cards[i],
        s = this.shadows[i]
      const progress = motion ? Math.min(1, Math.max(0, (now - this.start[i]) / 460)) : 1
      const t = progress * progress * (3 - 2 * progress)
      const flip = Math.sin(Math.PI * t)
      const deal = this.start[i] - this.dealAt <= 258
      const travel = deal ? 1 - t : 0
      const x = (i - 2) * 1.72
      group.position.set(x * (1 - travel) + travel * 4, travel * 4.8, 0.067 + flip * 0.91 + travel * 0.24)
      group.rotation.set(0, this.ranks[i] ? Math.PI * (1 - t) : Math.PI, travel * 0.5)
      group.visible = progress > 0
      s.position.set(group.position.x + 0.04 + flip * 0.12, group.position.y - 0.08 - flip * 0.16, 0.008)
      s.material.opacity = progress * (0.74 - 0.49 * flip)
    }
    renderer.render(this.scene, this.camera)
  }
}
