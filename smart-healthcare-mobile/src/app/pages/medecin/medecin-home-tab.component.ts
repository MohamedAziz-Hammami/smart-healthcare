import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { VideoCallService } from '../../core/video-call.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-home-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="mh-wrap">
      <!-- 1. EXECUTIVE DOCTOR HERO -->
      <div class="mh-hero">
        <div class="mh-hero-top">
          <div>
            <span class="mh-eyebrow">COCKPIT MÉDECIN · CLOUD</span>
            <h2>Dr. {{ userNom }}</h2>
            <p>{{ specialite || 'Praticien vérifié' }}</p>
          </div>
          <div class="mh-presence-pill">
            <span class="mh-live-dot"></span>
            <span>En ligne</span>
          </div>
        </div>

        <div class="mh-kpis">
          <div class="mh-kpi" (click)="filter = 'EN_ATTENTE'">
            <span>En attente</span>
            <strong>{{ pendingCount }}</strong>
          </div>
          <div class="mh-kpi" (click)="filter = 'CONFIRME'">
            <span>Confirmés</span>
            <strong>{{ confirmedCount }}</strong>
          </div>
          <div class="mh-kpi" (click)="openPatientsTab.emit({ sub: 'patients' })">
            <span>Patients</span>
            <strong>{{ uniquePatients }}</strong>
          </div>
          <div class="mh-kpi" (click)="openPatientsTab.emit({ sub: 'presc' })">
            <span>Ordonnances</span>
            <strong>{{ rxCount }}</strong>
          </div>
        </div>
      </div>

      <!-- 2. INTERACTIVE ANALYTICS STUDIO (2 REAL CHARTS) -->
      <div class="m-card mh-analytics">
        <div class="mh-an-head">
          <div class="mh-an-title">
            <div class="mh-an-ic"><app-icon name="bar-chart" [size]="17"></app-icon></div>
            <div>
              <h3>Analytique du Cabinet</h3>
              <span>{{ rdvs.length }} consultations · {{ rxCount }} ordonnances QR</span>
            </div>
          </div>
          <div class="mh-an-seg">
            <button type="button" [class.active]="chartView === 'trend'" (click)="chartView = 'trend'">Activité</button>
            <button type="button" [class.active]="chartView === 'split'" (click)="chartView = 'split'">Statuts</button>
          </div>
        </div>

        <!-- CHART 1: BAR + SMOOTH SVG TREND LINE -->
        <div *ngIf="chartView === 'trend'" class="mh-chart-box">
          <div class="mh-chart-stats">
            <div class="mh-cs-item">
              <span>Volume total</span>
              <strong>{{ rdvs.length }} RDV</strong>
            </div>
            <div class="mh-cs-item">
              <span>Pic d'activité</span>
              <strong>{{ peakMonthLabel }} ({{ peakMonthCount }})</strong>
            </div>
            <div class="mh-cs-item">
              <span>Renouvellements</span>
              <strong>{{ pendingRenewalsCount }} en attente</strong>
            </div>
          </div>

          <div class="mh-svg-wrap" *ngIf="monthlySeries.length > 0">
            <svg viewBox="0 0 320 135" class="mh-svg">
              <defs>
                <linearGradient id="mhBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0F62FE" />
                  <stop offset="100%" stop-color="#0EA5E9" stop-opacity="0.72" />
                </linearGradient>
                <linearGradient id="mhAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0EA5E9" stop-opacity="0.22" />
                  <stop offset="100%" stop-color="#0EA5E9" stop-opacity="0" />
                </linearGradient>
              </defs>

              <!-- Subtle grid lines -->
              <line x1="12" y1="22" x2="308" y2="22" stroke="#EEF2F7" stroke-width="1" />
              <line x1="12" y1="62" x2="308" y2="62" stroke="#EEF2F7" stroke-width="1" />
              <line x1="12" y1="102" x2="308" y2="102" stroke="#E2E8F0" stroke-width="1" />

              <!-- Area under trend -->
              <polygon *ngIf="trendAreaPoints" [attr.points]="trendAreaPoints" fill="url(#mhAreaGrad)"></polygon>

              <!-- Bars + values + X labels -->
              <g *ngFor="let m of monthlySeries">
                <rect [attr.x]="m.x - 11" [attr.y]="m.y" width="22" [attr.height]="m.h" rx="6" fill="url(#mhBarGrad)"></rect>
                <text [attr.x]="m.x" [attr.y]="m.y - 5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#334155">{{ m.count }}</text>
                <text [attr.x]="m.x" y="121" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748B">{{ m.label }}</text>
              </g>

              <!-- Smooth overlay line + dots -->
              <polyline *ngIf="trendLinePoints" [attr.points]="trendLinePoints" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>
              <circle *ngFor="let m of monthlySeries" [attr.cx]="m.x" [attr.cy]="m.y" r="3" fill="#FFFFFF" stroke="#0F62FE" stroke-width="2"></circle>
            </svg>
          </div>

          <p *ngIf="monthlySeries.length === 0" class="mh-no-chart">Aucune donnée historique pour tracer le graphique.</p>
        </div>

        <!-- CHART 2: MULTI-SEGMENT DONUT CHART + INTERACTIVE STATUS BARS -->
        <div *ngIf="chartView === 'split'" class="mh-donut-wrap">
          <div class="mh-donut-box">
            <svg viewBox="0 0 110 110" class="mh-donut-svg">
              <circle cx="55" cy="55" r="42" fill="none" stroke="#F1F5F9" stroke-width="12"></circle>
              <circle *ngFor="let seg of donutSegments"
                cx="55" cy="55" r="42" fill="none"
                [attr.stroke]="seg.color" stroke-width="12" stroke-linecap="butt"
                [attr.stroke-dasharray]="seg.dash" [attr.stroke-dashoffset]="seg.offset">
              </circle>
            </svg>
            <div class="mh-donut-center">
              <strong>{{ rdvs.length }}</strong>
              <span>RDV</span>
            </div>
          </div>

          <div class="mh-legend">
            <button type="button" class="mh-leg-row" *ngFor="let seg of donutSegments" (click)="filter = seg.filterKey">
              <div class="mh-leg-top">
                <span class="mh-leg-lbl"><i [style.background]="seg.color"></i>{{ seg.label }}</span>
                <strong>{{ seg.count }} ({{ seg.pct }}%)</strong>
              </div>
              <div class="mh-leg-bar"><div [style.width.%]="seg.pct" [style.background]="seg.color"></div></div>
            </button>
          </div>
        </div>
      </div>

      <!-- 3. QUICK SHORTCUT CAROUSEL -->
      <div class="m-snap-row">
        <div class="m-snap-card mh-slide mh-sl-1" (click)="openPatientsTab.emit({ sub: 'renewals' })">
          <div class="mh-sl-top"><span>RENOUVELLEMENTS</span><app-icon name="refresh" [size]="17"></app-icon></div>
          <strong>{{ pendingRenewalsCount }} demande(s) en attente</strong>
          <p>Approuvez et générez un nouveau QR pharmacie en 1 toucher.</p>
        </div>
        <div class="m-snap-card mh-slide mh-sl-2" (click)="openPatientsTab.emit({ sub: 'patients' })">
          <div class="mh-sl-top"><span>DOSSIERS &amp; RX</span><app-icon name="qr-code" [size]="17"></app-icon></div>
          <strong>Ordonnances QR &amp; Allergies</strong>
          <p>Prescrivez avec alerte e-mail automatique et sceau HMAC.</p>
        </div>
      </div>

      <!-- 4. FILTER CHIPS -->
      <div class="mh-sec-head">
        <h3>File des consultations</h3>
        <span>{{ filteredRdvs.length }} affichée(s)</span>
      </div>

      <div class="m-hscroll">
        <button type="button" class="mh-chip" [class.active]="filter === 'EN_ATTENTE'" (click)="filter = 'EN_ATTENTE'">En attente ({{ pendingCount }})</button>
        <button type="button" class="mh-chip" [class.active]="filter === 'CONFIRME'" (click)="filter = 'CONFIRME'">Confirmés ({{ confirmedCount }})</button>
        <button type="button" class="mh-chip" [class.active]="filter === 'REPORT_PROPOSE'" (click)="filter = 'REPORT_PROPOSE'">Reports ({{ reportCount }})</button>
        <button type="button" class="mh-chip" [class.active]="filter === 'ALL'" (click)="filter = 'ALL'">Tous ({{ rdvs.length }})</button>
      </div>

      <div *ngIf="filteredRdvs.length === 0" class="m-card mh-empty">
        <app-icon name="calendar" [size]="28"></app-icon>
        <h4>Aucun rendez-vous dans cette vue</h4>
      </div>

      <!-- 5. CLEAN ORGANIZED APPOINTMENT CARDS -->
      <div class="mh-list">
        <div class="m-card mh-rdv-card" *ngFor="let r of visibleRdvs"
          [style.borderLeft]="r.statut === 'CONFIRME' ? '4px solid #10B981' : r.statut === 'EN_ATTENTE' ? '4px solid #F59E0B' : r.statut === 'REPORT_PROPOSE' ? '4px solid #7C3AED' : '4px solid #94A3B8'">
          <div class="mh-rdv-top">
            <div class="mh-pat-wrap">
              <div class="mh-pat-av">{{ getInitials(r.patientNom) }}</div>
              <div>
                <strong>{{ r.patientNom }}</strong>
                <span>{{ r.date }} · {{ r.heure }}</span>
              </div>
            </div>
            <span class="m-pill" [ngClass]="r.statut === 'CONFIRME' ? 'm-pill-green' : r.statut === 'EN_ATTENTE' ? 'm-pill-amber' : r.statut === 'REPORT_PROPOSE' ? 'm-pill-purple' : 'm-pill-muted'">
              {{ formatStatus(r.statut) }}
            </span>
          </div>

          <p class="mh-motif" *ngIf="r.motif">{{ r.motif }}</p>

          <div class="mh-ai-pill" *ngIf="r.shareAiDiagnosis && r.aiDiagnosis">
            <app-icon name="brain-circuit" [size]="14"></app-icon>
            <span>Pré-diagnostic IA : {{ r.aiDiagnosis }} ({{ ((r.aiConfidence || 0) * 100).toFixed(0) }}%)</span>
          </div>

          <!-- PRIMARY 2-COLUMN BALANCED CTA -->
          <div class="mh-cta-grid">
            <button *ngIf="r.statut === 'EN_ATTENTE'" type="button" class="m-btn m-btn-success m-btn-sm" (click)="confirmRdv(r)">
              <app-icon name="check-circle" [size]="14"></app-icon>
              <span>Confirmer</span>
            </button>
            <button *ngIf="r.statut !== 'EN_ATTENTE'" type="button" class="m-btn m-btn-teal m-btn-sm" (click)="callPatient(r)">
              <app-icon name="video" [size]="14"></app-icon>
              <span>Appel vidéo</span>
            </button>
            <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="openDossier(r)">
              <app-icon name="clipboard-list" [size]="14"></app-icon>
              <span>Dossier / Rx</span>
            </button>
          </div>

          <!-- UNIFORM UTILITY STRIP -->
          <div class="mh-util-row">
            <button type="button" class="mh-util-btn" (click)="chatPatient.emit(r.patientId)">
              <app-icon name="message-square" [size]="13"></app-icon>
              <span>Message</span>
            </button>
            <button *ngIf="r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRME'" type="button" class="mh-util-btn" (click)="openReport(r)">
              <app-icon name="clock" [size]="13"></app-icon>
              <span>Reporter</span>
            </button>
            <button *ngIf="r.statut === 'CONFIRME'" type="button" class="mh-util-btn" (click)="markAbsent(r)">
              <app-icon name="user" [size]="13"></app-icon>
              <span>Absent</span>
            </button>
            <button *ngIf="r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRME'" type="button" class="mh-util-btn danger" (click)="cancelRdv(r)">
              <app-icon name="x-circle" [size]="13"></app-icon>
              <span>Annuler</span>
            </button>
          </div>
        </div>

        <button *ngIf="filteredRdvs.length > displayLimit" type="button" class="m-btn m-btn-outline" (click)="displayLimit = filteredRdvs.length">
          Afficher tout ({{ filteredRdvs.length }})
        </button>
      </div>
    </div>

    <!-- PROPOSE RESCHEDULE SHEET -->
    <div class="m-sheet-backdrop" *ngIf="reportTarget" (click)="reportTarget = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>Proposer un report à {{ reportTarget.patientNom }}</h3>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
          <input type="date" class="m-input" [(ngModel)]="reportForm.newDate" />
          <input type="time" class="m-input" [(ngModel)]="reportForm.newTime" />
          <textarea class="m-textarea" [(ngModel)]="reportForm.notePatient" placeholder="Motif ou consigne..."></textarea>
          <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:10px">
            <button type="button" class="m-btn m-btn-outline" (click)="reportTarget = null">Annuler</button>
            <button type="button" class="m-btn m-btn-primary" (click)="sendReport()">Envoyer</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .mh-wrap{display:flex;flex-direction:column;gap:14px}
    .mh-hero{position:relative;overflow:hidden;padding:20px 18px;border-radius:24px;background:linear-gradient(145deg,#071633 0%,#0B2B63 55%,#0F62FE 100%);color:#fff;box-shadow:0 18px 40px -14px rgba(15,98,254,.4)}
    .mh-hero::before{content:'';position:absolute;width:190px;height:190px;right:-40px;top:-60px;border-radius:50%;background:radial-gradient(circle,rgba(14,165,233,.28),transparent 70%);pointer-events:none}
    .mh-hero-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px}
    .mh-eyebrow{font-size:9.5px;font-weight:800;letter-spacing:.14em;color:rgba(255,255,255,.82)}
    .mh-hero h2{margin:3px 0 3px;font-size:21.5px;font-weight:800}
    .mh-hero p{margin:0;font-size:12.5px;color:rgba(255,255,255,.9)}
    .mh-presence-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.18);font-size:11px;font-weight:700}
    .mh-live-dot{width:7px;height:7px;border-radius:50%;background:#34D399;box-shadow:0 0 8px #34D399}
    .mh-kpis{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .mh-kpi{padding:10px 6px;border-radius:16px;background:rgba(255,255,255,.16);text-align:center;cursor:pointer}
    .mh-kpi span{display:block;font-size:10px;color:rgba(255,255,255,.88)}
    .mh-kpi strong{font-size:18px;font-weight:800;color:#fff}

    /* ANALYTICS CARD */
    .mh-analytics{padding:17px;display:flex;flex-direction:column;gap:14px}
    .mh-an-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
    .mh-an-title{display:flex;align-items:center;gap:10px}
    .mh-an-ic{width:38px;height:38px;border-radius:12px;background:#EDF5FF;color:#0F62FE;display:flex;align-items:center;justify-content:center}
    .mh-an-title h3{margin:0;font-size:15.5px;font-weight:800}
    .mh-an-title span{font-size:11.5px;color:var(--sh-text-muted)}
    .mh-an-seg{display:flex;background:#F1F5F9;border-radius:12px;padding:3px}
    .mh-an-seg button{border:none;padding:6px 12px;border-radius:9px;background:transparent;font-size:12px;font-weight:700;color:#64748B;cursor:pointer}
    .mh-an-seg button.active{background:#FFFFFF;color:#0F62FE;box-shadow:0 2px 8px rgba(15,23,42,.08)}

    .mh-chart-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .mh-cs-item{padding:9px 10px;border-radius:13px;background:#F8FAFC}
    .mh-cs-item span{display:block;font-size:10.5px;color:var(--sh-text-muted)}
    .mh-cs-item strong{font-size:12.5px;font-weight:800;color:#0F172A}
    .mh-svg-wrap{width:100%;padding-top:4px}
    .mh-svg{width:100%;height:auto;display:block}
    .mh-no-chart{margin:0;font-size:12.5px;color:var(--sh-text-muted);text-align:center;padding:12px 0}

    .mh-donut-wrap{display:grid;grid-template-columns:116px 1fr;gap:14px;align-items:center}
    .mh-donut-box{position:relative;width:112px;height:112px;margin:0 auto}
    .mh-donut-svg{width:112px;height:112px;transform:rotate(-90deg)}
    .mh-donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .mh-donut-center strong{font-size:20px;font-weight:800;color:#0F172A}
    .mh-donut-center span{font-size:10px;color:var(--sh-text-muted);font-weight:700}
    .mh-legend{display:flex;flex-direction:column;gap:8px}
    .mh-leg-row{border:none;background:transparent;padding:0;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:4px;width:100%}
    .mh-leg-top{display:flex;justify-content:space-between;align-items:center;font-size:11.5px}
    .mh-leg-lbl{display:inline-flex;align-items:center;gap:6px;color:var(--sh-text-secondary);font-weight:600}
    .mh-leg-lbl i{width:8px;height:8px;border-radius:50%;display:inline-block}
    .mh-leg-bar{height:5px;border-radius:999px;background:#F1F5F9;overflow:hidden}
    .mh-leg-bar div{height:100%;border-radius:999px}

    .mh-slide{padding:16px;border-radius:22px;color:#fff;display:flex;flex-direction:column;gap:5px;cursor:pointer;box-shadow:0 14px 28px -10px rgba(79,70,229,.3)}
    .mh-sl-1{background:linear-gradient(135deg,#0043CE,#0F62FE)}
    .mh-sl-2{background:linear-gradient(135deg,#0F766E,#0D9488)}
    .mh-sl-top{display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:800;letter-spacing:.1em;color:rgba(255,255,255,.88)}
    .mh-slide strong{font-size:15px;font-weight:800}
    .mh-slide p{margin:0;font-size:12px;line-height:1.4;color:rgba(255,255,255,.9)}

    .mh-sec-head{display:flex;justify-content:space-between;align-items:center}
    .mh-sec-head h3{margin:0;font-size:16.5px;font-weight:800}
    .mh-sec-head span{font-size:12px;color:var(--sh-text-muted);font-weight:700}
    .mh-chip{border:1px solid #E2E8F0;background:#fff;padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:700;color:var(--sh-text-secondary);white-space:nowrap;cursor:pointer}
    .mh-chip.active{border-color:#0F62FE;background:#0F62FE;color:#fff;box-shadow:0 6px 14px rgba(15,98,254,.24)}
    .mh-empty{padding:32px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:6px}
    .mh-list{display:flex;flex-direction:column;gap:11px}
    .mh-rdv-card{padding:15px;display:flex;flex-direction:column;gap:10px}
    .mh-rdv-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .mh-pat-wrap{display:flex;align-items:center;gap:10px;min-width:0}
    .mh-pat-av{width:40px;height:40px;border-radius:13px;background:#EDF5FF;color:#0F62FE;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mh-pat-wrap strong{display:block;font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-pat-wrap span{font-size:12px;color:var(--sh-text-muted)}
    .mh-motif{margin:0;font-size:12.5px;color:var(--sh-text-secondary)}
    .mh-ai-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:#EEF2FF;color:#3730A3;font-size:12px;font-weight:700}

    .mh-cta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .mh-util-row{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;padding-top:6px;border-top:1px solid #F1F5F9}
    .mh-util-btn{border:none;background:#F8FAFC;color:#475569;min-height:34px;border-radius:10px;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer}
    .mh-util-btn.danger{background:#FFF1F2;color:#E11D48}
  `]
})
export class MedecinHomeTabComponent implements OnInit {
  @Input() medecinId = '';
  @Input() userNom = '';
  @Input() specialite = '';
  @Output() chatPatient = new EventEmitter<string>();
  @Output() openPatientsTab = new EventEmitter<any>();

  rdvs: any[] = [];
  rxCount = 0;
  pendingRenewalsCount = 0;
  filter: 'EN_ATTENTE' | 'CONFIRME' | 'REPORT_PROPOSE' | 'ALL' = 'EN_ATTENTE';
  chartView: 'trend' | 'split' = 'trend';
  displayLimit = 15;

  monthlySeries: { key: string; label: string; count: number; x: number; y: number; h: number }[] = [];
  trendLinePoints = '';
  trendAreaPoints = '';
  peakMonthLabel = '—';
  peakMonthCount = 0;
  donutSegments: { label: string; count: number; pct: number; color: string; dash: string; offset: number; filterKey: 'CONFIRME' | 'EN_ATTENTE' | 'REPORT_PROPOSE' | 'ALL' }[] = [];

  reportTarget: any = null;
  reportForm = { newDate: '', newTime: '10:00', notePatient: '' };
  toast = '';

  constructor(private http: HttpClient, private callService: VideoCallService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${this.medecinId}`).subscribe({
      next: list => {
        this.rdvs = (list || []).sort((a, b) => (b.date + b.heure).localeCompare(a.date + a.heure));
        if (this.pendingCount === 0 && this.rdvs.length > 0 && this.filter === 'EN_ATTENTE') {
          this.filter = this.confirmedCount > 0 ? 'CONFIRME' : 'ALL';
        }
        this.buildCharts();
        this.cdr.detectChanges();
      }
    });
    this.http.get<any[]>(`${environment.apiUrl}/api/medication-tracker/renewals/medecin/${this.medecinId}`).subscribe({
      next: list => {
        this.pendingRenewalsCount = (list || []).filter(x => x.status === 'EN_ATTENTE').length;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/medecin/${this.medecinId}`).subscribe({
      next: list => {
        this.rxCount = (list || []).length;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  private buildCharts(): void {
    const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const map = new Map<string, number>();
    for (const r of this.rdvs) {
      const m = (r.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(m) && m >= '2025-01') {
        map.set(m, (map.get(m) || 0) + 1);
      }
    }
    const keys = Array.from(map.keys()).sort().slice(-6);
    const maxVal = Math.max(1, ...keys.map(k => map.get(k) || 0));
    const n = keys.length;
    const stepX = n > 1 ? 260 / (n - 1) : 0;

    let bestLabel = '—';
    let bestCount = 0;
    this.monthlySeries = keys.map((k, idx) => {
      const count = map.get(k) || 0;
      const mi = Math.max(0, Math.min(11, Number(k.slice(5, 7)) - 1));
      const label = monthNames[mi];
      if (count >= bestCount) { bestCount = count; bestLabel = label; }
      const x = n === 1 ? 160 : Math.round(30 + idx * stepX);
      const h = Math.max(8, Math.round((count / maxVal) * 74));
      const y = 102 - h;
      return { key: k, label, count, x, y, h };
    });
    this.peakMonthLabel = bestLabel;
    this.peakMonthCount = bestCount;

    if (this.monthlySeries.length >= 2) {
      this.trendLinePoints = this.monthlySeries.map(p => `${p.x},${p.y}`).join(' ');
      const first = this.monthlySeries[0];
      const last = this.monthlySeries[this.monthlySeries.length - 1];
      this.trendAreaPoints = `${first.x},102 ${this.trendLinePoints} ${last.x},102`;
    } else {
      this.trendLinePoints = '';
      this.trendAreaPoints = '';
    }

    const total = this.rdvs.length;
    const conf = this.confirmedCount;
    const pend = this.pendingCount;
    const rep = this.reportCount;
    const other = Math.max(0, total - conf - pend - rep);

    const C = 2 * Math.PI * 42;
    const rawSegs: { label: string; count: number; color: string; filterKey: 'CONFIRME' | 'EN_ATTENTE' | 'REPORT_PROPOSE' | 'ALL' }[] = [
      { label: 'Confirmés', count: conf, color: '#10B981', filterKey: 'CONFIRME' },
      { label: 'En attente', count: pend, color: '#F59E0B', filterKey: 'EN_ATTENTE' },
      { label: 'Reportés', count: rep, color: '#7C3AED', filterKey: 'REPORT_PROPOSE' },
      { label: 'Annulés / Absents', count: other, color: '#64748B', filterKey: 'ALL' }
    ];

    let accOffset = 0;
    this.donutSegments = rawSegs.map(s => {
      const pct = total > 0 ? Math.round((s.count / total) * 100) : 0;
      const len = total > 0 ? (s.count / total) * C : 0;
      const seg = {
        ...s,
        pct,
        dash: `${len.toFixed(1)} ${C.toFixed(1)}`,
        offset: -accOffset
      };
      accOffset += len;
      return seg;
    });
  }

  get pendingCount(): number { return this.rdvs.filter(r => r.statut === 'EN_ATTENTE').length; }
  get confirmedCount(): number { return this.rdvs.filter(r => r.statut === 'CONFIRME').length; }
  get reportCount(): number { return this.rdvs.filter(r => r.statut === 'REPORT_PROPOSE').length; }
  get uniquePatients(): number { return new Set(this.rdvs.map(r => r.patientId).filter(Boolean)).size; }

  get filteredRdvs(): any[] {
    if (this.filter === 'ALL') return this.rdvs;
    return this.rdvs.filter(r => r.statut === this.filter);
  }

  get visibleRdvs(): any[] {
    return this.filteredRdvs.slice(0, this.displayLimit);
  }

  getInitials(nom: string): string {
    return (nom || 'P').split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  formatStatus(st: string): string {
    switch (st) {
      case 'CONFIRME': return 'Confirmé';
      case 'EN_ATTENTE': return 'En attente';
      case 'REPORT_PROPOSE': return 'Report';
      case 'ANNULE': return 'Annulé';
      default: return st || '—';
    }
  }

  confirmRdv(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/confirmer`, {}).subscribe({
      next: () => { this.load(); this.flash('Rendez-vous confirmé.'); }
    });
  }

  markAbsent(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/absent`, {}).subscribe({
      next: () => { this.load(); this.flash('Absence enregistrée.'); }
    });
  }

  cancelRdv(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/annuler?initiator=medecin`, {}).subscribe({
      next: () => { this.load(); this.flash('Rendez-vous annulé.'); }
    });
  }

  openReport(r: any): void {
    this.reportTarget = r;
    this.reportForm = { newDate: r.date || '', newTime: r.heure || '10:00', notePatient: '' };
  }

  sendReport(): void {
    if (!this.reportTarget) return;
    this.http.put(`${environment.apiUrl}/api/rendezvous/${this.reportTarget.id}/proposer-report`, this.reportForm).subscribe({
      next: () => { this.reportTarget = null; this.load(); this.flash('Proposition de report envoyée.'); }
    });
  }

  callPatient(r: any): void {
    if (!r.patientId) return;
    this.callService.startCallWithPartner({
      partnerId: r.patientId,
      partnerNom: r.patientNom || 'Patient',
      partnerRole: 'PATIENT'
    }, 'VIDEO');
  }

  openDossier(r: any): void {
    this.openPatientsTab.emit({ patientId: r.patientId, patientNom: r.patientNom });
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3000);
  }
}
