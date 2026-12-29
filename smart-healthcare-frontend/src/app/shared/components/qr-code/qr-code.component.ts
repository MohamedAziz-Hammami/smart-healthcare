import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

interface QrSpec {
  version: number;
  size: number;
  totalDataBytes: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  alignments: number[];
  remainder: number;
}

// ISO/IEC 18004 Error Correction Level M specs (Versions 1 to 10)
const QR_SPECS_M: QrSpec[] = [
  { version: 1,  size: 21, totalDataBytes: 16,  ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0,  alignments: [],           remainder: 0 },
  { version: 2,  size: 25, totalDataBytes: 28,  ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0,  alignments: [6, 18],      remainder: 7 },
  { version: 3,  size: 29, totalDataBytes: 44,  ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0,  alignments: [6, 22],      remainder: 7 },
  { version: 4,  size: 33, totalDataBytes: 64,  ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0,  alignments: [6, 26],      remainder: 7 },
  { version: 5,  size: 37, totalDataBytes: 86,  ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0,  alignments: [6, 30],      remainder: 7 },
  { version: 6,  size: 41, totalDataBytes: 108, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0,  alignments: [6, 34],      remainder: 7 },
  { version: 7,  size: 45, totalDataBytes: 124, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0,  alignments: [6, 22, 38],  remainder: 0 },
  { version: 8,  size: 49, totalDataBytes: 154, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignments: [6, 24, 42],  remainder: 0 },
  { version: 9,  size: 53, totalDataBytes: 182, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignments: [6, 26, 46],  remainder: 0 },
  { version: 10, size: 57, totalDataBytes: 216, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignments: [6, 28, 50],  remainder: 0 }
];

// Format information bits for EC Level M (00) + masks 0..7 XORed with 0x5412
const FORMAT_BITS_M = [0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0];
const VERSION_BITS_7_10 = [0x07C94, 0x085BC, 0x09A99, 0x0A4D3];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

