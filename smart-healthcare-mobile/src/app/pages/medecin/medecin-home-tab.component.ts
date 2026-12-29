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
      <div class="mh-hero">
        <span class="mh-eyebrow">CABINET MÉDICAL MOBILE</span>
        <h2>Dr. {{ userNom }}</h2>
        <p>{{ specialite || 'Praticien vérifié' }}</p>

        <div class="mh-kpis">
          <div class="mh-kpi"><span>En attente</span><strong>{{ pendingCount }}</strong></div>
          <div class="mh-kpi"><span>Confirmés</span><strong>{{ confirmedCount }}</strong></div>
          <div class="mh-kpi"><span>Patients</span><strong>{{ uniquePatients }}</strong></div>
          <div class="mh-kpi" (click)="openPatientsTab.emit({ sub: 'renewals' })">
            <span>Renouvel.</span><strong>{{ pendingRenewalsCount }}</strong>
          </div>
        </div>
      </div>

      <div class="m-snap-row">
        <div class="m-snap-card mh-slide mh-sl-1" (click)="openPatientsTab.emit({ sub: 'renewals' })">
          <div class="mh-sl-top"><span>RENOUVELLEMENTS</span><app-icon name="refresh" [size]="17"></app-icon></div>
          <strong>{{ pendingRenewalsCount }} demande(s) en attente</strong>
          <p>Approuvez et générez un nouveau QR pharmacie en 1 seul toucher.</p>
        </div>
        <div class="m-snap-card mh-slide mh-sl-2" (click)="openPatientsTab.emit({ sub: 'patients' })">
          <div class="mh-sl-top"><span>DOSSIERS &amp; RX</span><app-icon name="qr-code" [size]="17"></app-icon></div>
          <strong>Ordonnances QR &amp; Allergies</strong>
          <p>Consultez vos dossiers patients et prescrivez avec alerte e-mail auto.</p>
        </div>
      </div>

      <div class="m-hscroll">
        <button type="button" class="mh-chip" [class.active]="filter === 'EN_ATTENTE'" (click)="filter = 'EN_ATTENTE'">En attente ({{ pendingCount }})</button>
        <button type="button" class="mh-chip" [class.active]="filter === 'CONFIRME'" (click)="filter = 'CONFIRME'">Confirmés ({{ confirmedCount }})</button>
        <button type="button" class="mh-chip" [class.active]="filter === 'ALL'" (click)="filter = 'ALL'">Tous ({{ rdvs.length }})</button>
      </div>

      <div *ngIf="filteredRdvs.length === 0" class="m-card mh-empty">
        <app-icon name="calendar" [size]="28"></app-icon>
        <h4>Aucun rendez-vous dans cette vue</h4>
      </div>

      <div class="mh-list">
        <div class="m-card mh-rdv-card" *ngFor="let r of filteredRdvs"
          [style.borderLeft]="r.statut === 'CONFIRME' ? '4px solid #059669' : r.statut === 'EN_ATTENTE' ? '4px solid #D97706' : r.statut === 'REPORT_PROPOSE' ? '4px solid #6D28D9' : '4px solid #DC2626'">
          <div class="mh-rdv-top">
            <div>
              <strong>{{ r.patientNom }}</strong>
              <span>{{ r.date }} à {{ r.heure }}</span>
            </div>
            <span class="m-pill" [ngClass]="r.statut === 'CONFIRME' ? 'm-pill-green' : r.statut === 'EN_ATTENTE' ? 'm-pill-amber' : r.statut === 'REPORT_PROPOSE' ? 'm-pill-purple' : 'm-pill-red'">
              {{ r.statut }}
            </span>
          </div>

          <p class="mh-motif" *ngIf="r.motif">{{ r.motif }}</p>

          <div class="mh-ai-pill" *ngIf="r.shareAiDiagnosis && r.aiDiagnosis">
            <app-icon name="brain-circuit" [size]="14"></app-icon>
            <span>Pré-diagnostic IA : {{ r.aiDiagnosis }} ({{ ((r.aiConfidence || 0) * 100).toFixed(0) }}%)</span>
          </div>

          <div class="mh-actions">
            <button *ngIf="r.statut === 'EN_ATTENTE'" type="button" class="m-btn m-btn-success m-btn-sm" (click)="confirmRdv(r)">Confirmer</button>
            <button *ngIf="r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRME'" type="button" class="m-btn m-btn-outline m-btn-sm" (click)="openReport(r)">Reporter</button>
            <button *ngIf="r.statut === 'CONFIRME'" type="button" class="m-btn m-btn-outline m-btn-sm" (click)="markAbsent(r)">Absent</button>
            <button *ngIf="r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRME'" type="button" class="m-btn m-btn-danger m-btn-sm" (click)="cancelRdv(r)">Annuler</button>
          </div>

          <div class="mh-actions-sec">
            <button type="button" class="m-btn m-btn-teal m-btn-sm" (click)="callPatient(r)">
              <app-icon name="video" [size]="14"></app-icon>
              <span>Appel vidéo</span>
            </button>
            <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="chatPatient.emit(r.patientId)">
              <app-icon name="message-square" [size]="14"></app-icon>
              <span>Message</span>
            </button>
            <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="openDossier(r)">
              <app-icon name="clipboard-list" [size]="14"></app-icon>
              <span>Dossier / Rx</span>
            </button>
          </div>
        </div>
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
          <div style="display:flex;gap:10px">
            <button type="button" class="m-btn m-btn-outline" style="flex:1" (click)="reportTarget = null">Annuler</button>
            <button type="button" class="m-btn m-btn-primary" style="flex:1" (click)="sendReport()">Envoyer proposition</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .mh-wrap{display:flex;flex-direction:column;gap:14px}
    .mh-hero{position:relative;overflow:hidden;padding:20px 18px;border-radius:28px;background:linear-gradient(135deg,#4338CA 0%,#4F46E5 50%,#0EA5E9 100%);color:#fff;box-shadow:0 20px 44px -12px rgba(79,70,229,.42)}
    .mh-hero::before{content:'';position:absolute;width:180px;height:180px;right:-40px;top:-60px;border-radius:50%;background:rgba(255,255,255,.16);pointer-events:none}
    .mh-eyebrow{font-size:9.5px;font-weight:800;letter-spacing:.14em;color:rgba(255,255,255,.82)}
    .mh-hero h2{margin:3px 0 3px;font-size:21.5px;font-weight:800}
    .mh-hero p{margin:0 0 14px;font-size:12.5px;color:rgba(255,255,255,.9)}
    .mh-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .mh-kpi{padding:10px 6px;border-radius:15px;background:rgba(255,255,255,.16);text-align:center;cursor:pointer}
    .mh-kpi span{display:block;font-size:10px;color:rgba(255,255,255,.88)}
    .mh-kpi strong{font-size:17.5px;font-weight:800;color:#fff}
    .mh-slide{padding:16px;border-radius:22px;color:#fff;display:flex;flex-direction:column;gap:5px;cursor:pointer;box-shadow:0 14px 28px -10px rgba(79,70,229,.3)}
    .mh-sl-1{background:linear-gradient(135deg,#4F46E5,#0EA5E9)}
    .mh-sl-2{background:linear-gradient(135deg,#0D9488,#10B981)}
    .mh-sl-top{display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:800;letter-spacing:.1em;color:rgba(255,255,255,.88)}
    .mh-slide strong{font-size:15px;font-weight:800}
    .mh-slide p{margin:0;font-size:12px;line-height:1.4;color:rgba(255,255,255,.9)}
    .mh-chip{border:none;background:#fff;padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:700;color:var(--sh-text-secondary);white-space:nowrap;cursor:pointer;box-shadow:0 4px 12px rgba(15,23,42,.05)}
    .mh-chip.active{background:#4F46E5;color:#fff;box-shadow:0 6px 14px rgba(79,70,229,.28)}
    .mh-empty{padding:32px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:6px}
    .mh-list{display:flex;flex-direction:column;gap:11px}
    .mh-rdv-card{padding:15px;display:flex;flex-direction:column;gap:9px}
    .mh-rdv-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
    .mh-rdv-top strong{display:block;font-size:15.5px;font-weight:800}
    .mh-rdv-top span{font-size:12px;color:var(--sh-text-muted)}
    .mh-motif{margin:0;font-size:12.5px;color:var(--sh-text-secondary)}
    .mh-ai-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:#EFF6FF;color:#1D4ED8;font-size:12px;font-weight:700;border:1px solid #BFDBFE}
    .mh-actions,.mh-actions-sec{display:flex;flex-wrap:wrap;gap:7px}
  `]
})
export class MedecinHomeTabComponent implements OnInit {
  @Input() medecinId = '';
  @Input() userNom = '';
  @Input() specialite = '';
  @Output() chatPatient = new EventEmitter<string>();
  @Output() openPatientsTab = new EventEmitter<any>();

  rdvs: any[] = [];
  pendingRenewalsCount = 0;
  filter: 'EN_ATTENTE' | 'CONFIRME' | 'ALL' = 'EN_ATTENTE';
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
  }

  get pendingCount(): number { return this.rdvs.filter(r => r.statut === 'EN_ATTENTE').length; }
  get confirmedCount(): number { return this.rdvs.filter(r => r.statut === 'CONFIRME').length; }
  get uniquePatients(): number { return new Set(this.rdvs.map(r => r.patientId).filter(Boolean)).size; }
  get filteredRdvs(): any[] {
    if (this.filter === 'ALL') return this.rdvs;
    return this.rdvs.filter(r => r.statut === this.filter);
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
    this.callService.startCallWithPartner({
      partnerId: r.patientId,
      partnerNom: r.patientNom,
      partnerRole: 'PATIENT'
    }, 'VIDEO');
  }

  openDossier(r: any): void {
    this.openPatientsTab.emit({ patientId: r.patientId, patientNom: r.patientNom });
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3200);
  }
}
