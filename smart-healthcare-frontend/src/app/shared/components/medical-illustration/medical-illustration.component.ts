import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Clean medical SVG illustrations for hero sections, AI diagnostics, and empty states.
 */
@Component({
  selector: 'app-medical-illustration',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="med-illus" [attr.data-variant]="variant" [ngSwitch]="variant">
      <!-- Hero Medical Platform Illustration -->
      <svg *ngSwitchCase="'hero'" viewBox="0 0 520 400" fill="none" xmlns="http://www.w3.org/2000/svg" class="illus-svg">
        <defs>
          <linearGradient id="hcHeroGrad" x1="0" y1="0" x2="520" y2="400" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#E8F1FC" />
            <stop offset="100%" stop-color="#E6F7F7" />
          </linearGradient>
          <linearGradient id="hcPulseGrad" x1="80" y1="190" x2="360" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1565C0" />
            <stop offset="100%" stop-color="#00A6A6" />
          </linearGradient>
        </defs>
        <rect x="20" y="24" width="480" height="352" rx="28" fill="url(#hcHeroGrad)" />
        <circle cx="430" cy="86" r="56" fill="#1565C0" fill-opacity="0.06" class="orb-pulse-a" />
        <circle cx="96" cy="316" r="44" fill="#00A6A6" fill-opacity="0.08" class="orb-pulse-b" />

        <!-- Main Clinical Card -->
        <rect x="64" y="58" width="320" height="248" rx="18" fill="#FFFFFF" stroke="#DCE6F2" stroke-width="1.5" />
        <rect x="88" y="84" width="40" height="40" rx="12" fill="#E8F1FC" />
        <path d="M108 94v20M98 104h20" stroke="#1565C0" stroke-width="3" stroke-linecap="round" />
        <rect x="142" y="88" width="134" height="12" rx="6" fill="#172B4D" fill-opacity="0.88" />
        <rect x="142" y="108" width="90" height="8" rx="4" fill="#94A3B8" />
        <rect x="304" y="90" width="56" height="24" rx="12" fill="#ECFDF5" />
        <circle cx="316" cy="102" r="4" fill="#0F9D58" class="live-dot-pulse" />
        <rect x="325" y="99" width="24" height="6" rx="3" fill="#0F9D58" />

        <!-- ECG / Telemetry Strip -->
        <rect x="88" y="144" width="272" height="86" rx="12" fill="#F8FAFD" stroke="#E2E8F0" />
        <path d="M98 190h42l14-26 16 48 18-56 16 42 14-8h132" stroke="#E2E8F0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M98 190h42l14-26 16 48 18-56 16 42 14-8h132" stroke="url(#hcPulseGrad)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" class="ecg-trace-anim" />
        <circle cx="232" cy="190" r="6" fill="#00A6A6" class="ecg-node-ring" />
        <circle cx="232" cy="190" r="3.5" fill="#1565C0" />

        <!-- Bottom Mini Metrics -->
        <rect x="88" y="246" width="82" height="38" rx="10" fill="#F5F8FC" />
        <rect x="100" y="256" width="38" height="7" rx="3.5" fill="#1565C0" class="bar-shimmer-1" />
        <rect x="100" y="269" width="54" height="6" rx="3" fill="#CBD5E1" />

        <rect x="182" y="246" width="82" height="38" rx="10" fill="#F5F8FC" />
        <rect x="194" y="256" width="44" height="7" rx="3.5" fill="#00A6A6" class="bar-shimmer-2" />
        <rect x="194" y="269" width="52" height="6" rx="3" fill="#CBD5E1" />

        <rect x="276" y="246" width="84" height="38" rx="10" fill="#F5F8FC" />
        <rect x="288" y="256" width="34" height="7" rx="3.5" fill="#0F9D58" class="bar-shimmer-3" />
        <rect x="288" y="269" width="56" height="6" rx="3" fill="#CBD5E1" />

        <!-- Floating AI Triage Badge -->
        <g class="triage-float-group">
          <rect x="292" y="196" width="176" height="122" rx="16" fill="#FFFFFF" stroke="#DCE6F2" stroke-width="1.5" />
          <circle cx="322" cy="226" r="14" fill="#E6F7F7" />
          <path d="M322 219v14M315 226h14" stroke="#00A6A6" stroke-width="2.4" stroke-linecap="round" />
          <rect x="344" y="218" width="98" height="9" rx="4.5" fill="#172B4D" />
          <rect x="344" y="232" width="66" height="7" rx="3.5" fill="#64748B" />
          <rect x="312" y="256" width="136" height="10" rx="5" fill="#E8F1FC" />
          <rect x="312" y="256" width="108" height="10" rx="5" fill="#1565C0" class="ai-conf-bar" />
          <rect x="312" y="278" width="92" height="8" rx="4" fill="#E2E8F0" />
          <rect x="312" y="294" width="118" height="8" rx="4" fill="#E2E8F0" />
        </g>
      </svg>

      <!-- Empty State Medical Illustration -->
      <svg *ngSwitchCase="'empty'" viewBox="0 0 180 140" fill="none" xmlns="http://www.w3.org/2000/svg" class="illus-svg">
        <circle cx="90" cy="70" r="56" fill="#E8F1FC" />
        <rect x="46" y="34" width="88" height="74" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5" />
        <rect x="62" y="52" width="56" height="8" rx="4" fill="#1565C0" fill-opacity="0.2" />
        <rect x="62" y="68" width="44" height="7" rx="3.5" fill="#CBD5E1" />
        <rect x="62" y="83" width="32" height="7" rx="3.5" fill="#CBD5E1" />
        <circle cx="128" cy="96" r="18" fill="#00A6A6" />
        <path d="M128 89v14M121 96h14" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
      </svg>

      <!-- AI Clinical Assistant Emblem -->
      <svg *ngSwitchCase="'ai'" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="illus-svg">
        <circle cx="60" cy="60" r="52" fill="#E8F1FC" />
        <circle cx="60" cy="60" r="38" fill="#FFFFFF" stroke="#1565C0" stroke-width="2" stroke-opacity="0.25" />
        <path d="M36 60h11l5-13 8 26 7-18 5 5h12" stroke="#00A6A6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="90" cy="34" r="10" fill="#1565C0" />
        <path d="M90 30v8M86 34h8" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" />
      </svg>
    </div>
  `,
  styles: [`
    .med-illus {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
    }
    .med-illus[data-variant="empty"] .illus-svg {
      max-width: 150px;
    }
    .med-illus[data-variant="ai"] .illus-svg {
      max-width: 112px;
    }
    .illus-svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .ecg-trace-anim {
      stroke-dasharray: 360;
      stroke-dashoffset: 360;
      animation: hcEcgSweep 3.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    .ecg-node-ring {
      transform-box: fill-box;
      transform-origin: center;
      animation: hcNodeBeacon 2s ease-out infinite;
    }
    .live-dot-pulse {
      transform-box: fill-box;
      transform-origin: center;
      animation: hcSoftBeat 1.8s ease-in-out infinite;
    }
    .triage-float-group {
      animation: hcFloatCard 5.5s ease-in-out infinite;
    }
    .ai-conf-bar {
      transform-box: fill-box;
      transform-origin: left center;
      animation: hcConfWave 4.2s ease-in-out infinite;
    }
    .orb-pulse-a {
      transform-box: fill-box;
      transform-origin: center;
      animation: hcOrbBreath 7s ease-in-out infinite;
    }
    .orb-pulse-b {
      transform-box: fill-box;
      transform-origin: center;
      animation: hcOrbBreath 7s ease-in-out infinite 2.5s;
    }
    .bar-shimmer-1 { animation: hcBarPulse 3.6s ease-in-out infinite; }
    .bar-shimmer-2 { animation: hcBarPulse 3.6s ease-in-out infinite 0.5s; }
    .bar-shimmer-3 { animation: hcBarPulse 3.6s ease-in-out infinite 1s; }
    @keyframes hcEcgSweep {
      0% { stroke-dashoffset: 360; opacity: 0.35; }
      55% { stroke-dashoffset: 0; opacity: 1; }
      85% { stroke-dashoffset: 0; opacity: 1; }
      100% { stroke-dashoffset: -360; opacity: 0.35; }
    }
    @keyframes hcNodeBeacon {
      0% { transform: scale(0.85); opacity: 0.95; }
      60% { transform: scale(1.65); opacity: 0.25; }
      100% { transform: scale(0.85); opacity: 0.95; }
    }
    @keyframes hcSoftBeat {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.35); }
    }
    @keyframes hcFloatCard {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-7px); }
    }
    @keyframes hcConfWave {
      0%, 100% { transform: scaleX(0.88); }
      50% { transform: scaleX(1.12); }
    }
    @keyframes hcOrbBreath {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.14); opacity: 0.65; }
    }
    @keyframes hcBarPulse {
      0%, 100% { opacity: 0.78; }
      50% { opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ecg-trace-anim, .ecg-node-ring, .live-dot-pulse, .triage-float-group,
      .ai-conf-bar, .orb-pulse-a, .orb-pulse-b, .bar-shimmer-1, .bar-shimmer-2, .bar-shimmer-3 {
        animation: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  `]
})
export class MedicalIllustrationComponent {
  @Input() variant: 'hero' | 'empty' | 'ai' = 'hero';
}
