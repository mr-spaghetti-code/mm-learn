import * as T from 'three'

import { random } from './random'
export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function halo() {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [p, a] of [
      [0, 1],
      [0.12, 0.64],
      [0.3, 0.26],
      [0.56, 0.09],
      [1, 0],
    ])
      g.addColorStop(p, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
export const symbols = [
  'NOVA',
  'APEX',
  'VOLT',
  'LUMA',
  'KITE',
  'PNCL',
  'AXON',
  'MRDN',
  'HALO',
  'ION',
  'CNTR',
  'WAVE',
]
export function ticker() {
  return texture(4096, 128, (c) => {
    c.fillStyle = '#020817'
    c.fillRect(0, 0, 4096, 128)
    const rng = random(584)
    for (let i = 0; i < 8; i++) {
      const x = i * 512 + 8,
        pos = ![1, 2, 5, 7].includes(i)
      c.font = 'bold 56px monospace'
      c.fillStyle = '#d9eeff'
      c.fillText(symbols[i], x, 83)
      c.fillStyle = pos ? '#19ffbe' : '#ff475b'
      c.fillText((pos ? '▲' : '▼') + (rng() * 4 + 0.1).toFixed(2) + '%', x + 165, 83)
      let y = 74
      c.beginPath()
      for (let j = 0; j < 16; j++) {
        y = Math.max(20, Math.min(103, y + (rng() - 0.5) * 38 + (pos ? -2 : 2)))
        c.lineTo(x + 387 + j * 6, y)
      }
      c.strokeStyle = c.fillStyle
      c.lineWidth = 5
      c.stroke()
    }
    c.fillStyle = 'rgba(0,0,0,.26)'
    for (let y = 0; y < 128; y += 4) c.fillRect(0, y, 4096, 1.7)
  })
}
export function monitor(i: number) {
  const rng = random(832 + i * 72)
  return texture(512, 284, (c) => {
    c.fillStyle = '#061327'
    c.fillRect(0, 0, 512, 284)
    c.fillStyle = '#1c4166'
    c.fillRect(0, 0, 512, 23)
    c.font = 'bold 14px monospace'
    c.fillStyle = '#daf4ff'
    c.fillText(symbols[i] + '  /  DEPTH    ' + (rng() * 255).toFixed(2) + '       L2     ●', 6, 17)
    c.fillStyle = '#588cc2'
    for (let x = 344; x < 500; x += 16) c.fillRect(x, 8, 11, 6)
    c.fillStyle = '#25364d'
    for (let y = 40; y < 284; y += 20) c.fillRect(0, y, 512, 1)
    for (let x = 0; x < 512; x += 40) c.fillRect(x, 25, 1, 258)
    const cols = ['#36dbfa', '#fd6046', '#1af8b3', '#6a91ff', '#f9ad46']
    const rows = (x: number, n: number) => {
      for (let j = 0; j < 18; j++)
        for (let k = 0; k < n; k++) {
          c.fillStyle = k === 1 ? (j < 9 ? '#ff5364' : '#2ff2b3') : cols[Math.floor(rng() * 5)]
          c.font = 'bold 10px monospace'
          c.fillText((rng() * 132).toFixed(2), x + 44 * k, 42 + j * 14)
        }
    }
    if (i % 4 !== 1) {
      let v = 110
      c.beginPath()
      for (let j = 0; j < 75; j++) {
        const x = j * 5 + 3,
          next = Math.max(38, Math.min(215, v + (rng() - 0.51) * 53))
        c.fillStyle = next < v ? '#35ffba' : '#ff5156'
        c.fillRect(x, v, 3.5, next - v)
        c.fillRect(x + 1, v - 6, 1, next - v + 14)
        c.fillRect(x, 280, 3, -rng() * 48)
        v = next
        c.lineTo(x, v + Math.sin(j / 8) * 26)
      }
      c.strokeStyle = cols[i % 5]
      c.lineWidth = 2
      c.stroke()
      rows(382, 3)
    } else {
      rows(8, 5)
      rows(290, 5)
      for (let j = 0; j < 18; j++) {
        c.fillStyle = j < 9 ? '#de5440' : '#00d99d'
        c.fillRect(282, 35 + j * 14, -rng() * 69, 8)
      }
    }
    c.fillStyle = '#97cbff0e'
    c.fillRect(0, 0, 512, 284)
  })
}
export function deck() {
  return texture(1536, 1536, (c) => {
    c.fillStyle = '#07101e'
    c.fillRect(0, 0, 1536, 1536)
    c.translate(768, 768)
    const g = c.createRadialGradient(0, 0, 20, 0, 0, 760)
    g.addColorStop(0, '#153459')
    g.addColorStop(0.72, '#0b1d33')
    g.addColorStop(1, '#050a11')
    c.fillStyle = g
    c.fillRect(-768, -768, 1536, 1536)
    for (let i = -720; i < 760; i += 40) {
      c.fillStyle = '#26517566'
      c.fillRect(i, -768, 1.6, 1536)
      c.fillRect(-768, i, 1536, 1.6)
    }
    for (let i = 0; i < 240; i++) {
      c.fillStyle = i % 5 ? '#589ac5' : '#afeaff'
      c.fillRect(0, 690, i % 5 ? 1.4 : 3, i % 5 ? 13 : 26)
      if (i % 15 === 0) {
        c.font = '20px monospace'
        c.fillText(String(i * 1.5).padStart(3, '0'), -16, 676)
        c.fillStyle = '#50acdf50'
        c.fillRect(0, 210, 1.5, 437)
      }
      c.rotate(Math.PI / 120)
    }
    for (const r of [100, 195, 200, 340, 520, 625, 685, 724, 751]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * Math.PI)
      c.strokeStyle = r === 724 ? '#83d7ff' : '#4887ad88'
      c.lineWidth = 2
      c.stroke()
    }
  })
}
