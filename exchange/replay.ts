import { actions, desks, type RecordRun } from './engine'
// A compact, deterministic input log for local history and share links.
// Scores are always recomputed. The input log is not an authenticated result.
export function encode(r: RecordRun) {
  const c = r.config
  return (
    ['v1', c.desk, c.seed, ...(c.desk === 4 ? [c.vol, c.flow, c.latency] : [])].join('_') +
    '-' +
    r.orders.map(([t, a]) => t.toString(36).padStart(3, '0') + actions.indexOf(a).toString(36)).join('')
  )
}
export function decode(s: string): RecordRun {
  const [cfg, log, extra] = s.split('-')
  const [version, ...args] = cfg.split('_'),
    [desk, seed, vol, flow, latency] = args.map(Number)
  if (
    extra !== undefined ||
    version !== 'v1' ||
    !desks[desk] ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed >= 36 ** 6 ||
    !/^[0-9a-z]*$/.test(log) ||
    log.length > 24000 ||
    log.length % 4 !== 0 ||
    args.length !== (desk === 4 ? 5 : 2) ||
    (desk === 4 &&
      (![0.45, 1, 1.7].includes(vol) || ![0.14, 0.28, 0.44].includes(flow) || ![1, 3, 6].includes(latency)))
  )
    throw Error('Invalid replay')
  const orders: RecordRun['orders'] = []
  for (let i = 0; i < log.length; i += 4) {
    const a = actions[parseInt(log[i + 3], 36)],
      t = parseInt(log.slice(i, i + 3), 36)
    if (!a || t >= desks[desk].duration * 10 || t < (orders.at(-1)?.[0] ?? 0)) throw Error('Invalid order')
    orders.push([t, a])
  }
  return { v: 1, config: { desk, seed, vol, flow, latency }, orders }
}
