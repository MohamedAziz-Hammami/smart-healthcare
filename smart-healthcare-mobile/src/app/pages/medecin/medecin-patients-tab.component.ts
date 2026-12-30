import { Component, Input, OnChanges, OnInit, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-patients-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, QrCodeComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="mpt-wrap">
      <div class="m-subhero">
        <div>
          <span class="m-subhero-eye">SUIVI PATIENTS</span>
          <h2>Dossiers &amp; Ordonnances</h2>
          <p>Prescriptions QR signées et renouvellements 1-clic</p>
        </div>
        <span class="m-subhero-badge">{{ patients.length }} suivis</span>
      </div>

      <div class="mpt-seg">
        <button type="button" [class.active]="sub === 'patients'" (click)="sub = 'patients'">Patients</button>
        <button type="button" [class.active]="sub === 'renewals'" (click)="sub = 'renewals'">Renouvel. ({{ pendingRenewals.length }})</button>
        <button type="button" [class.active]="sub === 'presc'" (click)="sub = 'presc'">Ordonnances</button>
      </div>

      <!-- PATIENTS DIRECTORY -->
      <ng-container *ngIf="sub === 'patients'">
        <div class="mpt-search">
          <app-icon name="search" [size]="16"></app-icon>
          <input type="text" [(ngModel)]="search" placeholder="Rechercher un patient..." />
        </div>

        <div class="m-card mpt-row" *ngFor="let p of filteredPatients" (click)="openPatientSheet(p)">
          <div class="mpt-av">{{ (p.nom || 'P')[0] }}</div>
          <div style="flex:1">
            <strong>{{ p.nom }}</strong>
            <span>{{ p.telephone || 'Dossier médical & ordonnance QR' }}</span>
          </div>
          <app-icon name="chevron-right" [size]="18"></app-icon>
        </div>
      </ng-container>

      <!-- 1-CLICK RENEWALS -->
      <ng-container *ngIf="sub === 'renewals'">
        <div *ngIf="pendingRenewals.length === 0" class="m-card mpt-empty">Aucune demande de renouvellement en attente.</div>
        <div class="m-card mpt-ren" *ngFor="let req of pendingRenewals">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>{{ req.patientNom }}</strong>
            <span class="m-pill m-pill-blue" *ngIf="req.verificationCode">{{ req.verificationCode }}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <span class="m-pill m-pill-muted" *ngFor="let m of (req.medicaments || [])">{{ m }}</span>
          </div>
          <div style="font-size:12px;color:var(--sh-text-muted)">{{ req.posologie }} · {{ req.duree }}</div>
          <div style="display:flex;gap:8px">
            <button type="button" class="m-btn m-btn-danger m-btn-sm" style="flex:1" (click)="rejectRenewal(req)">Refuser</button>
            <button type="button" class="m-btn m-btn-primary m-btn-sm" style="flex:2" (click)="approveRenewal(req)">Renouveler (nouveau QR)</button>
          </div>
        </div>
      </ng-container>

      <!-- PRESCRIPTIONS -->
      <ng-container *ngIf="sub === 'presc'">
        <div class="m-card mpt-rx" *ngFor="let rx of prescriptions" (click)="selectedRx = rx">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>{{ rx.patientNom }}</strong>
            <span class="m-pill" [ngClass]="rx.status === 'REVOKED' ? 'm-pill-red' : 'm-pill-green'">{{ rx.status || 'ACTIVE' }}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <span class="m-pill m-pill-blue" *ngFor="let m of (rx.medicaments || [])">{{ m }}</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--sh-text-muted)">
            <span>{{ rx.verificationCode }}</span>
            <span>{{ rx.date }}</span>
          </div>
        </div>
      </ng-container>
    </div>

    <!-- PATIENT DOSSIER + CREATE RX SHEET -->
    <div class="m-sheet-backdrop" *ngIf="activePatient" (click)="activePatient = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>{{ activePatient.nom }}</h3>

        <div class="mpt-allergy-alert" *ngIf="dossierForm.allergies">
          <app-icon name="alert-triangle" [size]="15"></app-icon>
          <span>Allergies déclarées : <strong>{{ dossierForm.allergies }}</strong></span>
        </div>

        <div class="mpt-seg2">
          <button type="button" [class.active]="sheetMode === 'rx'" (click)="sheetMode = 'rx'">Nouvelle Ordonnance QR</button>
          <button type="button" [class.active]="sheetMode === 'dossier'" (click)="sheetMode = 'dossier'">Dossier Médical</button>
        </div>

        <ng-container *ngIf="sheetMode === 'rx'">
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <div class="m-hscroll">
              <button type="button" class="mpt-chip" *ngFor="let qm of quickMeds" (click)="appendQuickMed(qm)">+ {{ qm }}</button>
            </div>
            <input type="text" class="m-input" [(ngModel)]="rxForm.medsText" placeholder="Médicaments (séparés par virgule)" />
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              <button type="button" class="mpt-chip" *ngFor="let m of ['Matin', 'Midi', 'Soir', 'Nuit']" [class.active]="rxMoments.includes(m)" (click)="toggleMoment(m)">{{ m }}</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <select class="m-select" [(ngModel)]="rxForm.meal">
                <option value="Après les repas">Après les repas</option>
                <option value="Avant les repas">Avant les repas</option>
                <option value="Pendant les repas">Pendant les repas</option>
                <option value="À jeun">À jeun</option>
              </select>
              <select class="m-select" [(ngModel)]="rxForm.duree">
                <option value="5 jours">5 jours</option>
                <option value="7 jours">7 jours</option>
                <option value="10 jours">10 jours</option>
                <option value="14 jours">14 jours</option>
                <option value="1 mois">1 mois</option>
              </select>
            </div>
            <textarea class="m-textarea" [(ngModel)]="rxForm.notes" placeholder="Recommandations patient..."></textarea>
            <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="createRx()">Signer &amp; Envoyer QR + E-mail</button>
          </div>
        </ng-container>

        <ng-container *ngIf="sheetMode === 'dossier'">
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <input type="text" class="m-input" [(ngModel)]="dossierForm.groupeSanguin" placeholder="Groupe sanguin (ex: O+)" />
            <input type="text" class="m-input" [(ngModel)]="dossierForm.allergies" placeholder="Allergies connues" />
            <textarea class="m-textarea" [(ngModel)]="dossierForm.antecedents" placeholder="Antécédents médicaux"></textarea>
            <textarea class="m-textarea" [(ngModel)]="dossierForm.traitementActuel" placeholder="Traitement en cours"></textarea>
            <button type="button" class="m-btn m-btn-success" style="width:100%" (click)="saveDossier()">Enregistrer dossier</button>
          </div>
        </ng-container>
      </div>
    </div>

    <!-- RX QR MODAL -->
    <div class="m-sheet-backdrop" *ngIf="selectedRx" (click)="selectedRx = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px">
          <span class="m-pill m-pill-blue">ORDONNANCE SIGNÉE HMAC-SHA256</span>
          <app-qr-code [value]="getRxUrl(selectedRx)" [size]="150"></app-qr-code>
          <strong>{{ selectedRx.verificationCode }}</strong>
          <span style="font-size:13px">{{ selectedRx.patientNom }} · {{ selectedRx.posologie }}</span>
        </div>
        <button *ngIf="selectedRx.status !== 'REVOKED'" type="button" class="m-btn m-btn-danger" style="width:100%;margin-top:14px" (click)="revokeRx(selectedRx)">
          Révoquer l'ordonnance QR
        </button>
      </div>
    </div>
  `,
  styles: [`
    .mpt-wrap{display:flex;flex-direction:column;gap:14px}
    .mpt-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:14px;background:#F1F5F9;border:1px solid #E2E8F0}
    .mpt-seg button{border:none;min-height:38px;border-radius:10px;background:transparent;font-weight:700;font-size:12px;color:#64748B;cursor:pointer;transition:all .18s ease}
    .mpt-seg button.active{background:#FFFFFF;color:#0F62FE;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .mpt-seg2{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:13px;background:#F1F5F9;border:1px solid #E2E8F0;margin-top:8px}
    .mpt-seg2 button{border:none;min-height:36px;border-radius:9px;background:transparent;font-weight:700;font-size:12px;color:#64748B;cursor:pointer}
    .mpt-seg2 button.active{background:#FFFFFF;color:#0F62FE;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .mpt-search{display:flex;align-items:center;gap:9px;padding:0 15px;height:46px;border-radius:14px;background:#fff;border:1px solid #E2E8F0;color:var(--sh-text-muted);box-shadow:var(--sh-shadow-sm)}
    .mpt-search input{border:none;outline:none;flex:1;font-size:14px;background:transparent}
    .mpt-row{padding:13px 14px;display:flex;align-items:center;gap:12px;cursor:pointer}
    .mpt-av{width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0F62FE,#0284C7);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
    .mpt-row strong{display:block;font-size:15px;font-weight:800}
    .mpt-row span{font-size:12px;color:var(--sh-text-muted)}
    .mpt-empty{padding:28px;text-align:center;color:var(--sh-text-muted)}
    .mpt-ren,.mpt-rx{padding:15px;display:flex;flex-direction:column;gap:8px;cursor:pointer}
    .mpt-chip{border:1px solid #E2E8F0;background:#fff;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:700;color:#475569;white-space:nowrap;cursor:pointer}
    .mpt-chip.active{background:#0F62FE;border-color:#0F62FE;color:#FFFFFF}
    .mpt-allergy-alert{display:flex;align-items:center;gap:7px;padding:9px 12px;border-radius:12px;background:var(--sh-rose-soft);color:var(--sh-rose);font-size:12px;margin-top:6px;border:1px solid #FECDD3}
  `]
})
export class MedecinPatientsTabComponent implements OnInit, OnChanges {
  @Input() medecinId = '';
  @Input() userNom = '';
  @Input() intent: any = null;

  sub: 'patients' | 'renewals' | 'presc' = 'patients';
  patients: any[] = [];
  renewals: any[] = [];
  prescriptions: any[] = [];
  search = '';

  activePatient: any = null;
  sheetMode: 'rx' | 'dossier' = 'rx';
  dossierForm: any = { groupeSanguin: '', allergies: '', antecedents: '', traitementActuel: '' };
  rxMoments = ['Matin', 'Soir'];
  rxForm = { medsText: '', meal: 'Après les repas', duree: '7 jours', notes: '' };
  selectedRx: any = null;
  toast = '';

  readonly quickMeds = ['Amoxicilline 1g', 'Doliprane 1000mg', 'Bisoprolol 5mg', 'Oméprazole 20mg', 'Amlodipine 5mg'];

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadAll();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['intent'] && this.intent) {
      if (this.intent.sub === 'renewals') this.sub = 'renewals';
      else if (this.intent.sub === 'presc') this.sub = 'presc';
      else if (this.intent.sub === 'patients') this.sub = 'patients';
      else if (this.intent.patientId) {
        this.openPatientSheet({ id: this.intent.patientId, nom: this.intent.patientNom || 'Patient' });
        if (this.intent.prefillMeds) this.rxForm.medsText = this.intent.prefillMeds;
      }
    }
  }

  loadAll(): void {
    this.http.get<any[]>(`${environment.apiUrl}/api/chat/patients`).subscribe({
      next: list => { this.patients = list || []; this.cdr.detectChanges(); },
      error: () => {}
    });
    if (this.medecinId) {
      this.http.get<any[]>(`${environment.apiUrl}/api/medication-tracker/renewals/medecin/${this.medecinId}`).subscribe({
        next: list => { this.renewals = list || []; this.cdr.detectChanges(); }
      });
      this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/medecin/${this.medecinId}`).subscribe({
        next: list => { this.prescriptions = (list || []).sort((a, b) => (b.date || '').localeCompare(a.date || '')); this.cdr.detectChanges(); }
      });
    }
  }

  get filteredPatients(): any[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.patients.filter(p => (p.nom || '').toLowerCase().includes(q)) : this.patients;
  }

  get pendingRenewals(): any[] {
    return this.renewals.filter(r => r.status === 'EN_ATTENTE');
  }

  openPatientSheet(p: any): void {
    this.activePatient = p;
    this.sheetMode = 'rx';
    this.dossierForm = { groupeSanguin: '', allergies: '', antecedents: '', traitementActuel: '' };
    this.http.get<any>(`${environment.apiUrl}/api/dossier-medical/patient/${p.id}`).subscribe({
      next: d => {
        if (d) this.dossierForm = { groupeSanguin: d.groupeSanguin || '', allergies: d.allergies || '', antecedents: d.antecedents || '', traitementActuel: d.traitementActuel || '' };
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  appendQuickMed(qm: string): void {
    const curr = this.rxForm.medsText.trim();
    if (!curr) this.rxForm.medsText = qm;
    else if (!curr.includes(qm)) this.rxForm.medsText = `${curr}, ${qm}`;
  }

  saveDossier(): void {
    if (!this.activePatient) return;
    this.http.put(`${environment.apiUrl}/api/dossier-medical/patient/${this.activePatient.id}`, {
      patientNom: this.activePatient.nom,
      ...this.dossierForm
    }).subscribe({
      next: () => this.flash('Dossier médical mis à jour.')
    });
  }

  toggleMoment(m: string): void {
    if (this.rxMoments.includes(m)) this.rxMoments = this.rxMoments.filter(x => x !== m);
    else this.rxMoments = [...this.rxMoments, m];
  }

  createRx(): void {
    if (!this.activePatient) return;
    const meds = this.rxForm.medsText.split(',').map(x => x.trim()).filter(Boolean);
    if (!meds.length) { this.flash('Saisissez au moins un médicament.'); return; }
    const momentsStr = this.rxMoments.length ? this.rxMoments.join(' et ') : 'Matin et Soir';
    this.http.post(`${environment.apiUrl}/api/prescriptions`, {
      medecinId: this.medecinId,
      medecinNom: this.userNom,
      patientId: this.activePatient.id,
      patientNom: this.activePatient.nom,
      type: 'sent',
      medicaments: meds,
      posologie: `${momentsStr} — ${this.rxForm.meal}`,
      duree: this.rxForm.duree,
      notes: this.rxForm.notes
    }).subscribe({
      next: () => {
        this.activePatient = null;
        this.rxForm.medsText = '';
        this.rxForm.notes = '';
        this.loadAll();
        this.flash('Ordonnance QR signée et e-mail patient envoyé !');
      }
    });
  }

  approveRenewal(req: any): void {
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/renewals/${req.id}/approve`, {
      comment: 'Renouvellement validé depuis mobile.'
    }).subscribe({
      next: res => { this.loadAll(); this.flash(`Nouveau QR créé : ${res?.prescription?.verificationCode || 'OK'}`); }
    });
  }

  rejectRenewal(req: any): void {
    this.http.post(`${environment.apiUrl}/api/medication-tracker/renewals/${req.id}/reject`, {
      comment: 'Consultation de contrôle requise.'
    }).subscribe({
      next: () => { this.loadAll(); this.flash('Demande refusée.'); }
    });
  }

  getRxUrl(rx: any): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/verify?rx=${rx.verificationCode || rx.id}`;
  }

  revokeRx(rx: any): void {
    this.http.post(`${environment.apiUrl}/api/prescriptions/${rx.id}/revoke`, {}).subscribe({
      next: () => { this.selectedRx = null; this.loadAll(); this.flash('Ordonnance révoquée.'); }
    });
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3200);
  }
}
