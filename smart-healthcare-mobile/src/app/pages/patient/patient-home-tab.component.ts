import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { VideoCallService } from '../../core/video-call.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-home-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="ph-wrap">
      <!-- BIOMETRIC HEALTH HERO -->
      <div class="ph-hero">
        <div class="ph-hero-top">
          <div>
            <span class="ph-eyebrow">SMARTHEALTHCARE MOBILE</span>
            <h2>Bonjour, {{ userNom }}</h2>
            <p>Votre compagnon médical intelligent au quotidien</p>
          </div>
          <div class="ph-ring-card" (click)="openTab.emit('pilulier')">
            <svg viewBox="0 0 64 64" class="ph-ring-svg">
              <circle cx="32" cy="32" r="26" class="ph-ring-bg"></circle>
              <circle cx="32" cy="32" r="26" class="ph-ring-fg"
                [attr.stroke-dasharray]="163.36"
                [attr.stroke-dashoffset]="ringOffset"></circle>
            </svg>
            <div class="ph-ring-txt">
              <strong>{{ todayRate }}%</strong>
              <span>Prises</span>
            </div>
          </div>
        </div>

        <div class="ph-meta-row">
          <span class="ph-glass-pill" *ngIf="bloodGroup">
            <app-icon name="droplet" [size]="12"></app-icon> Groupe {{ bloodGroup }}
          </span>
          <span class="ph-glass-pill" (click)="openTab.emit('pilulier')">
            <app-icon name="pill" [size]="12"></app-icon> {{ todayTaken }}/{{ todayTotal }} doses aujourd'hui
          </span>
          <span class="ph-glass-pill" *ngIf="streakDays > 0">
            <app-icon name="zap" [size]="12"></app-icon> {{ streakDays }}j série
          </span>
        </div>

        <div class="ph-quick-grid">
          <button type="button" class="ph-qbtn" (click)="openTab.emit('rdv')">
            <app-icon name="calendar" [size]="18"></app-icon>
            <span>Prendre RDV</span>
          </button>
          <button type="button" class="ph-qbtn" (click)="openTab.emit('pilulier')">
            <app-icon name="calendar-check" [size]="18"></app-icon>
            <span>Pilulier</span>
          </button>
          <button type="button" class="ph-qbtn" (click)="openHealthSection.emit('copilot')">
            <app-icon name="activity" [size]="18"></app-icon>
            <span>Corps IA</span>
          </button>
          <button type="button" class="ph-qbtn" (click)="openHealthSection.emit('passport')">
            <app-icon name="shield-check" [size]="18"></app-icon>
            <span>Passeport</span>
          </button>
          <button type="button" class="ph-qbtn" (click)="openHealthSection.emit('ordonnances')">
            <app-icon name="qr-code" [size]="18"></app-icon>
            <span>Ordonnances</span>
          </button>
        </div>
      </div>

      <!-- SWIPEABLE HEALTH SLIDES CAROUSEL -->
      <div class="m-snap-row">
        <div class="m-snap-card ph-slide ph-sl-1" (click)="openTab.emit('pilulier')">
          <div class="ph-sl-top">
            <span class="ph-sl-tag">PILULIER DU JOUR</span>
            <app-icon name="pill" [size]="18"></app-icon>
          </div>
          <strong>{{ todayTaken }} sur {{ todayTotal || 0 }} prises validées</strong>
          <p>Suivez vos doses Matin / Soir, recevez vos rappels e-mail et renouvelez en 1 clic.</p>
          <span class="ph-sl-cta">Ouvrir le pilulier <app-icon name="arrow-right" [size]="13"></app-icon></span>
        </div>

        <div class="m-snap-card ph-slide ph-sl-2" (click)="openHealthSection.emit('copilot')">
          <div class="ph-sl-top">
            <span class="ph-sl-tag">COPILOTE IA</span>
            <app-icon name="activity" [size]="18"></app-icon>
          </div>
          <strong>Carte anatomique interactive</strong>
          <p>Touchez une zone du corps (Face/Dos) pour obtenir un pré-diagnostic et le bon spécialiste.</p>
          <span class="ph-sl-cta">Analyser mes symptômes <app-icon name="arrow-right" [size]="13"></app-icon></span>
        </div>

        <div class="m-snap-card ph-slide ph-sl-3" (click)="openHealthSection.emit('passport')">
          <div class="ph-sl-top">
            <span class="ph-sl-tag">PASSEPORT WALLET</span>
            <app-icon name="shield-check" [size]="18"></app-icon>
          </div>
          <strong>Identité médicale chiffrée</strong>
          <p>Carte SH-ID avec QR d’urgence, historique des scans et contrôle de visibilité.</p>
          <span class="ph-sl-cta">Afficher mon QR <app-icon name="arrow-right" [size]="13"></app-icon></span>
        </div>

        <div class="m-snap-card ph-slide ph-sl-4" (click)="openHealthSection.emit('ordonnances')">
          <div class="ph-sl-top">
            <span class="ph-sl-tag">ORDONNANCES QR</span>
            <app-icon name="qr-code" [size]="18"></app-icon>
          </div>
          <strong>Prescriptions infalsifiables</strong>
          <p>Retrouvez vos QR pharmacie HMAC et téléchargez vos justificatifs à tout moment.</p>
          <span class="ph-sl-cta">Voir mes ordonnances <app-icon name="arrow-right" [size]="13"></app-icon></span>
        </div>
      </div>

      <!-- NEXT RDV BOARDING-PASS TICKET -->
      <div class="m-ticket ph-next-rdv" *ngIf="nextRdv" (click)="openTab.emit('rdv')">
        <div class="ph-nr-top">
          <div class="ph-nr-ic"><app-icon name="calendar-check" [size]="20"></app-icon></div>
          <div class="ph-nr-mid">
            <div style="display:flex;align-items:center;gap:6px">
              <span class="m-pill" [ngClass]="nextRdv.statut === 'CONFIRME' ? 'm-pill-green' : 'm-pill-amber'">
                {{ nextRdv.statut === 'CONFIRME' ? 'Confirmé' : 'En attente' }}
              </span>
              <span style="font-size:11px;color:var(--sh-text-muted);font-weight:700">PROCHAIN RENDEZ-VOUS</span>
            </div>
            <strong>Dr. {{ nextRdv.medecinNom }}</strong>
            <span>{{ nextRdv.specialite }}</span>
          </div>
          <button type="button" class="ph-nr-call" (click)="callRdvDoc($event, nextRdv)" aria-label="Appel vidéo">
            <app-icon name="video" [size]="17"></app-icon>
          </button>
        </div>
        <div class="m-ticket-perf"></div>
        <div class="ph-nr-foot">
          <span><app-icon name="calendar" [size]="13"></app-icon> {{ nextRdv.date }}</span>
          <span><app-icon name="clock" [size]="13"></app-icon> {{ nextRdv.heure }}</span>
          <span class="ph-nr-go">Voir détails <app-icon name="chevron-right" [size]="13"></app-icon></span>
        </div>
      </div>

      <!-- PENDING RATING PROMPT -->
      <div class="m-card ph-rate-card" *ngIf="pendingRating">
        <div class="ph-rate-left">
          <app-icon name="star" [size]="18"></app-icon>
          <div>
            <strong>Notez Dr. {{ pendingRating.medecinNom }}</strong>
            <span>Visite du {{ pendingRating.date }}</span>
          </div>
        </div>
        <button type="button" class="m-btn m-btn-primary m-btn-sm" (click)="openRatingForPending()">Évaluer</button>
      </div>

      <!-- DOCTOR SEARCH & SPECIALTY CHIPS -->
      <div class="ph-sec-head">
        <h3>Praticiens vérifiés</h3>
        <span>{{ filteredDoctors.length }} disponible(s)</span>
      </div>

      <div class="ph-search">
        <app-icon name="search" [size]="16"></app-icon>
        <input type="text" [(ngModel)]="search" placeholder="Nom du médecin ou spécialité..." />
      </div>

      <div class="m-hscroll">
        <button type="button" class="ph-chip" [class.active]="selectedSpec === ''" (click)="selectedSpec = ''">Tous</button>
        <button type="button" class="ph-chip" *ngFor="let s of specialties" [class.active]="selectedSpec === s" (click)="selectedSpec = s">{{ s }}</button>
      </div>

      <div *ngIf="loading" style="display:flex;flex-direction:column;gap:10px">
        <div class="m-skeleton" style="height:92px"></div>
        <div class="m-skeleton" style="height:92px"></div>
      </div>

      <div class="ph-doc-list" *ngIf="!loading">
        <div class="m-card ph-doc-card" *ngFor="let d of filteredDoctors" (click)="openDoctor(d)">
          <div class="ph-doc-av" [style.background]="getSpecGradient(d.specialite)">{{ getInitials(d.nom) }}</div>
          <div class="ph-doc-mid">
            <div class="ph-doc-top">
              <strong>Dr. {{ d.nom }}</strong>
              <span class="ph-rating" *ngIf="d.ratingMoyen">
                <app-icon name="star" [size]="12"></app-icon>
                {{ d.ratingMoyen }}
              </span>
            </div>
            <span class="ph-spec">{{ d.specialite }}</span>
            <div class="ph-doc-meta">
              <span><app-icon name="map-pin" [size]="12"></app-icon> {{ d.adresseCabinet || 'Cabinet vérifié' }}</span>
              <span *ngIf="d.anneesExperience">{{ d.anneesExperience }} ans</span>
            </div>
          </div>
          <app-icon name="chevron-right" [size]="18"></app-icon>
        </div>
      </div>
    </div>

    <!-- DOCTOR DETAIL BOTTOM SHEET -->
    <div class="m-sheet-backdrop" *ngIf="selectedDoc" (click)="selectedDoc = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div class="ph-sheet-head">
          <div class="ph-doc-av lg" [style.background]="getSpecGradient(selectedDoc.specialite)">{{ getInitials(selectedDoc.nom) }}</div>
          <div>
            <h3>Dr. {{ selectedDoc.nom }}</h3>
            <span class="ph-spec">{{ selectedDoc.specialite }}</span>
            <p class="ph-sheet-sub">{{ selectedDoc.adresseCabinet || 'Cabinet SmartHealthCare' }} · {{ selectedDoc.anneesExperience || 1 }} ans d'expérience</p>
          </div>
        </div>

        <div class="ph-sheet-actions">
          <button type="button" class="m-btn m-btn-primary" style="flex:1" (click)="bookDoc(selectedDoc)">
            <app-icon name="calendar" [size]="16"></app-icon>
            <span>Prendre RDV</span>
          </button>
          <button type="button" class="m-btn m-btn-teal m-btn-sm" (click)="callDoc(selectedDoc, 'VIDEO')" aria-label="Vidéo">
            <app-icon name="video" [size]="17"></app-icon>
          </button>
          <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="callDoc(selectedDoc, 'AUDIO')" aria-label="Audio">
            <app-icon name="phone" [size]="17"></app-icon>
          </button>
          <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="chatDoc(selectedDoc)" aria-label="Message">
            <app-icon name="message-square" [size]="17"></app-icon>
          </button>
        </div>

        <div class="ph-rev-box">
          <h4>Avis patients ({{ docRatings.length }})</h4>
          <div class="ph-stars-pick">
            <span>Votre note :</span>
            <button type="button" *ngFor="let st of [1,2,3,4,5]" class="ph-star-btn" [class.lit]="st <= myStars" (click)="myStars = st">
              <app-icon name="star" [size]="18"></app-icon>
            </button>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <input type="text" class="m-input" [(ngModel)]="myComment" placeholder="Votre commentaire..." />
            <button type="button" class="m-btn m-btn-primary m-btn-sm" (click)="submitRating()">Publier</button>
          </div>
          <p *ngIf="ratingMsg" style="font-size:12px;color:var(--sh-emerald);margin:6px 0 0">{{ ratingMsg }}</p>

          <div class="ph-rev-list" *ngIf="docRatings.length > 0">
            <div class="ph-rev-item" *ngFor="let r of docRatings.slice(0, 4)">
              <div class="ph-rev-top">
                <strong>{{ r.anonymous ? 'Patient anonyme' : (r.patientNom || 'Patient') }}</strong>
                <span>{{ r.stars }}/5</span>
              </div>
              <p *ngIf="r.comment">{{ r.comment }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .ph-wrap{display:flex;flex-direction:column;gap:15px}
    .ph-hero{
      position:relative;overflow:hidden;padding:20px 18px;border-radius:28px;color:#fff;
      background:linear-gradient(155deg,#050A14 0%,#0E1D3A 56%,#0C4B5C 100%);
      box-shadow:0 22px 46px -14px rgba(5,10,20,.55);
    }
    .ph-hero::before{content:'';position:absolute;width:190px;height:190px;right:-40px;top:-60px;border-radius:50%;background:radial-gradient(circle,rgba(0,229,192,.26) 0%,transparent 70%);pointer-events:none}
    .ph-hero-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:12px}
    .ph-eyebrow{font-size:9.5px;font-weight:800;letter-spacing:.14em;color:#5EEAD4}
    .ph-hero h2{margin:4px 0 4px;font-size:22px;font-weight:800;letter-spacing:-.02em}
    .ph-hero p{margin:0;font-size:12px;color:#CBD5E1}
    .ph-ring-card{position:relative;width:68px;height:68px;flex-shrink:0;cursor:pointer}
    .ph-ring-svg{width:68px;height:68px;transform:rotate(-90deg)}
    .ph-ring-bg{fill:none;stroke:rgba(255,255,255,.15);stroke-width:6}
    .ph-ring-fg{fill:none;stroke:#00E5C0;stroke-width:6;stroke-linecap:round;transition:stroke-dashoffset .4s ease}
    .ph-ring-txt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .ph-ring-txt strong{font-size:14px;font-weight:800;color:#fff}
    .ph-ring-txt span{font-size:9px;color:#94A3B8}
    .ph-meta-row{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
    .ph-glass-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);font-size:11px;font-weight:700;color:#E2E8F0}
    .ph-quick-grid{position:relative;z-index:2;display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin-top:15px}
    .ph-qbtn{border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:10px 4px;background:rgba(255,255,255,.08);backdrop-filter:blur(8px);color:#fff;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:10px;font-weight:700;cursor:pointer;transition:transform .14s ease}
    .ph-qbtn:active{transform:scale(.95)}

    .ph-slide{padding:16px;border-radius:22px;color:#fff;display:flex;flex-direction:column;gap:6px;cursor:pointer;box-shadow:0 16px 30px -12px rgba(5,10,20,.38);position:relative;overflow:hidden}
    .ph-sl-1{background:linear-gradient(145deg,#062B24,#0D9488)}
    .ph-sl-2{background:linear-gradient(145deg,#09193D,#2563EB)}
    .ph-sl-3{background:linear-gradient(145deg,#18143B,#4338CA)}
    .ph-sl-4{background:linear-gradient(145deg,#3A180D,#D97706)}
    .ph-sl-top{display:flex;align-items:center;justify-content:space-between;opacity:.92}
    .ph-sl-tag{font-size:10px;font-weight:800;letter-spacing:.1em;color:rgba(255,255,255,.85)}
    .ph-slide strong{font-size:15.5px;font-weight:800}
    .ph-slide p{margin:0;font-size:12px;line-height:1.4;color:rgba(255,255,255,.88)}
    .ph-sl-cta{margin-top:auto;padding-top:5px;display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800;color:#fff}

    .ph-next-rdv{padding:15px;cursor:pointer}
    .ph-nr-top{display:flex;align-items:center;gap:12px}
    .ph-nr-ic{width:44px;height:44px;border-radius:14px;background:var(--sh-teal-soft);color:#0F766E;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .ph-nr-mid{flex:1;display:flex;flex-direction:column;gap:2px}
    .ph-nr-mid strong{font-size:15px;font-weight:800}
    .ph-nr-mid span{font-size:12px;color:var(--sh-text-muted)}
    .ph-nr-call{width:42px;height:42px;border-radius:14px;border:none;background:linear-gradient(135deg,#00B89C,#0D9488);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 18px rgba(0,184,156,.32)}
    .ph-nr-foot{display:flex;align-items:center;gap:14px;font-size:12px;font-weight:700;color:var(--sh-text-secondary)}
    .ph-nr-foot span{display:inline-flex;align-items:center;gap:4px}
    .ph-nr-go{margin-left:auto;color:var(--sh-primary)}

    .ph-rate-card{padding:13px 15px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#FFFBEB;border-color:#FDE68A}
    .ph-rate-left{display:flex;align-items:center;gap:10px;color:#B45309}
    .ph-rate-left strong{display:block;font-size:13px;color:var(--sh-text)}
    .ph-rate-left span{font-size:11.5px;color:var(--sh-text-muted)}
    .ph-sec-head{display:flex;justify-content:space-between;align-items:center}
    .ph-sec-head h3{margin:0;font-size:16.5px;font-weight:800}
    .ph-sec-head span{font-size:12px;color:var(--sh-text-muted);font-weight:700}
    .ph-search{display:flex;align-items:center;gap:9px;padding:0 15px;height:46px;border-radius:16px;background:#fff;border:1.5px solid rgba(15,23,42,.08);color:var(--sh-text-muted);box-shadow:var(--sh-shadow-sm)}
    .ph-search input{border:none;outline:none;flex:1;font-size:14px;background:transparent}
    .ph-chip{border:1px solid rgba(15,23,42,.08);background:#fff;color:var(--sh-text-secondary);padding:8px 14px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}
    .ph-chip.active{background:#060B16;border-color:#060B16;color:#00E5C0;box-shadow:0 6px 14px rgba(6,11,22,.2)}
    .ph-doc-list{display:flex;flex-direction:column;gap:10px}
    .ph-doc-card{padding:14px;display:flex;align-items:center;gap:12px;cursor:pointer}
    .ph-doc-av{width:50px;height:50px;border-radius:16px;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 8px 18px -6px rgba(15,23,42,.3)}
    .ph-doc-av.lg{width:60px;height:60px;font-size:20px}
    .ph-doc-mid{flex:1;min-width:0}
    .ph-doc-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .ph-rating{display:inline-flex;align-items:center;gap:3px;padding:3px 9px;border-radius:999px;background:#FFFBEB;color:#D97706;font-size:11.5px;font-weight:800}
    .ph-spec{display:inline-block;font-size:12px;font-weight:700;color:var(--sh-primary)}
    .ph-doc-meta{display:flex;flex-wrap:wrap;gap:10px;font-size:11.5px;color:var(--sh-text-muted);margin-top:3px}
    .ph-doc-meta span{display:inline-flex;align-items:center;gap:4px}
    .ph-sheet-head{display:flex;gap:14px;align-items:center;margin-bottom:14px}
    .ph-sheet-head h3{margin:0;font-size:18px}
    .ph-sheet-sub{margin:3px 0 0;font-size:12px;color:var(--sh-text-muted)}
    .ph-sheet-actions{display:flex;gap:8px;margin-bottom:16px}
    .ph-rev-box{border-top:1px solid var(--sh-border);padding-top:14px}
    .ph-rev-box h4{margin:0 0 8px;font-size:14px}
    .ph-stars-pick{display:flex;align-items:center;gap:6px;font-size:12.5px}
    .ph-star-btn{border:none;background:transparent;color:#CBD5E1;cursor:pointer;padding:2px}
    .ph-star-btn.lit{color:#F59E0B}
    .ph-rev-list{display:flex;flex-direction:column;gap:8px;margin-top:10px}
    .ph-rev-item{padding:10px;border-radius:12px;background:#F8FAFC;font-size:12.5px}
    .ph-rev-top{display:flex;justify-content:space-between;font-weight:700}
    .ph-rev-item p{margin:3px 0 0;color:var(--sh-text-secondary)}
  `]
})
export class PatientHomeTabComponent implements OnInit {
  @Input() userId = '';
  @Input() userNom = 'Patient';
  @Input() bloodGroup = '';
  @Output() openTab = new EventEmitter<string>();
  @Output() openHealthSection = new EventEmitter<string>();
  @Output() bookWithDoctor = new EventEmitter<any>();
  @Output() chatWithDoctor = new EventEmitter<string>();

  doctors: any[] = [];
  nextRdv: any = null;
  pendingRating: any = null;
  loading = true;
  search = '';
  selectedSpec = '';

  todayRate = 100;
  todayTaken = 0;
  todayTotal = 0;
  streakDays = 0;

  selectedDoc: any = null;
  docRatings: any[] = [];
  myStars = 5;
  myComment = '';
  ratingMsg = '';

  constructor(private http: HttpClient, private callService: VideoCallService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: list => {
        this.doctors = (list || []).filter(d => (d.statut || '').toUpperCase() === 'ACTIF');
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });

    if (this.userId) {
      this.http.get<any>(`${environment.apiUrl}/api/medication-tracker/patient/${this.userId}/today`).subscribe({
        next: d => {
          this.todayRate = d?.todayRate ?? 100;
          this.todayTaken = d?.todayTaken ?? 0;
          this.todayTotal = d?.todayTotal ?? 0;
          this.streakDays = d?.streakDays ?? 0;
          this.cdr.detectChanges();
        },
        error: () => {}
      });

      this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/patient/${this.userId}`).subscribe({
        next: rdvs => {
          const upcoming = (rdvs || [])
            .filter(r => ['CONFIRME', 'EN_ATTENTE'].includes(r.statut))
            .sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
          this.nextRdv = upcoming[0] || null;
          this.cdr.detectChanges();
        },
        error: () => {}
      });

      this.http.get<any[]>(`${environment.apiUrl}/api/ratings/pending/${this.userId}`).subscribe({
        next: list => { this.pendingRating = list?.[0] || null; this.cdr.detectChanges(); },
        error: () => {}
      });
    }
  }

  get ringOffset(): number {
    const pct = Math.max(0, Math.min(100, this.todayRate));
    return Number((163.36 - (pct / 100) * 163.36).toFixed(2));
  }

  get specialties(): string[] {
    return Array.from(new Set(this.doctors.map(d => d.specialite).filter(Boolean))).sort();
  }

  get filteredDoctors(): any[] {
    const q = this.search.trim().toLowerCase();
    return this.doctors.filter(d => {
      const matchSpec = !this.selectedSpec || d.specialite === this.selectedSpec;
      const matchQ = !q || (d.nom || '').toLowerCase().includes(q) || (d.specialite || '').toLowerCase().includes(q);
      return matchSpec && matchQ;
    });
  }

  getSpecGradient(spec: string): string {
    const s = (spec || '').toLowerCase();
    if (s.includes('cardio')) return 'linear-gradient(135deg,#E11D48,#9F1239)';
    if (s.includes('neuro')) return 'linear-gradient(135deg,#7C3AED,#4C1D95)';
    if (s.includes('derm')) return 'linear-gradient(135deg,#EA580C,#9A3412)';
    if (s.includes('péd') || s.includes('ped')) return 'linear-gradient(135deg,#D97706,#92400E)';
    if (s.includes('pneumo')) return 'linear-gradient(135deg,#0284C7,#0369A1)';
    return 'linear-gradient(135deg,#0F62FE,#00A6A6)';
  }

  openDoctor(d: any): void {
    this.selectedDoc = d;
    this.ratingMsg = '';
    this.http.get<any[]>(`${environment.apiUrl}/api/ratings/medecin/${d.id}`).subscribe({
      next: list => { this.docRatings = list || []; this.cdr.detectChanges(); },
      error: () => { this.docRatings = []; }
    });
  }

  openRatingForPending(): void {
    if (!this.pendingRating) return;
    const match = this.doctors.find(d => d.id === this.pendingRating.medecinId);
    if (match) this.openDoctor(match);
  }

  submitRating(): void {
    if (!this.selectedDoc || !this.userId) return;
    this.http.post(`${environment.apiUrl}/api/ratings`, {
      medecinId: this.selectedDoc.id,
      patientId: this.userId,
      patientNom: this.userNom,
      stars: this.myStars,
      comment: this.myComment,
      anonymous: false
    }).subscribe({
      next: () => {
        this.ratingMsg = 'Merci ! Votre avis a été enregistré.';
        this.myComment = '';
        this.pendingRating = null;
        this.openDoctor(this.selectedDoc);
      }
    });
  }

  bookDoc(d: any): void {
    this.selectedDoc = null;
    this.bookWithDoctor.emit(d);
  }

  chatDoc(d: any): void {
    this.selectedDoc = null;
    this.chatWithDoctor.emit(d.id);
  }

  callDoc(d: any, mode: 'VIDEO' | 'AUDIO'): void {
    this.selectedDoc = null;
    this.callService.startCallWithPartner({
      partnerId: d.id, partnerNom: d.nom, partnerRole: 'MEDECIN', partnerSpecialite: d.specialite || ''
    }, mode);
  }

  callRdvDoc(ev: Event, r: any): void {
    ev.stopPropagation();
    if (!r?.medecinId) return;
    this.callService.startCallWithPartner({
      partnerId: r.medecinId, partnerNom: r.medecinNom, partnerRole: 'MEDECIN', partnerSpecialite: r.specialite || ''
    }, 'VIDEO');
  }

  getInitials(nom: string): string {
    return (nom || 'D').replace(/^Dr\.\s*/i, '').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}
