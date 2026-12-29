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
    <div class="ob-shell" [ngClass]="'theme-' + activeSlide">
      <!-- TOP BAR -->
      <header class="ob-top">
        <div class="ob-brand">
          <div class="ob-logo"><app-icon name="heart-pulse" [size]="20"></app-icon></div>
          <div>
            <strong>SmartHealthCare</strong>
            <span>ÉDITION MOBILE</span>
          </div>
        </div>
        <button type="button" class="ob-skip" (click)="goLogin()">
          <span>{{ activeSlide === 2 ? 'Connexion' : 'Passer' }}</span>
          <app-icon name="chevron-right" [size]="15"></app-icon>
        </button>
      </header>

      <!-- HORIZONTAL SWIPEABLE 3-SLIDE TRACK -->
      <div class="ob-track" #track (scroll)="onTrackScroll()">
        <!-- SLIDE 1: PILULIER IA & SUIVI QUOTIDIEN -->
        <section class="ob-slide">
          <div class="ob-visual">
            <div class="ob-orb ob-orb-1"></div>
            <div class="ob-orb ob-orb-2"></div>

            <div class="ob-showcase-card">
              <div class="ob-sc-head">
                <span class="ob-sc-tag">PILULIER CONNECTÉ</span>
                <span class="ob-sc-badge ok">94% Observance</span>
              </div>

              <div class="ob-ring-row">
                <div class="ob-ring-box">
                  <svg viewBox="0 0 80 80" class="ob-ring-svg">
                    <circle cx="40" cy="40" r="33" class="ob-ring-bg"></circle>
                    <circle cx="40" cy="40" r="33" class="ob-ring-fg"></circle>
                  </svg>
                  <div class="ob-ring-val">
                    <strong>3/4</strong>
                    <span>Prises</span>
                  </div>
                </div>
                <div class="ob-med-mini">
                  <div class="ob-med-row done">
                    <span class="ob-dot ok"></span>
                    <div><strong>Amoxicilline 1g</strong><small>Matin · 08:00 · Pris</small></div>
                    <app-icon name="check-circle" [size]="16"></app-icon>
                  </div>
                  <div class="ob-med-row next">
                    <span class="ob-dot pulse"></span>
                    <div><strong>Doliprane 1000</strong><small>Soir · 20:00 · Rappel e-mail</small></div>
                    <app-icon name="bell" [size]="16"></app-icon>
                  </div>
                </div>
              </div>

              <div class="ob-sc-foot">
                <span><app-icon name="zap" [size]="13"></app-icon> Série active : 7 jours</span>
                <span><app-icon name="refresh" [size]="13"></app-icon> Renouvellement 1-clic</span>
              </div>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-kicker">01 / 03 · COMPAGNON THÉRAPEUTIQUE</span>
            <h1>Votre traitement guidé, sans aucun oubli</h1>
            <p>
              Chaque ordonnance devient un pilulier interactif Matin, Midi, Soir et Nuit avec rappels automatiques par e-mail et renouvellement direct auprès de votre médecin.
            </p>
          </div>
        </section>

        <!-- SLIDE 2: TÉLÉCONSULTATION HD & CARTE CORPORELLE IA -->
        <section class="ob-slide">
          <div class="ob-visual">
            <div class="ob-orb ob-orb-1 teal"></div>
            <div class="ob-orb ob-orb-2 teal"></div>

            <div class="ob-showcase-card">
              <div class="ob-sc-head">
                <span class="ob-sc-tag teal">COPILOTE IA &amp; VIDÉO HD</span>
                <span class="ob-sc-badge teal">WebRTC Direct</span>
              </div>

              <div class="ob-ai-grid">
                <div class="ob-body-chip">
                  <app-icon name="activity" [size]="22"></app-icon>
                  <strong>Carte Corporelle</strong>
                  <span>Zones Face / Dos interactives</span>
                </div>
                <div class="ob-body-chip video">
                  <app-icon name="video" [size]="22"></app-icon>
                  <strong>Appel Messenger</strong>
                  <span>Vidéo HD, micro &amp; chat live</span>
                </div>
              </div>

              <div class="ob-triage-bar">
                <div class="ob-triage-top">
                  <span>Orientation IA : Cardiologie / Médecine</span>
                  <strong>96% confiance</strong>
                </div>
                <div class="ob-meter"><div class="ob-meter-fill"></div></div>
              </div>

              <div class="ob-sc-foot">
                <span><app-icon name="message-square" [size]="13"></app-icon> Chat &amp; PDF temps réel</span>
                <span><app-icon name="brain-circuit" [size]="13"></app-icon> Notes SOAP médecin</span>
              </div>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-kicker">02 / 03 · DIAGNOSTIC &amp; TÉLÉMÉDECINE</span>
            <h1>Explorez vos symptômes et appelez en HD</h1>
            <p>
              Pointez vos zones douloureuses sur la carte anatomique IA, partagez votre pré-diagnostic lors de la prise de RDV et lancez des appels vidéo sécurisés style Messenger.
            </p>
          </div>
        </section>

        <!-- SLIDE 3: PASSEPORT SANTÉ & ORDONNANCES QR VÉRIFIÉES -->
        <section class="ob-slide">
          <div class="ob-visual">
            <div class="ob-orb ob-orb-1 indigo"></div>
            <div class="ob-orb ob-orb-2 indigo"></div>

            <div class="ob-wallet-card">
              <div class="ob-wallet-top">
                <div class="ob-wallet-id">
                  <app-icon name="shield-check" [size]="20"></app-icon>
                  <div>
                    <strong>Passeport Santé Digital</strong>
                    <span>Signature cryptographique HMAC</span>
                  </div>
                </div>
                <span class="ob-wallet-chip">SH-ID · ACTIF</span>
              </div>

              <div class="ob-wallet-mid">
                <div class="ob-qr-mock">
                  <app-icon name="qr-code" [size]="42"></app-icon>
                </div>
                <div class="ob-wallet-lines">
                  <div><strong>Ordonnances QR (SH-RX)</strong><span>Vérifiables en pharmacie</span></div>
                  <div><strong>Espace Médecin complet</strong><span>Planning, Dossiers &amp; SOAP IA</span></div>
                </div>
              </div>

              <div class="ob-sc-foot light">
                <span><app-icon name="award" [size]="13"></app-icon> Diplômes vérifiés IA</span>
                <span><app-icon name="calendar-check" [size]="13"></app-icon> Agenda multi-créneaux</span>
              </div>
            </div>
          </div>

          <div class="ob-copy">
            <span class="ob-kicker">03 / 03 · CONFIANCE &amp; CABINET MOBILE</span>
            <h1>Un portail unifié pour Patient et Médecin</h1>
            <p>
              Passeport Santé Wallet, ordonnances QR infalsifiables, gestion des rendez-vous, planning praticien et alertes cliniques réunies dans une seule application native.
            </p>
          </div>
        </section>
      </div>

      <!-- BOTTOM CONTROLS DOCK -->
      <footer class="ob-dock">
        <div class="ob-dots" role="tablist" aria-label="Diapositives">
          <button type="button" *ngFor="let i of [0, 1, 2]"
            class="ob-dot-btn" [class.active]="activeSlide === i"
            (click)="goToSlide(i)" [attr.aria-label]="'Slide ' + (i + 1)">
          </button>
        </div>

        <div class="ob-cta-row">
          <button *ngIf="activeSlide < 2" type="button" class="ob-btn-primary" (click)="nextSlide()">
            <span>Suivant</span>
            <app-icon name="arrow-right" [size]="18"></app-icon>
          </button>

          <ng-container *ngIf="activeSlide === 2">
            <button type="button" class="ob-btn-primary glow" (click)="goLogin()">
              <span>Accéder à la connexion</span>
              <app-icon name="arrow-right" [size]="18"></app-icon>
            </button>
            <button type="button" class="ob-btn-ghost" (click)="goVerify()">
              <app-icon name="qr-code" [size]="17"></app-icon>
              <span>Scanner un QR pharmacie</span>
            </button>
          </ng-container>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    .ob-shell{
      height:100%;display:flex;flex-direction:column;justify-content:space-between;
      color:#FFFFFF;overflow:hidden;position:relative;
      transition:background .45s ease;
      background:linear-gradient(160deg,#071633 0%,#0B3B91 48%,#0F62FE 100%);
    }
    .ob-shell.theme-1{
      background:linear-gradient(160deg,#06202A 0%,#0A5560 50%,#008B8B 100%);
    }
    .ob-shell.theme-2{
      background:linear-gradient(160deg,#090D24 0%,#1E2A6E 52%,#3730A3 100%);
    }

    .ob-top{
      display:flex;align-items:center;justify-content:space-between;gap:12px;
      padding:calc(16px + env(safe-area-inset-top,0px)) 18px 8px;position:relative;z-index:5;
    }
    .ob-brand{display:flex;align-items:center;gap:10px}
    .ob-logo{
      width:40px;height:40px;border-radius:13px;background:rgba(255,255,255,.16);
      border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(8px);
      display:flex;align-items:center;justify-content:center;
    }
    .ob-brand strong{display:block;font-size:15.5px;font-weight:800;line-height:1.1}
    .ob-brand span{font-size:9.5px;font-weight:800;letter-spacing:.12em;opacity:.75}
    .ob-skip{
      display:inline-flex;align-items:center;gap:4px;padding:7px 12px;border-radius:999px;
      border:1px solid rgba(255,255,255,.24);background:rgba(255,255,255,.12);
      color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;backdrop-filter:blur(8px);
    }

    .ob-track{
      flex:1;display:flex;overflow-x:auto;overflow-y:hidden;
      scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;
      scrollbar-width:none;
    }
    .ob-track::-webkit-scrollbar{display:none}

    .ob-slide{
      flex:0 0 100%;width:100%;height:100%;scroll-snap-align:start;
      display:flex;flex-direction:column;justify-content:space-evenly;
      padding:6px 20px 8px;max-width:520px;margin:0 auto;
    }
    .ob-visual{position:relative;padding:10px 0;display:flex;justify-content:center;align-items:center}
    .ob-orb{position:absolute;border-radius:999px;filter:blur(26px);opacity:.45;pointer-events:none;animation:obFloat 6s ease-in-out infinite}
    .ob-orb-1{width:140px;height:140px;background:#38BDF8;top:-10px;right:8px}
    .ob-orb-2{width:110px;height:110px;background:#34D399;bottom:-12px;left:12px;animation-delay:1.8s}
    .ob-orb.teal{background:#2DD4BF}
    .ob-orb.indigo{background:#818CF8}

    .ob-showcase-card,.ob-wallet-card{
      position:relative;z-index:2;width:100%;padding:16px;border-radius:24px;
      background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.24);
      backdrop-filter:blur(16px);box-shadow:0 24px 48px rgba(2,6,23,.32);
      display:flex;flex-direction:column;gap:14px;
    }
    .ob-sc-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .ob-sc-tag{font-size:10px;font-weight:800;letter-spacing:.08em;color:#BAE6FD}
    .ob-sc-tag.teal{color:#99F6E4}
    .ob-sc-badge{padding:4px 9px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(16,185,129,.24);color:#A7F3D0;border:1px solid rgba(167,243,208,.3)}
    .ob-sc-badge.teal{background:rgba(45,212,191,.22);color:#CCFBF1}

    .ob-ring-row{display:flex;align-items:center;gap:14px}
    .ob-ring-box{position:relative;width:78px;height:78px;flex-shrink:0}
    .ob-ring-svg{width:78px;height:78px;transform:rotate(-90deg)}
    .ob-ring-bg{fill:none;stroke:rgba(255,255,255,.2);stroke-width:7}
    .ob-ring-fg{fill:none;stroke:#34D399;stroke-width:7;stroke-linecap:round;stroke-dasharray:207.3;stroke-dashoffset:16}
    .ob-ring-val{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .ob-ring-val strong{font-size:17px;font-weight:800}
    .ob-ring-val span{font-size:10px;opacity:.8}

    .ob-med-mini{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
    .ob-med-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:14px;background:rgba(15,23,42,.26)}
    .ob-med-row strong{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ob-med-row small{display:block;font-size:10.5px;opacity:.8}
    .ob-med-row div{flex:1;min-width:0}
    .ob-dot{width:8px;height:8px;border-radius:999px;flex-shrink:0}
    .ob-dot.ok{background:#34D399}
    .ob-dot.pulse{background:#FBBF24}

    .ob-ai-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ob-body-chip{padding:12px;border-radius:16px;background:rgba(15,23,42,.25);display:flex;flex-direction:column;gap:4px}
    .ob-body-chip strong{font-size:13px;font-weight:800}
    .ob-body-chip span{font-size:11px;opacity:.82}
    .ob-triage-bar{padding:10px 12px;border-radius:14px;background:rgba(15,23,42,.24)}
    .ob-triage-top{display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:6px}
    .ob-meter{height:6px;border-radius:999px;background:rgba(255,255,255,.16);overflow:hidden}
    .ob-meter-fill{width:92%;height:100%;border-radius:999px;background:linear-gradient(90deg,#34D399,#22D3EE)}

    .ob-wallet-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ob-wallet-id{display:flex;align-items:center;gap:9px}
    .ob-wallet-id strong{display:block;font-size:13.5px}
    .ob-wallet-id span{font-size:11px;opacity:.8}
    .ob-wallet-chip{padding:4px 9px;border-radius:999px;background:rgba(251,191,36,.22);border:1px solid rgba(251,191,36,.4);color:#FDE68A;font-size:10px;font-weight:800}
    .ob-wallet-mid{display:flex;align-items:center;gap:12px;padding:10px;border-radius:16px;background:rgba(15,23,42,.28)}
    .ob-qr-mock{width:62px;height:62px;border-radius:14px;background:#fff;color:#0F172A;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .ob-wallet-lines{display:flex;flex-direction:column;gap:8px}
    .ob-wallet-lines strong{display:block;font-size:12.5px}
    .ob-wallet-lines span{font-size:11px;opacity:.82}

    .ob-sc-foot{
      display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;
      padding-top:10px;border-top:1px solid rgba(255,255,255,.16);font-size:11px;font-weight:700;opacity:.92;
    }
    .ob-sc-foot span{display:inline-flex;align-items:center;gap:5px}

    .ob-copy{padding:0 2px}
    .ob-kicker{display:block;font-size:10.5px;font-weight:800;letter-spacing:.12em;color:rgba(255,255,255,.78);margin-bottom:8px}
    .ob-copy h1{margin:0 0 10px;font-size:25px;font-weight:800;line-height:1.18;letter-spacing:-.02em}
    .ob-copy p{margin:0;font-size:13.5px;line-height:1.55;color:rgba(255,255,255,.88)}

    .ob-dock{
      padding:8px 20px calc(22px + env(safe-area-inset-bottom,0px));
      max-width:520px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:14px;
    }
    .ob-dots{display:flex;justify-content:center;gap:8px}
    .ob-dot-btn{
      height:8px;width:8px;border-radius:999px;border:none;padding:0;
      background:rgba(255,255,255,.36);cursor:pointer;transition:width .24s ease,background .24s ease;
    }
    .ob-dot-btn.active{width:28px;background:#FFFFFF}

    .ob-cta-row{display:flex;flex-direction:column;gap:9px}
    .ob-btn-primary{
      width:100%;min-height:50px;border-radius:16px;border:none;
      background:#FFFFFF;color:#0F172A;font-family:inherit;font-size:15px;font-weight:800;
      display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;
      box-shadow:0 14px 32px rgba(2,6,23,.28);transition:transform .14s ease;
    }
    .ob-btn-primary:active{transform:scale(.98)}
    .ob-btn-primary.glow{box-shadow:0 14px 34px rgba(56,189,248,.34)}
    .ob-btn-ghost{
      width:100%;min-height:44px;border-radius:14px;
      border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);
      color:#FFFFFF;font-family:inherit;font-size:13.5px;font-weight:700;
      display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;
    }

    @keyframes obFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
  `]
})
export class MobileOnboardingPage implements OnInit {
  @ViewChild('track') trackRef?: ElementRef<HTMLDivElement>;
  activeSlide = 0;

  constructor(
    private router: Router,
    private session: AuthSessionService,
    private cdr: ChangeDetectorRef
  ) {}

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
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('sh_onboarding_seen', '1');
    }
    this.router.navigate(['/login']);
  }

  goVerify(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('sh_onboarding_seen', '1');
    }
    this.router.navigate(['/verify']);
  }
}