@Component({
  selector: 'app-qr-code',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.viewBox]="'0 0 ' + viewSize + ' ' + viewSize"
         [style.width.px]="size"
         [style.height.px]="size"
         shape-rendering="crispEdges"
         role="img"
         [attr.aria-label]="label">
      <rect width="100%" height="100%" [attr.fill]="bgColor" />
      <path [attr.d]="pathData" [attr.fill]="fgColor" />
    </svg>
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; justify-content: center; line-height: 0; }
    svg { display: block; border-radius: 6px; }
  `]
})
export class QrCodeComponent implements OnChanges {
  @Input() value: string = '';
  @Input() size: number = 148;
  @Input() fgColor: string = '#172B4D';
  @Input() bgColor: string = '#FFFFFF';
  @Input() label: string = 'Code QR de vérification médicale';

  viewSize: number = 29;
  pathData: string = '';

  ngOnChanges(): void {
    this.renderQr();
  }

  private renderQr(): void {
    const text = (this.value || 'SMARTHEALTHCARE').trim();
    const bytes = new TextEncoder().encode(text);

    // Byte mode header overhead: 4 bits mode + 8/16 bits length (+4 bits terminator handled in byte padding)
    const spec = QR_SPECS_M.find(s => {
      const charCountBits = s.version <= 9 ? 8 : 16;
      const neededBytes = Math.ceil((4 + charCountBits + bytes.length * 8) / 8);
      return neededBytes <= s.totalDataBytes;
    }) || QR_SPECS_M[QR_SPECS_M.length - 1];

    const bits: number[] = [];
    const pushBits = (val: number, len: number) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };

    const charCountBits = spec.version <= 9 ? 8 : 16;
    const maxDataBytes = Math.min(bytes.length, spec.totalDataBytes - 2);
    pushBits(0b0100, 4); // Byte mode
    pushBits(maxDataBytes, charCountBits);
    for (let i = 0; i < maxDataBytes; i++) {
      pushBits(bytes[i], 8);
    }

    const capacityBits = spec.totalDataBytes * 8;
    const terminator = Math.min(4, capacityBits - bits.length);
    for (let i = 0; i < terminator; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = new Uint8Array(spec.totalDataBytes);
    for (let i = 0; i < bits.length / 8; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      dataBytes[i] = b;
    }

    let padToggle = 0;
    for (let i = bits.length / 8; i < spec.totalDataBytes; i++) {
      dataBytes[i] = padToggle === 0 ? 0xEC : 0x11;
      padToggle ^= 1;
    }

    // Split blocks & compute RS error correction
    const dataBlocks: Uint8Array[] = [];
    const ecBlocks: Uint8Array[] = [];
    let offset = 0;
    for (let i = 0; i < spec.g1Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + spec.g1Data);
      offset += spec.g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEc(blk, spec.ecPerBlock));
    }
    for (let i = 0; i < spec.g2Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + spec.g2Data);
      offset += spec.g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeEc(blk, spec.ecPerBlock));
    }

    const interleaved: number[] = [];
    const maxBlockLen = Math.max(spec.g1Data, spec.g2Data);
    for (let i = 0; i < maxBlockLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) interleaved.push(blk[i]);
      }
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (const ec of ecBlocks) {
        interleaved.push(ec[i]);
      }
    }

    const allBits: number[] = [];
    for (const byte of interleaved) {
      for (let i = 7; i >= 0; i--) allBits.push((byte >>> i) & 1);
    }
    for (let i = 0; i < spec.remainder; i++) allBits.push(0);

    const n = spec.size;
    const baseModules = Array.from({ length: n }, () => new Int8Array(n));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

    const setFunc = (r: number, c: number, dark: boolean) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
        baseModules[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r0: number, c0: number) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          const dark = dist !== 2 && dist !== 4;
          setFunc(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment patterns
    if (spec.alignments.length > 0) {
      for (const ar of spec.alignments) {
        for (const ac of spec.alignments) {
          if (isFunc[ar][ac]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              const dist = Math.max(Math.abs(dr), Math.abs(dc));
              setFunc(ar + dr, ac + dc, dist === 2 || dist === 0);
            }
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info strips
    setFunc(n - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, n - 1 - i, false);
      setFunc(n - 1 - i, 8, false);
    }

    // Version bits for V7..V10
    if (spec.version >= 7) {
      const vBits = VERSION_BITS_7_10[spec.version - 7];
      for (let i = 0; i < 18; i++) {
        const bit = ((vBits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = n - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Zigzag data placement
    let bitIdx = 0;
    let upward = true;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < n; step++) {
        const r = upward ? n - 1 - step : step;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (!isFunc[r][c] && bitIdx < allBits.length) {
            baseModules[r][c] = allBits[bitIdx++];
          }
        }
      }
      upward = !upward;
    }

    // Evaluate all 8 masks and pick the lowest penalty
    let bestMask = 0;
    let bestPenalty = Number.MAX_SAFE_INTEGER;
    let bestGrid: Int8Array[] = baseModules;

    for (let mask = 0; mask < 8; mask++) {
      const grid = baseModules.map(row => new Int8Array(row));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!isFunc[r][c] && this.maskBit(mask, r, c)) {
            grid[r][c] ^= 1;
          }
        }
      }
      this.writeFormatBits(grid, n, FORMAT_BITS_M[mask]);
      const p = this.computePenalty(grid, n);
      if (p < bestPenalty) {
        bestPenalty = p;
        bestMask = mask;
        bestGrid = grid;
      }
    }

    void bestMask;
    const quiet = 2;
    this.viewSize = n + quiet * 2;
    const parts: string[] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (bestGrid[r][c] === 1) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    this.pathData = parts.join('');
  }

  private maskBit(mask: number, r: number, c: number): boolean {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      default: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
    }
  }

  private writeFormatBits(grid: Int8Array[], n: number, fmt: number): void {
    // MSB (bit 14) -> LSB (bit 0) per ISO/IEC 18004
    const getBit = (idx: number) => (fmt >>> idx) & 1;

    // Top-left horizontal strip (bits 14..7) & vertical strip (bits 6..0)
    const tlCoords: Array<[number, number]> = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = tlCoords[i];
      grid[r][c] = getBit(14 - i);
    }

    // Bottom-left vertical (bits 14..8) & Top-right horizontal (bits 7..0)
    for (let i = 0; i < 7; i++) {
      grid[n - 1 - i][8] = getBit(14 - i);
    }
    for (let i = 0; i < 8; i++) {
      grid[8][n - 8 + i] = getBit(7 - i);
    }
  }

  private computePenalty(grid: Int8Array[], n: number): number {
    let penalty = 0;
    for (let r = 0; r < n; r++) {
      let runLen = 1;
      for (let c = 1; c < n; c++) {
        if (grid[r][c] === grid[r][c - 1]) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < n; c++) {
      let runLen = 1;
      for (let r = 1; r < n; r++) {
        if (grid[r][c] === grid[r - 1][c]) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r + 1][c] && v === grid[r][c + 1] && v === grid[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    return penalty;
  }
}
