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
      <!-- AMBIENT AURORA MESH -->
      <div class="ob-aurora a1" [ngClass]="'s-' + activeSlide"></div>
      <div class="ob-aurora a2" [ngClass]="'s-' + activeSlide"></div>

      <!-- TOP BAR -->
      <header class="ob-top">
        <div class="ob-brand">
          <div class="ob-logo"><app-icon name="heart-pulse" [size]="20"></app-icon></div>
          <div>
            <strong>SmartHealthCare</strong>
            <span>BIOMETRIC CLOUD EDITION</span>
          </div>
        </div>
        <button type="button" class="ob-skip" (click)="goLogin()">
          <span>{{ activeSlide === 2 ? 'Connexion' : 'Passer' }}</span>
          <app-icon name="chevron-right" [size]="15"></app-icon>
        </button>
      </header>

      <!-- ECG PULSE LINE WATERMARK -->
      <svg viewBox="0 0 360 46" class="ob-ecg" preserveAspectRatio="none">
        <path d="M0 24 L68 24 L82 14 L92 34 L106 5 L120 41 L132 24 L210 24 L224 14 L234 34 L246 8 L258 38 L270 24 L360 24" class="ob-ecg-path"></path>
      </svg>

      <!-- HORIZONTAL SWIPEABLE 3-SLIDE TRACK -->
      <div class="ob-track" #track (scroll)="onTrackScroll()">
        <!-- SLIDE 1: CHRONOBIOLOGY PILL TRACKER -->
        <section class="ob-slide">
          <div class="ob-card">
            <div class="ob-card-head">
              <span class="ob-tag"><span class="ob-live-dot"></span> PILULIER CHRONOBIOLOGIQUE</span>
              <span class="ob-chip-ok">96% Observance</span>
            </div>

            <div class="ob-hero-metric">
              <div class="ob-ring-box">
                <svg viewBox="0 0 92 92" class="ob-ring-svg">
                  <defs>
                    <linearGradient id="obMintGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="#00E5C0" />
                      <stop offset="100%" stop-color="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <circle cx="46" cy="46" r="38" class="ob-ring-bg"></circle>
                  <circle cx="46" cy="46" r="38" class="ob-ring-fg"></circle>
                </svg>
                <div class="ob-ring-txt">
                  <strong>3/4</strong>
                  <span>Prises</span>
                </div>
              </div>
              <div class="ob-dose-stack">
                <div class="ob-dose-row taken">
                  <span class="ob-bar ok"></span>
                  <div><strong>Amoxicilline 1g</strong><small>Matin · Après repas</small></div>
                  <app-icon name="check-circle" [size]="16"></app-icon>
                </div>
                <div class="ob-dose-row next">
                  <span class="ob-bar warn"></span>
                  <div><strong>Doliprane 1000</strong><small>Soir · Alerte E-mail HTML</small></div>
                  <app-icon name="bell" [size]="16"></app-icon>
                </div>
              </div>
            </div>

            <div class="ob-card-foot">
              <span><app-icon name="zap" [size]="13"></app-icon> Série 12 jours</span>
              <span><app-icon name="refresh" [size]="13"></app-icon> Renouvellement 1-clic</span>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-step-lbl">01 / 03 · SUIVI THÉRAPEUTIQUE</span>
            <h1>Votre traitement piloté avec précision</h1>
            <p>Chaque ordonnance signée crée automatiquement votre planning Matin, Midi, Soir et Nuit avec rappels e-mail et renouvellement direct.</p>
          </div>
        </section>

        <!-- SLIDE 2: AI BODY SCANNER & HD TELECONSULT -->
        <section class="ob-slide">
          <div class="ob-card">
            <div class="ob-card-head">
              <span class="ob-tag"><span class="ob-live-dot cyan"></span> COPILOTE IA &amp; VIDÉO MESSENGER</span>
              <span class="ob-chip-cyan">WebRTC HD</span>
            </div>

            <div class="ob-bento-2">
              <div class="ob-mini-glass">
                <div class="ob-mg-ic"><app-icon name="activity" [size]="20"></app-icon></div>
                <strong>Carte Anatomique</strong>
                <span>Zones Face &amp; Dos interactives</span>
              </div>
              <div class="ob-mini-glass teal">
                <div class="ob-mg-ic"><app-icon name="video" [size]="20"></app-icon></div>
                <strong>Appel Messenger</strong>
                <span>Sonnerie live &amp; bascule caméra</span>
              </div>
            </div>

            <div class="ob-ai-meter">
              <div class="ob-ai-row">
                <span>Triage IA · Orientation Cardiologie</span>
                <strong>94%</strong>
              </div>
              <div class="ob-track-bar"><div class="ob-track-fill"></div></div>
            </div>

            <div class="ob-card-foot">
              <span><app-icon name="message-square" [size]="13"></app-icon> Chat STOMP &amp; PDF</span>
              <span><app-icon name="brain-circuit" [size]="13"></app-icon> Notes SOAP Médecin</span>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-step-lbl">02 / 03 · COPILOTE &amp; TÉLÉMÉDECINE</span>
            <h1>Analysez vos symptômes et consultez en HD</h1>
            <p>Explorez la silhouette anatomique IA, partagez votre pré-diagnostic lors de la prise de RDV et appelez votre médecin en direct.</p>
          </div>
        </section>

        <!-- SLIDE 3: CRYPTO HEALTH PASSPORT & CLOUD SYNC -->
        <section class="ob-slide">
          <div class="ob-card wallet">
            <div class="ob-holo-bar"></div>
            <div class="ob-card-head">
              <span class="ob-tag"><span class="ob-live-dot gold"></span> PASSEPORT SANTÉ HMAC</span>
              <span class="ob-chip-gold">SH-ID · CLOUD</span>
            </div>

            <div class="ob-wallet-row">
              <div class="ob-qr-tile"><app-icon name="qr-code" [size]="42"></app-icon></div>
              <div class="ob-wallet-meta">
                <div><strong>Ordonnances QR (SH-RX)</strong><span>Authentification pharmacie instantanée</span></div>
                <div><strong>Portail Patient &amp; Médecin</strong><span>Base Cloud partagée 24h/24</span></div>
              </div>
            </div>

            <div class="ob-card-foot">
              <span><app-icon name="shield-check" [size]="13"></app-icon> Sceau cryptographique</span>
              <span><app-icon name="award" [size]="13"></app-icon> Diplômes vérifiés IA</span>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-step-lbl">03 / 03 · CONFIANCE &amp; MOBILITÉ CLOUD</span>
            <h1>L’écosystème médical complet dans votre poche</h1>
            <p>Passeport d’urgence Wallet, ordonnances QR infalsifiables, planning praticien et base Cloud synchronisée sans dépendre d’un PC.</p>
          </div>
        </section>
      </div>

      <!-- FOOTER DOCK -->
      <footer class="ob-dock">
        <div class="ob-dots">
          <button type="button" *ngFor="let i of [0, 1, 2]" class="ob-dot" [class.active]="activeSlide === i" (click)="goToSlide(i)" [attr.aria-label]="'Slide ' + (i + 1)"></button>
        </div>

        <button *ngIf="activeSlide < 2" type="button" class="ob-cta" (click)="nextSlide()">
          <span>Découvrir la suite</span>
          <app-icon name="arrow-right" [size]="18"></app-icon>
        </button>

        <div *ngIf="activeSlide === 2" class="ob-final-btns">
          <button type="button" class="ob-cta glow" (click)="goLogin()">
            <span>Commencer maintenant</span>
            <app-icon name="arrow-right" [size]="18"></app-icon>
          </button>
          <button type="button" class="ob-ghost-cta" (click)="goVerify()">
            <app-icon name="qr-code" [size]="17"></app-icon>
            <span>Vérifier un QR en pharmacie</span>
          </button>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .ob-shell{
      position:relative;height:100%;display:flex;flex-direction:column;justify-content:space-between;
      background:#050A14;color:#FFFFFF;overflow:hidden;
    }
    .ob-aurora{position:absolute;border-radius:999px;filter:blur(56px);opacity:.55;pointer-events:none;transition:all .55s ease}
    .ob-aurora.a1{width:260px;height:260px;top:-60px;right:-60px;background:#00B89C}
    .ob-aurora.a2{width:240px;height:240px;bottom:40px;left:-70px;background:#2563EB}
    .ob-aurora.a1.s-1{background:#0284C7;transform:translate(-20px,20px)}
    .ob-aurora.a2.s-1{background:#00E5C0;transform:translate(20px,-15px)}
    .ob-aurora.a1.s-2{background:#6366F1}
    .ob-aurora.a2.s-2{background:#0D9488}

    .ob-top{
      position:relative;z-index:5;display:flex;align-items:center;justify-content:space-between;
      padding:calc(16px + env(safe-area-inset-top,0px)) 18px 4px;
    }
    .ob-brand{display:flex;align-items:center;gap:10px}
    .ob-logo{
      width:40px;height:40px;border-radius:13px;
      background:linear-gradient(135deg,#00E5C0,#2563EB);color:#050A14;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 8px 22px rgba(0,229,192,.32);
    }
    .ob-brand strong{display:block;font-size:15.5px;font-weight:800;line-height:1.1}
    .ob-brand span{font-size:9px;font-weight:800;letter-spacing:.14em;color:#5EEAD4}
    .ob-skip{
      display:inline-flex;align-items:center;gap:4px;padding:7px 13px;border-radius:999px;
      border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);
      color:#E2E8F0;font-size:12px;font-weight:700;cursor:pointer;backdrop-filter:blur(10px);
    }

    .ob-ecg{width:100%;height:34px;opacity:.45;position:relative;z-index:2;flex-shrink:0}
    .ob-ecg-path{fill:none;stroke:#00E5C0;stroke-width:2;stroke-dasharray:420;animation:obEcg 4s linear infinite}
    @keyframes obEcg{from{stroke-dashoffset:420}to{stroke-dashoffset:0}}

    .ob-track{
      position:relative;z-index:4;flex:1;display:flex;overflow-x:auto;overflow-y:hidden;
      scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;
    }
    .ob-track::-webkit-scrollbar{display:none}
    .ob-slide{
      flex:0 0 100%;width:100%;height:100%;scroll-snap-align:start;
      display:flex;flex-direction:column;justify-content:space-evenly;
      padding:4px 18px 8px;max-width:480px;margin:0 auto;
    }

    .ob-card{
      position:relative;overflow:hidden;padding:17px;border-radius:26px;
      background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04));
      border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(18px);
      box-shadow:0 24px 50px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:14px;
    }
    .ob-card.wallet{border-color:rgba(250,204,21,.28)}
    .ob-holo-bar{position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#00E5C0,#38BDF8,#FBBF24)}

    .ob-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ob-tag{display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.1em;color:#CBD5E1}
    .ob-live-dot{width:7px;height:7px;border-radius:50%;background:#00E5C0;box-shadow:0 0 10px #00E5C0}
    .ob-live-dot.cyan{background:#38BDF8;box-shadow:0 0 10px #38BDF8}
    .ob-live-dot.gold{background:#FBBF24;box-shadow:0 0 10px #FBBF24}

    .ob-chip-ok,.ob-chip-cyan,.ob-chip-gold{padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:800}
    .ob-chip-ok{background:rgba(0,229,192,.16);color:#5EEAD4;border:1px solid rgba(94,234,212,.3)}
    .ob-chip-cyan{background:rgba(56,189,248,.16);color:#BAE6FD;border:1px solid rgba(56,189,248,.3)}
    .ob-chip-gold{background:rgba(251,191,36,.16);color:#FDE68A;border:1px solid rgba(251,191,36,.32)}

    .ob-hero-metric{display:flex;align-items:center;gap:14px}
    .ob-ring-box{position:relative;width:86px;height:86px;flex-shrink:0}
    .ob-ring-svg{width:86px;height:86px;transform:rotate(-90deg)}
    .ob-ring-bg{fill:none;stroke:rgba(255,255,255,.12);stroke-width:8}
    .ob-ring-fg{fill:none;stroke:url(#obMintGrad);stroke-width:8;stroke-linecap:round;stroke-dasharray:238.76;stroke-dashoffset:18}
    .ob-ring-txt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .ob-ring-txt strong{font-size:19px;font-weight:800}
    .ob-ring-txt span{font-size:10px;color:#94A3B8}

    .ob-dose-stack{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
    .ob-dose-row{display:flex;align-items:center;gap:9px;padding:9px 11px;border-radius:14px;background:rgba(5,10,20,.55);border:1px solid rgba(255,255,255,.08)}
    .ob-dose-row div{flex:1;min-width:0}
    .ob-dose-row strong{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ob-dose-row small{display:block;font-size:10.5px;color:#94A3B8}
    .ob-bar{width:3px;height:24px;border-radius:999px}
    .ob-bar.ok{background:#00E5C0}
    .ob-bar.warn{background:#FBBF24}

    .ob-bento-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ob-mini-glass{padding:12px;border-radius:16px;background:rgba(5,10,20,.52);border:1px solid rgba(255,255,255,.09);display:flex;flex-direction:column;gap:5px}
    .ob-mg-ic{width:36px;height:36px;border-radius:11px;background:rgba(59,130,246,.22);color:#93C5FD;display:flex;align-items:center;justify-content:center}
    .ob-mini-glass.teal .ob-mg-ic{background:rgba(0,229,192,.18);color:#5EEAD4}
    .ob-mini-glass strong{font-size:13px;font-weight:800}
    .ob-mini-glass span{font-size:11px;color:#94A3B8}

    .ob-ai-meter{padding:11px 12px;border-radius:15px;background:rgba(5,10,20,.55);border:1px solid rgba(255,255,255,.08)}
    .ob-ai-row{display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:7px;color:#E2E8F0}
    .ob-track-bar{height:7px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}
    .ob-track-fill{width:94%;height:100%;border-radius:999px;background:linear-gradient(90deg,#00E5C0,#38BDF8)}

    .ob-wallet-row{display:flex;align-items:center;gap:13px;padding:11px;border-radius:16px;background:rgba(5,10,20,.55);border:1px solid rgba(255,255,255,.09)}
    .ob-qr-tile{width:62px;height:62px;border-radius:14px;background:#FFFFFF;color:#050A14;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .ob-wallet-meta{display:flex;flex-direction:column;gap:8px}
    .ob-wallet-meta strong{display:block;font-size:12.5px}
    .ob-wallet-meta span{font-size:11px;color:#94A3B8}

    .ob-card-foot{display:flex;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1);font-size:11px;font-weight:700;color:#CBD5E1}
    .ob-card-foot span{display:inline-flex;align-items:center;gap:5px}

    .ob-step-lbl{display:block;font-size:10px;font-weight:800;letter-spacing:.14em;color:#5EEAD4;margin-bottom:7px}
    .ob-copy h1{margin:0 0 9px;font-size:25px;font-weight:800;line-height:1.16;letter-spacing:-.02em}
    .ob-copy p{margin:0;font-size:13.5px;line-height:1.55;color:#CBD5E1}

    .ob-dock{
      position:relative;z-index:5;padding:6px 18px calc(22px + env(safe-area-inset-bottom,0px));
      max-width:480px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:14px;
    }
    .ob-dots{display:flex;justify-content:center;gap:8px}
    .ob-dot{height:8px;width:8px;border-radius:999px;border:none;padding:0;background:rgba(255,255,255,.26);cursor:pointer;transition:all .24s ease}
    .ob-dot.active{width:30px;background:#00E5C0;box-shadow:0 0 12px rgba(0,229,192,.6)}
    .ob-final-btns{display:flex;flex-direction:column;gap:9px}
    .ob-cta{
      width:100%;min-height:52px;border-radius:17px;border:none;
      background:linear-gradient(135deg,#00E5C0,#38BDF8);color:#050A14;
      font-family:inherit;font-size:15px;font-weight:800;
      display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;
      box-shadow:0 14px 34px -6px rgba(0,229,192,.44);
    }
    .ob-ghost-cta{
      width:100%;min-height:44px;border-radius:14px;
      border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);
      color:#FFFFFF;font-family:inherit;font-size:13.5px;font-weight:700;
      display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;
    }
  `]
})
export class MobileOnboardingPage implements OnInit {
  @ViewChild('track') trackRef?: ElementRef<HTMLDivElement>;
  activeSlide = 0;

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
