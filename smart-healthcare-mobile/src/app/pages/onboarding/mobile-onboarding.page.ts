import { Component, ElementRef, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthSessionService } from '../../core/auth-session.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-mobile-onboarding',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="ob-shell">
      <!-- LUMINOUS TOP STAGE WITH FLOATING WHITE SHEET BELOW -->
      <div class="ob-stage" [ngClass]="'stage-' + activeSlide">
        <header class="ob-top">
          <div class="ob-brand">
            <div class="ob-logo"><app-icon name="heart-pulse" [size]="19"></app-icon></div>
            <span>SmartHealthCare</span>
          </div>
          <button type="button" class="ob-skip" (click)="goLogin()">
            <span>{{ activeSlide === 2 ? 'Connexion' : 'Passer' }}</span>
          </button>
        </header>

        <div class="ob-track" #track (scroll)="onTrackScroll()">
          <!-- SLIDE 1 -->
          <section class="ob-slide">
            <div class="ob-hero-card">
              <div class="ob-hc-top">
                <span class="ob-chip-soft">Pilulier Chronobiologique</span>
                <span class="ob-badge-ok">96% Observance</span>
              </div>
              <div class="ob-ring-row">
                <div class="ob-ring-wrap">
                  <svg viewBox="0 0 84 84" class="ob-ring-svg">
                    <circle cx="42" cy="42" r="34" class="ob-r-bg"></circle>
                    <circle cx="42" cy="42" r="34" class="ob-r-fg"></circle>
                  </svg>
                  <div class="ob-r-val"><strong>3/4</strong><span>Pris</span></div>
                </div>
                <div class="ob-med-list">
                  <div class="ob-med-item ok">
                    <app-icon name="check-circle" [size]="17"></app-icon>
                    <div><strong>Amoxicilline 1g</strong><small>Matin · 08:00</small></div>
                  </div>
                  <div class="ob-med-item next">
                    <app-icon name="bell" [size]="17"></app-icon>
                    <div><strong>Doliprane 1000</strong><small>Soir · Rappel e-mail</small></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- SLIDE 2 -->
          <section class="ob-slide">
            <div class="ob-hero-card">
              <div class="ob-hc-top">
                <span class="ob-chip-soft teal">Copilote IA &amp; Vidéo HD</span>
                <span class="ob-badge-teal">Direct WebRTC</span>
              </div>
              <div class="ob-two-cards">
                <div class="ob-mini-tile blue">
                  <app-icon name="activity" [size]="22"></app-icon>
                  <strong>Carte Anatomique</strong>
                  <span>Zones Face &amp; Dos</span>
                </div>
                <div class="ob-mini-tile teal">
                  <app-icon name="video" [size]="22"></app-icon>
                  <strong>Appel Messenger</strong>
                  <span>Vidéo HD sécurisée</span>
                </div>
              </div>
              <div class="ob-prog">
                <div class="ob-prog-lbl"><span>Orientation IA : Cardiologie</span><strong>94%</strong></div>
                <div class="ob-prog-bar"><div class="ob-prog-fill"></div></div>
              </div>
            </div>
          </section>

          <!-- SLIDE 3 -->
          <section class="ob-slide">
            <div class="ob-hero-card wallet">
              <div class="ob-hc-top">
                <span class="ob-chip-soft">Passeport Santé Digital</span>
                <span class="ob-badge-gold">SH-ID · Actif</span>
              </div>
              <div class="ob-wallet-row">
                <div class="ob-qr-box"><app-icon name="qr-code" [size]="42"></app-icon></div>
                <div class="ob-wallet-txt">
                  <div><strong>Ordonnances QR signées</strong><span>Vérifiables en pharmacie</span></div>
                  <div><strong>Patient &amp; Médecin unifiés</strong><span>Synchronisation Cloud 24h/24</span></div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div class="ob-dots">
          <button type="button" *ngFor="let i of [0,1,2]" [class.active]="activeSlide === i" (click)="goToSlide(i)" [attr.aria-label]="'Slide ' + (i+1)"></button>
        </div>
      </div>

      <!-- CRISP WHITE EDITORIAL BOTTOM SHEET -->
      <div class="ob-sheet">
        <div class="ob-sheet-copy">
          <span class="ob-kicker">{{ slideMeta[activeSlide].kicker }}</span>
          <h1>{{ slideMeta[activeSlide].title }}</h1>
          <p>{{ slideMeta[activeSlide].desc }}</p>
        </div>

        <div class="ob-sheet-actions">
          <button *ngIf="activeSlide < 2" type="button" class="m-btn m-btn-primary ob-full" (click)="nextSlide()">
            <span>Continuer</span>
            <app-icon name="arrow-right" [size]="18"></app-icon>
          </button>

          <ng-container *ngIf="activeSlide === 2">
            <button type="button" class="m-btn m-btn-primary ob-full" (click)="goLogin()">
              <span>Se connecter ou créer un compte</span>
              <app-icon name="arrow-right" [size]="18"></app-icon>
            </button>
            <button type="button" class="m-btn m-btn-outline ob-full" (click)="goVerify()">
              <app-icon name="qr-code" [size]="17"></app-icon>
              <span>Scanner un QR en pharmacie</span>
            </button>
          </ng-container>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .ob-shell{height:100%;display:flex;flex-direction:column;background:#FFFFFF;overflow:hidden}
    .ob-stage{
      flex:1.15;display:flex;flex-direction:column;justify-content:space-between;
      background:linear-gradient(155deg,#EEF2FF 0%,#E0E7FF 48%,#CCFBF1 100%);
      padding-bottom:16px;transition:background .45s ease;
    }
    .ob-stage.stage-1{background:linear-gradient(155deg,#ECFEFF 0%,#CFFAFE 45%,#E0E7FF 100%)}
    .ob-stage.stage-2{background:linear-gradient(155deg,#F5F3FF 0%,#E0E7FF 52%,#ECFDF5 100%)}

    .ob-top{display:flex;align-items:center;justify-content:space-between;padding:calc(16px + env(safe-area-inset-top,0px)) 20px 6px}
    .ob-brand{display:flex;align-items:center;gap:9px;font-size:15.5px;font-weight:800;color:#0F172A}
    .ob-logo{width:36px;height:36px;border-radius:12px;background:linear-gradient(135deg,#4F46E5,#0EA5E9);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px -4px rgba(79,70,229,.4)}
    .ob-skip{border:none;background:rgba(255,255,255,.78);backdrop-filter:blur(8px);padding:7px 14px;border-radius:999px;font-size:12.5px;font-weight:700;color:#334155;cursor:pointer}

    .ob-track{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none}
    .ob-track::-webkit-scrollbar{display:none}
    .ob-slide{flex:0 0 100%;width:100%;scroll-snap-align:start;display:flex;align-items:center;justify-content:center;padding:8px 20px}

    .ob-hero-card{
      width:100%;max-width:390px;padding:18px;border-radius:26px;
      background:rgba(255,255,255,.92);backdrop-filter:blur(16px);
      box-shadow:0 22px 44px -14px rgba(79,70,229,.22);display:flex;flex-direction:column;gap:14px;
    }
    .ob-hc-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ob-chip-soft{font-size:11px;font-weight:800;color:#4F46E5;background:#EEF2FF;padding:5px 10px;border-radius:999px}
    .ob-chip-soft.teal{color:#0F766E;background:#CCFBF1}
    .ob-badge-ok{font-size:11px;font-weight:800;color:#047857;background:#ECFDF5;padding:4px 10px;border-radius:999px}
    .ob-badge-teal{font-size:11px;font-weight:800;color:#0369A1;background:#E0F2FE;padding:4px 10px;border-radius:999px}
    .ob-badge-gold{font-size:11px;font-weight:800;color:#B45309;background:#FFFBEB;padding:4px 10px;border-radius:999px}

    .ob-ring-row{display:flex;align-items:center;gap:14px}
    .ob-ring-wrap{position:relative;width:82px;height:82px;flex-shrink:0}
    .ob-ring-svg{width:82px;height:82px;transform:rotate(-90deg)}
    .ob-r-bg{fill:none;stroke:#EEF2FF;stroke-width:8}
    .ob-r-fg{fill:none;stroke:#4F46E5;stroke-width:8;stroke-linecap:round;stroke-dasharray:213.6;stroke-dashoffset:22}
    .ob-r-val{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .ob-r-val strong{font-size:18px;font-weight:800;color:#0F172A}
    .ob-r-val span{font-size:10px;color:#64748B;font-weight:700}

    .ob-med-list{flex:1;display:flex;flex-direction:column;gap:8px}
    .ob-med-item{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:15px;background:#F8FAFC}
    .ob-med-item.ok{background:#ECFDF5;color:#047857}
    .ob-med-item.next{background:#FFFBEB;color:#B45309}
    .ob-med-item strong{display:block;font-size:12.5px;color:#0F172A}
    .ob-med-item small{display:block;font-size:11px;color:#64748B}

    .ob-two-cards{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ob-mini-tile{padding:13px;border-radius:18px;display:flex;flex-direction:column;gap:5px}
    .ob-mini-tile.blue{background:#EEF2FF;color:#4338CA}
    .ob-mini-tile.teal{background:#F0FDFA;color:#0F766E}
    .ob-mini-tile strong{font-size:13px;color:#0F172A}
    .ob-mini-tile span{font-size:11px;color:#64748B}

    .ob-prog{padding:10px 12px;border-radius:14px;background:#F8FAFC}
    .ob-prog-lbl{display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:6px;color:#334155}
    .ob-prog-bar{height:7px;border-radius:999px;background:#E2E8F0;overflow:hidden}
    .ob-prog-fill{width:94%;height:100%;border-radius:999px;background:linear-gradient(90deg,#4F46E5,#0EA5E9)}

    .ob-wallet-row{display:flex;align-items:center;gap:13px}
    .ob-qr-box{width:66px;height:66px;border-radius:18px;background:#EEF2FF;color:#4F46E5;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .ob-wallet-txt{display:flex;flex-direction:column;gap:8px}
    .ob-wallet-txt strong{display:block;font-size:13px;color:#0F172A}
    .ob-wallet-txt span{font-size:11.5px;color:#64748B}

    .ob-dots{display:flex;justify-content:center;gap:7px}
    .ob-dots button{width:8px;height:8px;border-radius:999px;border:none;padding:0;background:rgba(79,70,229,.25);cursor:pointer;transition:all .22s ease}
    .ob-dots button.active{width:26px;background:#4F46E5}

    .ob-sheet{
      background:#FFFFFF;border-radius:32px 32px 0 0;margin-top:-12px;
      padding:24px 22px calc(26px + env(safe-area-inset-bottom,0px));
      display:flex;flex-direction:column;justify-content:space-between;gap:18px;
      box-shadow:0 -10px 30px rgba(15,23,42,.06);
    }
    .ob-kicker{display:block;font-size:11px;font-weight:800;letter-spacing:.12em;color:#4F46E5;margin-bottom:6px}
    .ob-sheet-copy h1{margin:0 0 8px;font-size:24px;font-weight:800;line-height:1.18;letter-spacing:-.02em;color:#0F172A}
    .ob-sheet-copy p{margin:0;font-size:13.5px;line-height:1.55;color:#64748B}
    .ob-sheet-actions{display:flex;flex-direction:column;gap:9px}
    .ob-full{width:100%;min-height:52px;border-radius:18px;font-size:14.5px}
  `]
})
export class MobileOnboardingPage implements OnInit {
  @ViewChild('track') trackRef?: ElementRef<HTMLDivElement>;
  activeSlide = 0;

  readonly slideMeta = [
    {
      kicker: 'PILULIER INTELLIGENT',
      title: 'Ne manquez plus aucune prise de médicament',
      desc: 'Vos ordonnances se transforment automatiquement en timeline Matin, Midi, Soir et Nuit avec rappels e-mail.'
    },
    {
      kicker: 'COPILOTE IA & TÉLÉMÉDECINE',
      title: 'Analysez vos symptômes et appelez en vidéo HD',
      desc: 'Touchez la carte corporelle interactive pour obtenir un pré-diagnostic et consulter votre médecin en direct.'
    },
    {
      kicker: 'PASSEPORT SANTÉ & CLOUD',
      title: 'Votre dossier médical chiffré, partout avec vous',
      desc: 'Ordonnances QR vérifiables en pharmacie, Passeport d’urgence Wallet et suivi Patient/Médecin 100 % Cloud.'
    }
  ];

  constructor(private router: Router, private session: AuthSessionService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const u = this.session.current;
    if (u?.token) {
      if (u.role === 'PATIENT') this.router.navigate(['/patient']);
      else if (u.role === 'MEDECIN') this.router.navigate(['/medecin']);
    }
  }

  onTrackScroll(): void {
    const el = this.trackRef?.nativeElement;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== this.activeSlide && idx >= 0 && idx <= 2) {
      this.activeSlide = idx;
      this.cdr.detectChanges();
    }
  }

  goToSlide(idx: number): void {
    const el = this.trackRef?.nativeElement;
    this.activeSlide = idx;
    if (el) el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  }

  nextSlide(): void {
    this.goToSlide(Math.min(2, this.activeSlide + 1));
  }

  goLogin(): void {
    if (typeof localStorage !== 'undefined') localStorage.setItem('sh_onboarding_seen', '1');
    this.router.navigate(['/login']);
  }

  goVerify(): void {
    if (typeof localStorage !== 'undefined') localStorage.setItem('sh_onboarding_seen', '1');
    this.router.navigate(['/verify']);
  }
}
