import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

interface QrSpec {
  version: number; size: number; totalDataBytes: number; ecPerBlock: number;
  g1Blocks: number; g1Data: number; g2Blocks: number; g2Data: number; alignments: number[]; remainder: number;
}
const QR_SPECS_M: QrSpec[] = [
  { version: 1, size: 21, totalDataBytes: 16, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, alignments: [], remainder: 0 },
  { version: 2, size: 25, totalDataBytes: 28, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, alignments: [6, 18], remainder: 7 },
  { version: 3, size: 29, totalDataBytes: 44, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, alignments: [6, 22], remainder: 7 },
  { version: 4, size: 33, totalDataBytes: 64, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, alignments: [6, 26], remainder: 7 },
  { version: 5, size: 37, totalDataBytes: 86, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, alignments: [6, 30], remainder: 7 },
  { version: 6, size: 41, totalDataBytes: 108, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, alignments: [6, 34], remainder: 7 },
  { version: 7, size: 45, totalDataBytes: 124, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, alignments: [6, 22, 38], remainder: 0 },
  { version: 8, size: 49, totalDataBytes: 154, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignments: [6, 24, 42], remainder: 0 },
  { version: 9, size: 53, totalDataBytes: 182, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignments: [6, 26, 46], remainder: 0 },
  { version: 10, size: 57, totalDataBytes: 216, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignments: [6, 28, 50], remainder: 0 }
];
const FORMAT_BITS_M = [0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0];
const VERSION_BITS_7_10 = [0x07C94, 0x085BC, 0x09A99, 0x0A4D3];
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function gfMul(a: number, b: number): number { return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
function rsGen(deg: number): Uint8Array {
  let p = new Uint8Array([1]);
  for (let i = 0; i < deg; i++) {
    const nxt = new Uint8Array(p.length + 1);
    for (let j = 0; j < p.length; j++) { nxt[j] ^= p[j]; nxt[j + 1] ^= gfMul(p[j], GF_EXP[i]); }
    p = nxt;
  }
  return p;
}
function rsEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGen(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const c = res[i];
    if (c !== 0) for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], c);
  }
  return res.slice(data.length);
}

@Component({
  selector: 'app-qr-code',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.viewBox]="'0 0 ' + viewSize + ' ' + viewSize" [style.width.px]="size" [style.height.px]="size" shape-rendering="crispEdges">
      <rect width="100%" height="100%" [attr.fill]="bgColor" />
      <path [attr.d]="pathData" [attr.fill]="fgColor" />
    </svg>
  `,
  styles: [`:host{display:inline-flex;align-items:center;justify-content:center;line-height:0}svg{display:block;border-radius:8px}`]
})
export class QrCodeComponent implements OnChanges {
  @Input() value = '';
  @Input() size = 148;
  @Input() fgColor = '#0F172A';
  @Input() bgColor = '#FFFFFF';
  viewSize = 29;
  pathData = '';

  ngOnChanges(): void {
    const text = (this.value || 'SMARTHEALTHCARE').trim();
    const bytes = new TextEncoder().encode(text);
    const spec = QR_SPECS_M.find(s => Math.ceil((4 + (s.version <= 9 ? 8 : 16) + bytes.length * 8) / 8) <= s.totalDataBytes) || QR_SPECS_M[QR_SPECS_M.length - 1];
    const bits: number[] = [];
    const push = (v: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    const maxBytes = Math.min(bytes.length, spec.totalDataBytes - 2);
    push(0b0100, 4);
    push(maxBytes, spec.version <= 9 ? 8 : 16);
    for (let i = 0; i < maxBytes; i++) push(bytes[i], 8);
    const cap = spec.totalDataBytes * 8;
    for (let i = 0; i < Math.min(4, cap - bits.length); i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const dataBytes = new Uint8Array(spec.totalDataBytes);
    for (let i = 0; i < bits.length / 8; i++) { let b = 0; for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k]; dataBytes[i] = b; }
    for (let i = bits.length / 8, t = 0; i < spec.totalDataBytes; i++, t ^= 1) dataBytes[i] = t === 0 ? 0xEC : 0x11;
    const dataBlocks: Uint8Array[] = [], ecBlocks: Uint8Array[] = [];
    let off = 0;
    for (let i = 0; i < spec.g1Blocks; i++) { const b = dataBytes.slice(off, off + spec.g1Data); off += spec.g1Data; dataBlocks.push(b); ecBlocks.push(rsEc(b, spec.ecPerBlock)); }
    for (let i = 0; i < spec.g2Blocks; i++) { const b = dataBytes.slice(off, off + spec.g2Data); off += spec.g2Data; dataBlocks.push(b); ecBlocks.push(rsEc(b, spec.ecPerBlock)); }
    const inter: number[] = [];
    for (let i = 0; i < Math.max(spec.g1Data, spec.g2Data); i++) for (const b of dataBlocks) if (i < b.length) inter.push(b[i]);
    for (let i = 0; i < spec.ecPerBlock; i++) for (const e of ecBlocks) inter.push(e[i]);
    const allBits: number[] = [];
    for (const byte of inter) for (let i = 7; i >= 0; i--) allBits.push((byte >>> i) & 1);
    for (let i = 0; i < spec.remainder; i++) allBits.push(0);
    const n = spec.size;
    const base = Array.from({ length: n }, () => new Int8Array(n));
    const func = Array.from({ length: n }, () => new Uint8Array(n));
    const sf = (r: number, c: number, d: boolean) => { if (r >= 0 && r < n && c >= 0 && c < n) { base[r][c] = d ? 1 : 0; func[r][c] = 1; } };
    const finder = (r0: number, c0: number) => {
      for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        sf(r0 + dr, c0 + dc, dist !== 2 && dist !== 4);
      }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (const ar of spec.alignments) for (const ac of spec.alignments) {
      if (func[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) sf(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
    for (let i = 8; i < n - 8; i++) { sf(6, i, i % 2 === 0); sf(i, 6, i % 2 === 0); }
    sf(n - 8, 8, true);
    for (let i = 0; i < 9; i++) if (i !== 6) { sf(8, i, false); sf(i, 8, false); }
    for (let i = 0; i < 8; i++) { sf(8, n - 1 - i, false); sf(n - 1 - i, 8, false); }
    if (spec.version >= 7) {
      const vb = VERSION_BITS_7_10[spec.version - 7];
      for (let i = 0; i < 18; i++) { const bit = ((vb >>> i) & 1) === 1; sf(Math.floor(i / 3), n - 11 + (i % 3), bit); sf(n - 11 + (i % 3), Math.floor(i / 3), bit); }
    }
    let bIdx = 0, up = true;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < n; step++) {
        const r = up ? n - 1 - step : step;
        for (let lr = 0; lr < 2; lr++) { const c = right - lr; if (!func[r][c] && bIdx < allBits.length) base[r][c] = allBits[bIdx++]; }
      }
      up = !up;
    }
    const grid = base.map(r => new Int8Array(r));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!func[r][c] && (r + c) % 2 === 0) grid[r][c] ^= 1;
    const fmt = FORMAT_BITS_M[0];
    const coords = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    for (let i = 0; i < 15; i++) grid[coords[i][0]][coords[i][1]] = (fmt >>> (14 - i)) & 1;
    for (let i = 0; i < 7; i++) grid[n - 1 - i][8] = (fmt >>> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) grid[8][n - 8 + i] = (fmt >>> (7 - i)) & 1;
    const quiet = 2;
    this.viewSize = n + quiet * 2;
    const parts: string[] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c] === 1) parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
    this.pathData = parts.join('');
  }
}
