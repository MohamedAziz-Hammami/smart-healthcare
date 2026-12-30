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
      <!-- 1. EXECUTIVE DOCTOR COCKPIT HERO -->
      <div class="mh-hero">
        <div class="mh-hero-top">
          <div class="mh-doc-id">
            <div class="mh-doc-monogram">{{ getInitials(userNom) }}</div>
            <div>
              <span class="mh-eyebrow">CABINET MÉDICAL · DIRECT</span>
              <h2>Dr. {{ userNom }}</h2>
              <p>{{ specialite || 'Praticien vérifié' }}</p>
            </div>
          </div>
          <div class="mh-presence-pill">
            <span class="mh-live-dot"></span>
            <span>Actif</span>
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

      <!-- 2. QUICK COCKPIT ACTION DOCK -->
      <div class="mh-actions-dock">
        <button type="button" class="m-card mh-act-tile" (click)="openTab.emit('messages')">
          <div class="mh-act-ic teal"><app-icon name="stethoscope" [size]="18"></app-icon></div>
          <strong>Confrères</strong>
          <span>{{ colleagues.length }} en ligne</span>
        </button>
        <button type="button" class="m-card mh-act-tile" (click)="openTab.emit('planning')">
          <div class="mh-act-ic blue"><app-icon name="calendar" [size]="18"></app-icon></div>
          <strong>Planning</strong>
          <span>Créneaux</span>
        </button>
        <button type="button" class="m-card mh-act-tile" (click)="openPatientsTab.emit({ sub: 'renewals' })">
          <div class="mh-act-ic amber"><app-icon name="refresh" [size]="18"></app-icon></div>
          <strong>Renouvel.</strong>
          <span>{{ pendingRenewalsCount }} en cours</span>
        </button>
        <button type="button" class="m-card mh-act-tile" (click)="openPatientsTab.emit({ sub: 'livres' })">
          <div class="mh-act-ic slate"><app-icon name="inbox" [size]="18"></app-icon></div>
          <strong>Livrés</strong>
          <span>Confrères</span>
        </button>
      </div>

      <!-- 3. NEXT CONSULTATION LIVE SPOTLIGHT -->
      <div class="m-card mh-spotlight" *ngIf="nextConsultation as nxt">
        <div class="mh-sp-head">
          <span class="m-pill m-pill-teal">PROCHAINE CONSULTATION</span>
          <span class="mh-sp-time"><app-icon name="clock" [size]="13"></app-icon> {{ nxt.date }} · {{ nxt.heure }}</span>
        </div>
        <div class="mh-sp-body">
          <div class="mh-pat-av">{{ getInitials(nxt.patientNom) }}</div>
          <div style="flex:1;min-width:0">
            <strong>{{ nxt.patientNom }}</strong>
            <span>{{ nxt.motif || 'Téléconsultation ou visite cabinet' }}</span>
          </div>
          <button type="button" class="mh-sp-video" (click)="callPatient(nxt)" aria-label="Lancer appel vidéo">
            <app-icon name="video" [size]="17"></app-icon>
          </button>
        </div>
        <div class="mh-sp-btns">
          <button type="button" class="m-btn m-btn-outline m-btn-sm" style="flex:1" (click)="openDossier(nxt)">Dossier &amp; Rx</button>
          <button type="button" class="m-btn m-btn-primary m-btn-sm" style="flex:1" (click)="chatPatient.emit(nxt.patientId)">Message direct</button>
        </div>
      </div>

      <!-- 4. INTERACTIVE ANALYTICS STUDIO (3 CLINICAL VIEWS) -->
      <div class="m-card mh-analytics">
        <div class="mh-an-head">
          <div class="mh-an-title">
            <div class="mh-an-ic"><app-icon name="bar-chart" [size]="17"></app-icon></div>
            <div>
              <h3>Analytique du Cabinet</h3>
              <span>{{ rdvs.length }} consultations · {{ activeRxRate }}% Rx actives</span>
            </div>
          </div>
          <div class="mh-an-seg">
            <button type="button" [class.active]="chartView === 'trend'" (click)="chartView = 'trend'">Activité</button>
            <button type="button" [class.active]="chartView === 'split'" (click)="chartView = 'split'">Statuts</button>
            <button type="button" [class.active]="chartView === 'rx'" (click)="chartView = 'rx'">Rx</button>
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
              <span>Pic mensuel</span>
              <strong>{{ peakMonthLabel }} ({{ peakMonthCount }})</strong>
            </div>
            <div class="mh-cs-item">
              <span>Taux confirmation</span>
              <strong>{{ confirmRate }}%</strong>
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

              <line x1="12" y1="22" x2="308" y2="22" stroke="#EEF2F7" stroke-width="1" />
              <line x1="12" y1="62" x2="308" y2="62" stroke="#EEF2F7" stroke-width="1" />
              <line x1="12" y1="102" x2="308" y2="102" stroke="#E2E8F0" stroke-width="1" />

              <polygon *ngIf="trendAreaPoints" [attr.points]="trendAreaPoints" fill="url(#mhAreaGrad)"></polygon>

              <g *ngFor="let m of monthlySeries">
                <rect [attr.x]="m.x - 11" [attr.y]="m.y" width="22" [attr.height]="m.h" rx="6" fill="url(#mhBarGrad)"></rect>
                <text [attr.x]="m.x" [attr.y]="m.y - 5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#334155">{{ m.count }}</text>
                <text [attr.x]="m.x" y="121" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748B">{{ m.label }}</text>
              </g>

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

        <!-- CHART 3: PRESCRIPTIONS & RENEWALS TELEMETRY -->
        <div *ngIf="chartView === 'rx'" class="mh-donut-wrap">
          <div class="mh-donut-box">
            <svg viewBox="0 0 110 110" class="mh-donut-svg">
              <circle cx="55" cy="55" r="42" fill="none" stroke="#F1F5F9" stroke-width="12"></circle>
              <circle cx="55" cy="55" r="42" fill="none" stroke="#0D9488" stroke-width="12" stroke-linecap="round"
                [attr.stroke-dasharray]="263.89" [attr.stroke-dashoffset]="rxRingOffset">
              </circle>
            </svg>
            <div class="mh-donut-center">
              <strong>{{ activeRxRate }}%</strong>
              <span>Actives</span>
            </div>
          </div>

          <div class="mh-legend">
            <button type="button" class="mh-leg-row" (click)="openPatientsTab.emit({ sub: 'presc' })">
              <div class="mh-leg-top">
                <span class="mh-leg-lbl"><i style="background:#0D9488"></i>Ordonnances actives</span>
                <strong>{{ activeRxCount }} / {{ rxCount }}</strong>
              </div>
              <div class="mh-leg-bar"><div [style.width.%]="activeRxRate" style="background:#0D9488"></div></div>
            </button>
            <button type="button" class="mh-leg-row" (click)="openPatientsTab.emit({ sub: 'renewals' })">
              <div class="mh-leg-top">
                <span class="mh-leg-lbl"><i style="background:#F59E0B"></i>Renouvellements en attente</span>
                <strong>{{ pendingRenewalsCount }}</strong>
              </div>
              <div class="mh-leg-bar"><div [style.width.%]="Math.min(100, pendingRenewalsCount * 20)" style="background:#F59E0B"></div></div>
            </button>
            <button type="button" class="m-btn m-btn-outline m-btn-sm" style="margin-top:4px" (click)="openPatientsTab.emit({ sub: 'patients' })">
              Créer une ordonnance QR
            </button>
          </div>
        </div>
      </div>

      <!-- 5. RESEAU CONFRERES (DOCTOR-TO-DOCTOR COLLABORATION) -->
      <ng-container *ngIf="colleagues.length > 0">
        <div class="mh-sec-head">
          <h3>Réseau Confrères · Avis &amp; Chat</h3>
          <button type="button" class="mh-link-btn" (click)="openTab.emit('messages')">Voir tout</button>
        </div>

        <div class="m-snap-row">
          <div class="m-card m-snap-card mh-col-card" *ngFor="let col of colleagues.slice(0, 8)">
            <div class="mh-col-top">
              <div class="mh-col-av">{{ getInitials(col.nom) }}</div>
              <div style="flex:1;min-width:0">
                <strong>Dr. {{ col.nom.replace('Dr. ', '') }}</strong>
                <span>{{ col.specialite || 'Médecine Générale' }}</span>
              </div>
              <span class="mh-col-star" *ngIf="col.ratingMoyen">
                <app-icon name="star" [size]="11"></app-icon> {{ col.ratingMoyen }}
              </span>
            </div>
            <div class="mh-col-meta">
              <span>{{ col.anneesExperience || 2 }} ans d'exp.</span>
              <span>{{ col.adresseCabinet || 'Réseau SmartHealthCare' }}</span>
            </div>
            <button type="button" class="m-btn m-btn-teal m-btn-sm" style="width:100%" (click)="chatPatient.emit(col.id)">
              <app-icon name="message-square" [size]="14"></app-icon>
              <span>Discuter / Avis</span>
            </button>
          </div>
        </div>
      </ng-container>

      <!-- 6. CONSULTATION QUEUE -->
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

      <div class="mh-list">
        <div class="m-card mh-rdv-card" *ngFor="let r of visibleRdvs"
          [style.borderLeft]="r.statut === 'CONFIRME' ? '4px solid #10B981' : r.statut === 'EN_ATTENTE' ? '4px solid #F59E0B' : r.statut === 'REPORT_PROPOSE' ? '4px solid #6D28D9' : '4px solid #94A3B8'">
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
    .mh-hero{
      position:relative;overflow:hidden;padding:18px;border-radius:22px;
      background:linear-gradient(145deg,#071633 0%,#0E2A5C 52%,#0F62FE 100%);
      color:#fff;box-shadow:0 18px 40px -14px rgba(15,98,254,.4);
    }
    .mh-hero::before{content:'';position:absolute;width:190px;height:190px;right:-40px;top:-60px;border-radius:50%;background:radial-gradient(circle,rgba(14,165,233,.28),transparent 70%);pointer-events:none}
    .mh-hero-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px}
    .mh-doc-id{display:flex;align-items:center;gap:11px}
    .mh-doc-monogram{
      width:44px;height:44px;border-radius:14px;background:rgba(255,255,255,.16);
      border:1px solid rgba(255,255,255,.25);color:#fff;font-size:15px;font-weight:800;
      display:flex;align-items:center;justify-content:center;flex-shrink:0;
    }
    .mh-eyebrow{display:block;font-size:9.5px;font-weight:800;letter-spacing:.12em;color:#93C5FD}
    .mh-hero h2{margin:2px 0;font-size:20px;font-weight:800;letter-spacing:-.02em}
    .mh-hero p{margin:0;font-size:12px;color:rgba(255,255,255,.86)}
    .mh-presence-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;background:rgba(16,185,129,.18);border:1px solid rgba(52,211,153,.35);font-size:11px;font-weight:800;color:#D1FAE5}
    .mh-live-dot{width:7px;height:7px;border-radius:50%;background:#34D399}
    .mh-kpis{position:relative;z-index:2;display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
    .mh-kpi{padding:10px 4px;border-radius:14px;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.12);text-align:center;cursor:pointer}
    .mh-kpi span{display:block;font-size:10px;color:rgba(255,255,255,.84)}
    .mh-kpi strong{font-size:17px;font-weight:800;color:#fff}

    /* QUICK COCKPIT DOCK */
    .mh-actions-dock{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .mh-act-tile{padding:11px 6px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;cursor:pointer;border-radius:16px}
    .mh-act-ic{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;margin-bottom:2px}
    .mh-act-ic.teal{background:#CCFBF1;color:#0F766E}
    .mh-act-ic.blue{background:#EDF5FF;color:#0F62FE}
    .mh-act-ic.amber{background:#FFFBEB;color:#B45309}
    .mh-act-ic.slate{background:#F1F5F9;color:#0F172A}
    .mh-act-tile strong{font-size:11.5px;font-weight:800;color:#0F172A}
    .mh-act-tile span{font-size:10px;color:#64748B;font-weight:600}

    /* SPOTLIGHT */
    .mh-spotlight{padding:15px;display:flex;flex-direction:column;gap:11px;border-left:4px solid #0D9488}
    .mh-sp-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .mh-sp-time{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;color:#475569}
    .mh-sp-body{display:flex;align-items:center;gap:11px}
    .mh-sp-body strong{display:block;font-size:15px;font-weight:800;color:#0F172A}
    .mh-sp-body span{display:block;font-size:12px;color:#64748B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-sp-video{width:40px;height:40px;border-radius:12px;border:none;background:#0D9488;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
    .mh-sp-btns{display:flex;gap:8px}

    /* ANALYTICS CARD */
    .mh-analytics{padding:16px;display:flex;flex-direction:column;gap:13px}
    .mh-an-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
    .mh-an-title{display:flex;align-items:center;gap:10px}
    .mh-an-ic{width:38px;height:38px;border-radius:12px;background:#EDF5FF;color:#0F62FE;display:flex;align-items:center;justify-content:center}
    .mh-an-title h3{margin:0;font-size:15px;font-weight:800}
    .mh-an-title span{font-size:11.5px;color:var(--sh-text-muted)}
    .mh-an-seg{display:flex;background:#F1F5F9;border:1px solid #E2E8F0;border-radius:11px;padding:3px}
    .mh-an-seg button{border:none;padding:5px 10px;border-radius:8px;background:transparent;font-size:11.5px;font-weight:700;color:#64748B;cursor:pointer}
    .mh-an-seg button.active{background:#FFFFFF;color:#0F62FE;box-shadow:0 2px 6px rgba(15,23,42,.08)}

    .mh-chart-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .mh-cs-item{padding:9px 10px;border-radius:12px;background:#F8FAFC;border:1px solid #F1F5F9}
    .mh-cs-item span{display:block;font-size:10px;color:var(--sh-text-muted)}
    .mh-cs-item strong{font-size:12.5px;font-weight:800;color:#0F172A}
    .mh-svg-wrap{width:100%;padding-top:4px}
    .mh-svg{width:100%;height:auto;display:block}
    .mh-no-chart{margin:0;font-size:12.5px;color:var(--sh-text-muted);text-align:center;padding:12px 0}

    .mh-donut-wrap{display:grid;grid-template-columns:112px 1fr;gap:14px;align-items:center}
    .mh-donut-box{position:relative;width:108px;height:108px;margin:0 auto}
    .mh-donut-svg{width:108px;height:108px;transform:rotate(-90deg)}
    .mh-donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .mh-donut-center strong{font-size:19px;font-weight:800;color:#0F172A}
    .mh-donut-center span{font-size:10px;color:var(--sh-text-muted);font-weight:700}
    .mh-legend{display:flex;flex-direction:column;gap:8px}
    .mh-leg-row{border:none;background:transparent;padding:0;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:4px;width:100%}
    .mh-leg-top{display:flex;justify-content:space-between;align-items:center;font-size:11.5px}
    .mh-leg-lbl{display:inline-flex;align-items:center;gap:6px;color:var(--sh-text-secondary);font-weight:600}
    .mh-leg-lbl i{width:8px;height:8px;border-radius:50%;display:inline-block}
    .mh-leg-bar{height:5px;border-radius:999px;background:#F1F5F9;overflow:hidden}
    .mh-leg-bar div{height:100%;border-radius:999px}

    /* CONFRERES CAROUSEL */
    .mh-col-card{padding:14px;display:flex;flex-direction:column;gap:10px}
    .mh-col-top{display:flex;align-items:center;gap:10px}
    .mh-col-av{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#0D9488,#059669);color:#fff;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mh-col-top strong{display:block;font-size:13.5px;font-weight:800;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-col-top span{display:block;font-size:11.5px;font-weight:700;color:#0F766E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-col-star{display:inline-flex;align-items:center;gap:3px;padding:3px 7px;border-radius:999px;background:#FFFBEB;color:#B45309;font-size:11px;font-weight:800}
    .mh-col-meta{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:#64748B}
    .mh-link-btn{border:none;background:none;padding:0;font-family:inherit;font-size:12.5px;font-weight:800;color:#0F62FE;cursor:pointer}

    .mh-sec-head{display:flex;justify-content:space-between;align-items:center}
    .mh-sec-head h3{margin:0;font-size:16px;font-weight:800}
    .mh-sec-head span{font-size:12px;color:var(--sh-text-muted);font-weight:700}
    .mh-chip{border:1px solid #E2E8F0;background:#fff;padding:8px 14px;border-radius:999px;font-size:12px;font-weight:700;color:var(--sh-text-secondary);white-space:nowrap;cursor:pointer}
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
    .mh-ai-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:#EDF5FF;color:#0043CE;font-size:12px;font-weight:700}

    .mh-cta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .mh-util-row{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;padding-top:6px;border-top:1px solid #F1F5F9}
    .mh-util-btn{border:none;background:#F8FAFC;color:#475569;min-height:34px;border-radius:10px;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer}
    .mh-util-btn.danger{background:#FFF1F2;color:#E11D48}
  `]
})
export class MedecinHomeTabComponent implements OnInit {
  readonly Math = Math;

  @Input() medecinId = '';
  @Input() userNom = '';
  @Input() specialite = '';
  @Output() chatPatient = new EventEmitter<string>();
  @Output() openTab = new EventEmitter<'home' | 'planning' | 'patients' | 'messages' | 'more'>();
  @Output() openPatientsTab = new EventEmitter<any>();

  rdvs: any[] = [];
  colleagues: any[] = [];
  rxCount = 0;
  activeRxCount = 0;
  pendingRenewalsCount = 0;
  filter: 'EN_ATTENTE' | 'CONFIRME' | 'REPORT_PROPOSE' | 'ALL' = 'EN_ATTENTE';
  chartView: 'trend' | 'split' | 'rx' = 'trend';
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
        const arr = list || [];
        this.rxCount = arr.length;
        this.activeRxCount = arr.filter(rx => rx.status !== 'REVOKED').length;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.http.get<any[]>(`${environment.apiUrl}/api/chat/doctors`).subscribe({
      next: list => {
        this.colleagues = (list || []).filter(d => d.id !== this.medecinId);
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
      { label: 'Reportés', count: rep, color: '#6D28D9', filterKey: 'REPORT_PROPOSE' },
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

  get nextConsultation(): any | null {
    const confirmed = this.rdvs.filter(r => r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE');
    if (confirmed.length === 0) return null;
    const sorted = [...confirmed].sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
    return sorted[0];
  }

  get pendingCount(): number { return this.rdvs.filter(r => r.statut === 'EN_ATTENTE').length; }
  get confirmedCount(): number { return this.rdvs.filter(r => r.statut === 'CONFIRME').length; }
  get reportCount(): number { return this.rdvs.filter(r => r.statut === 'REPORT_PROPOSE').length; }
  get uniquePatients(): number { return new Set(this.rdvs.map(r => r.patientId).filter(Boolean)).size; }
  get confirmRate(): number { return this.rdvs.length > 0 ? Math.round((this.confirmedCount / this.rdvs.length) * 100) : 0; }
  get activeRxRate(): number { return this.rxCount > 0 ? Math.round((this.activeRxCount / this.rxCount) * 100) : 100; }
  get rxRingOffset(): number { return 263.89 * (1 - this.activeRxRate / 100); }

  get filteredRdvs(): any[] {
    if (this.filter === 'ALL') return this.rdvs;
    return this.rdvs.filter(r => r.statut === this.filter);
  }

  get visibleRdvs(): any[] {
    return this.filteredRdvs.slice(0, this.displayLimit);
  }

  getInitials(nom: string): string {
    return (nom || 'D').replace(/^Dr\.\s*/i, '').split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);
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
