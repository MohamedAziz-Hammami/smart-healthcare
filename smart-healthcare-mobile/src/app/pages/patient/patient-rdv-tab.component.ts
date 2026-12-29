import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { VideoCallService } from '../../core/video-call.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-rdv-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-info" *ngIf="toast">
      <app-icon name="info" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="pr-wrap">
      <div class="m-subhero">
        <div>
          <span class="m-subhero-eye">AGENDA MÉDICAL</span>
          <h2>Rendez-vous &amp; Vidéo</h2>
          <p>Gérez vos visites et réservez en 1 toucher</p>
        </div>
        <span class="m-subhero-badge">{{ rdvs.length }} RDV</span>
      </div>

      <div class="pr-seg">
        <button type="button" [class.active]="subTab === 'list'" (click)="subTab = 'list'">Mes RDV ({{ rdvs.length }})</button>
        <button type="button" [class.active]="subTab === 'book'" (click)="subTab = 'book'">Prendre RDV</button>
      </div>

      <!-- LIST & HISTORY -->
      <ng-container *ngIf="subTab === 'list'">
        <div class="m-hscroll">
          <button type="button" class="pr-chip" [class.active]="filter === 'upcoming'" (click)="filter = 'upcoming'">À venir</button>
          <button type="button" class="pr-chip" [class.active]="filter === 'history'" (click)="filter = 'history'">Historique</button>
          <button type="button" class="pr-chip" [class.active]="filter === 'all'" (click)="filter = 'all'">Tous</button>
        </div>

        <div *ngIf="filteredRdvs.length === 0" class="m-card pr-empty">
          <app-icon name="calendar" [size]="28"></app-icon>
          <h4>Aucun rendez-vous</h4>
          <p>Appuyez sur « Prendre RDV » pour réserver un créneau.</p>
        </div>

        <div class="pr-list">
          <div class="m-ticket pr-card" *ngFor="let r of filteredRdvs"
            [style.borderLeft]="r.statut === 'CONFIRME' ? '4px solid #00B89C' : r.statut === 'EN_ATTENTE' ? '4px solid #D97706' : r.statut === 'REPORT_PROPOSE' ? '4px solid #6D28D9' : '4px solid #E11D48'">
            <div class="pr-top">
              <div>
                <strong>Dr. {{ r.medecinNom }}</strong>
                <span>{{ r.specialite || 'Médecine' }}</span>
              </div>
              <span class="m-pill" [ngClass]="statusClass(r.statut)">{{ statusLabel(r.statut) }}</span>
            </div>

            <div class="m-ticket-perf"></div>

            <div class="pr-meta">
              <span><app-icon name="calendar" [size]="13"></app-icon> {{ r.date }}</span>
              <span><app-icon name="clock" [size]="13"></app-icon> {{ r.heure }}</span>
            </div>

            <p class="pr-motif" *ngIf="r.motif">{{ r.motif }}</p>

            <!-- RESCHEDULE PROPOSAL BY DOCTOR -->
            <div class="pr-report" *ngIf="r.statut === 'REPORT_PROPOSE'">
              <p>Le médecin propose ce nouvel horaire ({{ r.date }} à {{ r.heure }}). {{ r.noteMedecin || '' }}</p>
              <div style="display:flex;gap:8px">
                <button type="button" class="m-btn m-btn-success m-btn-sm" style="flex:1" (click)="acceptReport(r)">Accepter</button>
                <button type="button" class="m-btn m-btn-danger m-btn-sm" style="flex:1" (click)="rejectReport(r)">Refuser</button>
              </div>
            </div>

            <div class="pr-actions" *ngIf="r.statut === 'CONFIRME' || r.statut === 'EN_ATTENTE'">
              <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="chatDoc(r)">
                <app-icon name="message-square" [size]="14"></app-icon>
                <span>Message</span>
              </button>
              <button type="button" class="m-btn m-btn-teal m-btn-sm" (click)="callDoc(r)">
                <app-icon name="video" [size]="14"></app-icon>
                <span>Vidéo</span>
              </button>
              <button type="button" class="m-btn m-btn-danger m-btn-sm" (click)="cancelRdv(r)">Annuler</button>
            </div>
          </div>
        </div>
      </ng-container>

      <!-- BOOK NEW RDV -->
      <div *ngIf="subTab === 'book'" class="m-card pr-book">
        <h3>Réserver une consultation</h3>

        <label class="pr-lbl">Médecin</label>
        <select class="m-select" [(ngModel)]="selectedDocId" (change)="onDoctorPicked()">
          <option value="">Choisir un praticien...</option>
          <option *ngFor="let d of doctors" [value]="d.id">Dr. {{ d.nom }} — {{ d.specialite }}</option>
        </select>

        <ng-container *ngIf="selectedDocId">
          <label class="pr-lbl">Jours disponibles</label>
          <div *ngIf="dispos.length === 0" class="pr-no-slots">Aucune disponibilité publiée prochainement pour ce médecin.</div>
          <div class="m-hscroll" *ngIf="dispos.length > 0">
            <button type="button" class="pr-chip" *ngFor="let disp of dispos" [class.active]="selectedDate === disp.date" (click)="pickDate(disp)">
              {{ disp.date }}
            </button>
          </div>

          <ng-container *ngIf="availableSlots.length > 0">
            <label class="pr-lbl">Créneau horaire</label>
            <div class="pr-slots-grid">
              <button type="button" class="pr-slot" *ngFor="let s of availableSlots" [class.active]="selectedSlot === s" (click)="selectedSlot = s">
                {{ s }}
              </button>
            </div>
          </ng-container>

          <label class="pr-lbl">Motif de consultation</label>
          <textarea class="m-textarea" [(ngModel)]="motif" placeholder="Décrivez brièvement votre besoin..."></textarea>

          <div class="pr-ai-box" *ngIf="pendingAiData">
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700">
              <input type="checkbox" [(ngModel)]="shareAi" />
              <span>Partager le pré-diagnostic IA ({{ pendingAiData.aiDiagnosis }})</span>
            </label>
          </div>

          <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="booking || !selectedDate || !selectedSlot" (click)="submitBooking()">
            <app-icon name="check-circle" [size]="17"></app-icon>
            <span>{{ booking ? 'Enregistrement...' : 'Confirmer le rendez-vous' }}</span>
          </button>
        </ng-container>
      </div>
    </div>
  `,
  styles: [`
    .pr-wrap{display:flex;flex-direction:column;gap:14px}
    .pr-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:5px;border-radius:16px;background:#E2E8F0}
    .pr-seg button{border:none;min-height:40px;border-radius:12px;background:transparent;font-weight:700;font-size:13px;color:#475569;cursor:pointer;transition:all .18s ease}
    .pr-seg button.active{background:#FFFFFF;color:#4F46E5;font-weight:800;box-shadow:0 4px 12px rgba(15,23,42,.08)}
    .pr-chip{border:none;background:#fff;padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:700;color:var(--sh-text-secondary);white-space:nowrap;cursor:pointer;box-shadow:0 4px 12px rgba(15,23,42,.05)}
    .pr-chip.active{background:#4F46E5;color:#fff}
    .pr-empty{padding:34px 18px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:6px}
    .pr-list{display:flex;flex-direction:column;gap:11px}
    .pr-card{padding:15px;display:flex;flex-direction:column;gap:6px}
    .pr-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
    .pr-top strong{display:block;font-size:15.5px;font-weight:800}
    .pr-top span{font-size:12px;color:var(--sh-primary);font-weight:700}
    .pr-meta{display:flex;gap:14px;font-size:12.5px;color:var(--sh-text);font-weight:700}
    .pr-meta span{display:inline-flex;align-items:center;gap:5px}
    .pr-motif{margin:2px 0 0;font-size:12.5px;color:var(--sh-text-muted)}
    .pr-report{padding:11px;border-radius:14px;background:#FFFBEB;border:1px solid #FDE68A;font-size:12.5px;display:flex;flex-direction:column;gap:8px;margin-top:4px}
    .pr-report p{margin:0}
    .pr-actions{display:flex;gap:8px;flex-wrap:wrap;padding-top:6px}
    .pr-book{padding:18px;display:flex;flex-direction:column;gap:11px}
    .pr-book h3{margin:0;font-size:17.5px;font-weight:800}
    .pr-lbl{font-size:12px;font-weight:700;color:var(--sh-text-secondary)}
    .pr-no-slots{padding:11px;border-radius:13px;background:#F8FAFC;font-size:12.5px;color:var(--sh-text-muted)}
    .pr-slots-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .pr-slot{min-height:40px;border-radius:12px;border:1.5px solid var(--sh-border);background:#F8FAFC;font-weight:700;font-size:13px;cursor:pointer}
    .pr-slot.active{background:#060B16;border-color:#060B16;color:#00E5C0;box-shadow:0 6px 14px rgba(6,11,22,.2)}
    .pr-ai-box{padding:10px;border-radius:12px;background:var(--sh-primary-soft);color:var(--sh-primary)}
  `]
})
export class PatientRdvTabComponent implements OnInit, OnChanges {
  @Input() userId = '';
  @Input() userNom = '';
  @Input() preselectedDoctor: any = null;
  @Input() pendingAiData: any = null;
  @Output() chatWithDoctor = new EventEmitter<string>();

  subTab: 'list' | 'book' = 'list';
  filter: 'upcoming' | 'history' | 'all' = 'upcoming';
  rdvs: any[] = [];
  doctors: any[] = [];
  dispos: any[] = [];

  selectedDocId = '';
  selectedDate = '';
  availableSlots: string[] = [];
  selectedSlot = '';
  motif = '';
  shareAi = true;
  booking = false;
  toast = '';

  constructor(private http: HttpClient, private callService: VideoCallService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadRdvs();
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: list => {
        this.doctors = (list || []).filter(d => (d.statut || '').toUpperCase() === 'ACTIF');
        if (this.preselectedDoctor?.id) this.applyPreselected();
        this.cdr.detectChanges();
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['preselectedDoctor'] || changes['pendingAiData']) && this.preselectedDoctor?.id) {
      this.applyPreselected();
    }
  }

  private applyPreselected(): void {
    this.subTab = 'book';
    this.selectedDocId = this.preselectedDoctor.id;
    this.onDoctorPicked();
  }

  loadRdvs(): void {
    if (!this.userId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/patient/${this.userId}`).subscribe({
      next: list => {
        this.rdvs = (list || []).sort((a, b) => (b.date + b.heure).localeCompare(a.date + a.heure));
        this.cdr.detectChanges();
      }
    });
  }

  get filteredRdvs(): any[] {
    if (this.filter === 'upcoming') return this.rdvs.filter(r => ['CONFIRME', 'EN_ATTENTE', 'REPORT_PROPOSE'].includes(r.statut));
    if (this.filter === 'history') return this.rdvs.filter(r => !['CONFIRME', 'EN_ATTENTE', 'REPORT_PROPOSE'].includes(r.statut));
    return this.rdvs;
  }

  onDoctorPicked(): void {
    this.selectedDate = '';
    this.availableSlots = [];
    this.selectedSlot = '';
    if (!this.selectedDocId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/disponibilites/medecin/${this.selectedDocId}`).subscribe({
      next: list => {
        const d = new Date();
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        this.dispos = (list || [])
          .filter(x => x.creneaux?.length > 0 && (!x.date || x.date >= today))
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 21);
        if (this.dispos.length > 0) this.pickDate(this.dispos[0]);
        this.cdr.detectChanges();
      }
    });
  }

  pickDate(disp: any): void {
    this.selectedDate = disp.date;
    this.availableSlots = disp.creneaux || [];
    this.selectedSlot = this.availableSlots[0] || '';
  }

  submitBooking(): void {
    const doc = this.doctors.find(d => d.id === this.selectedDocId);
    if (!doc || !this.selectedDate || !this.selectedSlot) return;
    this.booking = true;
    const body: any = {
      patientId: this.userId,
      patientNom: this.userNom,
      medecinId: doc.id,
      medecinNom: doc.nom,
      specialite: doc.specialite,
      date: this.selectedDate,
      heure: this.selectedSlot,
      motif: this.motif || 'Consultation médicale'
    };
    if (this.pendingAiData && this.shareAi) {
      body.shareAiDiagnosis = true;
      body.aiDiagnosis = this.pendingAiData.aiDiagnosis;
      body.aiConfidence = this.pendingAiData.aiConfidence;
      body.symptomsReported = this.pendingAiData.symptomsReported;
      body.aiTriageLevel = this.pendingAiData.aiTriageLevel;
    }
    this.http.post(`${environment.apiUrl}/api/rendezvous`, body).subscribe({
      next: () => {
        this.booking = false;
        this.motif = '';
        this.subTab = 'list';
        this.loadRdvs();
        this.flash('Rendez-vous demandé avec succès !');
      },
      error: err => {
        this.booking = false;
        this.flash(typeof err?.error === 'string' ? err.error : (err?.error?.message || 'Créneau non disponible.'));
      }
    });
  }

  cancelRdv(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/annuler?initiator=patient`, {}).subscribe({
      next: () => { this.loadRdvs(); this.flash('Rendez-vous annulé.'); }
    });
  }

  acceptReport(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/accepter-report`, {}).subscribe({
      next: () => { this.loadRdvs(); this.flash('Nouvel horaire confirmé.'); }
    });
  }

  rejectReport(r: any): void {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${r.id}/refuser-report`, {}).subscribe({
      next: () => { this.loadRdvs(); this.flash('Proposition refusée.'); }
    });
  }

  chatDoc(r: any): void {
    if (r.medecinId) this.chatWithDoctor.emit(r.medecinId);
  }

  callDoc(r: any): void {
    if (!r.medecinId) return;
    this.callService.startCallWithPartner({
      partnerId: r.medecinId,
      partnerNom: r.medecinNom,
      partnerRole: 'MEDECIN',
      partnerSpecialite: r.specialite || ''
    }, 'VIDEO');
  }

  statusLabel(st: string): string {
    switch (st) {
      case 'CONFIRME': return 'Confirmé';
      case 'EN_ATTENTE': return 'En attente';
      case 'REPORT_PROPOSE': return 'Report proposé';
      case 'ANNULE': return 'Annulé';
      case 'ABSENT': return 'Absent';
      default: return st || '—';
    }
  }

  statusClass(st: string): string {
    switch (st) {
      case 'CONFIRME': return 'm-pill-green';
      case 'EN_ATTENTE': return 'm-pill-amber';
      case 'REPORT_PROPOSE': return 'm-pill-purple';
      case 'ANNULE':
      case 'ABSENT': return 'm-pill-red';
      default: return 'm-pill-muted';
    }
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3400);
  }
}
