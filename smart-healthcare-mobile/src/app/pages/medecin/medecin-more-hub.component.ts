import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { AuthSessionService } from '../../core/auth-session.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-more-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="mmh-wrap">
      <div class="m-subhero" style="background:linear-gradient(145deg,#0F172A 0%,#312E81 60%,#4F46E5 100%)">
        <div>
          <span class="m-subhero-eye">COPILOTE CLINIQUE</span>
          <h2>Assistant SOAP IA &amp; Profil</h2>
          <p>Notes S/O/A/P, alertes allergies &amp; gestion cabinet</p>
        </div>
        <span class="m-subhero-badge">IA Active</span>
      </div>

      <div class="mmh-seg">
        <button type="button" [class.active]="view === 'ai'" (click)="view = 'ai'">Copilot IA &amp; SOAP</button>
        <button type="button" [class.active]="view === 'profile'" (click)="view = 'profile'">Mon Profil</button>
      </div>

      <!-- COPILOT AI & SOAP NOTE -->
      <ng-container *ngIf="view === 'ai'">
        <div class="m-card mmh-box">
          <h3>Assistant Prescription &amp; SOAP</h3>
          <select class="m-select" [(ngModel)]="selectedPatientId">
            <option value="">Patient (pour vérification allergies dossier)</option>
            <option *ngFor="let p of patients" [value]="p.id">{{ p.nom }}</option>
          </select>
          <input type="text" class="m-input" [(ngModel)]="diagnosis" placeholder="Pathologie (ex: Pneumonia, Hypertension, Migraine)" />
          <input type="text" class="m-input" [(ngModel)]="symptomsText" placeholder="Symptômes observés (ex: fièvre, toux)" />

          <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="aiBusy || !diagnosis.trim()" (click)="generateSoap()">
            <app-icon name="brain-circuit" [size]="17"></app-icon>
            <span>{{ aiBusy ? 'Génération IA...' : 'Générer Note SOAP & Alertes Allergies' }}</span>
          </button>
        </div>

        <div class="m-card mmh-box" *ngIf="soapRes">
          <div class="mmh-alert" *ngFor="let al of (soapRes.safetyAlerts || [])">
            <app-icon name="alert-triangle" [size]="16"></app-icon>
            <div>
              <strong>{{ al.title }}</strong>
              <p>{{ al.detail }}</p>
            </div>
          </div>

          <h4>Synthèse SOAP Structurée</h4>
          <div class="mmh-soap-card"><strong>S (Subjectif)</strong><p>{{ soapRes.soap?.subjective }}</p></div>
          <div class="mmh-soap-card"><strong>O (Objectif)</strong><p>{{ soapRes.soap?.objective }}</p></div>
          <div class="mmh-soap-card"><strong>A (Évaluation)</strong><p>{{ soapRes.soap?.assessment }}</p></div>
          <div class="mmh-soap-card"><strong>P (Plan)</strong><p>{{ soapRes.soap?.plan }}</p></div>

          <div *ngIf="soapRes.suggestedMedications?.length">
            <h4>Médicaments suggérés</h4>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              <span class="m-pill m-pill-blue" *ngFor="let m of soapRes.suggestedMedications">{{ m.name }} {{ m.dose }}</span>
            </div>
            <button *ngIf="selectedPatientId" type="button" class="m-btn m-btn-teal" style="width:100%" (click)="convertToRx()">
              <app-icon name="pill" [size]="16"></app-icon>
              <span>Convertir en Ordonnance QR</span>
            </button>
          </div>
        </div>

        <button type="button" class="m-btn m-btn-outline" style="width:100%" (click)="openVerify()">
          <app-icon name="qr-code" [size]="17"></app-icon>
          <span>Scanner QR Passeport / Ordonnance</span>
        </button>
      </ng-container>

      <!-- DOCTOR PROFILE -->
      <ng-container *ngIf="view === 'profile'">
        <div class="m-card mmh-box">
          <h3>Informations cabinet</h3>
          <input type="text" class="m-input" [(ngModel)]="prof.nom" placeholder="Nom" />
          <input type="tel" class="m-input" [(ngModel)]="prof.telephone" placeholder="Téléphone" />
          <input type="text" class="m-input" [(ngModel)]="prof.specialite" placeholder="Spécialité" />
          <input type="number" class="m-input" [(ngModel)]="prof.anneesExperience" placeholder="Années d'expérience" />
          <input type="text" class="m-input" [(ngModel)]="prof.adresseCabinet" placeholder="Adresse du cabinet" />
          <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="saveProfile()">Enregistrer profil</button>
        </div>

        <div class="m-card mmh-box">
          <h3>Sécurité</h3>
          <input type="password" class="m-input" [(ngModel)]="pw.current" placeholder="Mot de passe actuel" />
          <input type="password" class="m-input" [(ngModel)]="pw.next" placeholder="Nouveau mot de passe (min 6)" />
          <button type="button" class="m-btn m-btn-outline" style="width:100%" (click)="changePw()">Changer mot de passe</button>
        </div>

        <button type="button" class="m-btn m-btn-danger" style="width:100%" (click)="logout()">
          <app-icon name="log-out" [size]="17"></app-icon>
          <span>Se déconnecter</span>
        </button>
      </ng-container>
    </div>
  `,
  styles: [`
    .mmh-wrap{display:flex;flex-direction:column;gap:14px}
    .mmh-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:5px;border-radius:16px;background:#E2E8F0}
    .mmh-seg button{border:none;min-height:40px;border-radius:12px;background:transparent;font-weight:700;font-size:13px;color:#475569;cursor:pointer;transition:all .18s ease}
    .mmh-seg button.active{background:#FFFFFF;color:#4F46E5;font-weight:800;box-shadow:0 4px 12px rgba(15,23,42,.08)}
    .mmh-box{padding:18px;display:flex;flex-direction:column;gap:11px}
    .mmh-box h3,.mmh-box h4{margin:0;font-size:16px;font-weight:800}
    .mmh-alert{display:flex;gap:9px;padding:11px;border-radius:14px;background:var(--sh-rose-soft);color:var(--sh-rose);font-size:12.5px;border:1px solid #FECDD3}
    .mmh-alert p{margin:2px 0 0}
    .mmh-soap-card{padding:12px 13px;border-radius:14px;background:#F8FAFC;border-left:4px solid #00B89C;border-top:1px solid #E2E8F0;border-right:1px solid #E2E8F0;border-bottom:1px solid #E2E8F0}
    .mmh-soap-card strong{display:block;font-size:11.5px;color:#0F766E;font-weight:800;margin-bottom:3px}
    .mmh-soap-card p{margin:0;font-size:12.5px;color:var(--sh-text-secondary);white-space:pre-line}
  `]
})
export class MedecinMoreHubComponent implements OnInit {
  @Input() medecinId = '';
  @Output() createRxFromSoap = new EventEmitter<any>();

  view: 'ai' | 'profile' = 'ai';
  patients: any[] = [];
  selectedPatientId = '';
  diagnosis = '';
  symptomsText = '';
  aiBusy = false;
  soapRes: any = null;

  prof: any = { nom: '', telephone: '', specialite: '', anneesExperience: 5, adresseCabinet: '' };
  pw = { current: '', next: '' };
  toast = '';

  constructor(private http: HttpClient, private session: AuthSessionService, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const u = this.session.current;
    if (u) this.prof = { nom: u.nom, telephone: u.telephone || '', specialite: u.specialite || '', anneesExperience: u.anneesExperience || 5, adresseCabinet: u.adresseCabinet || '' };
    this.http.get<any[]>(`${environment.apiUrl}/api/chat/patients`).subscribe({
      next: list => { this.patients = list || []; this.cdr.detectChanges(); },
      error: () => {}
    });
  }

  generateSoap(): void {
    this.aiBusy = true;
    const p = this.patients.find(x => x.id === this.selectedPatientId);
    const run = (dossier: any) => {
      const payload = {
        patientName: p?.nom || 'Patient',
        patientDossier: dossier || {},
        diagnosis: this.diagnosis.trim(),
        symptoms: this.symptomsText.split(',').map(s => s.trim()).filter(Boolean)
      };
      this.http.post<any>(`${environment.aiUrl}/soap-note`, payload).subscribe({
        next: res => { this.aiBusy = false; this.soapRes = res; this.cdr.detectChanges(); },
        error: () => {
          this.http.post<any>(`${environment.apiUrl}/api/ai/soap-note`, payload).subscribe({
            next: res => { this.aiBusy = false; this.soapRes = res; this.cdr.detectChanges(); },
            error: () => { this.aiBusy = false; this.flash('Service SOAP IA indisponible.'); }
          });
        }
      });
    };

    if (p) {
      this.http.get<any>(`${environment.apiUrl}/api/dossier-medical/patient/${p.id}`).subscribe({
        next: d => run(d),
        error: () => run({})
      });
    } else run({});
  }

  convertToRx(): void {
    const p = this.patients.find(x => x.id === this.selectedPatientId);
    if (!p || !this.soapRes?.suggestedMedications?.length) return;
    const prefillMeds = this.soapRes.suggestedMedications
      .map((m: any) => `${m.name || ''} ${m.dose || ''}`.trim())
      .filter(Boolean)
      .join(', ');
    this.createRxFromSoap.emit({ patientId: p.id, patientNom: p.nom, prefillMeds });
  }

  openVerify(): void {
    this.router.navigate(['/verify']);
  }

  saveProfile(): void {
    this.http.put<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}/profil`, this.prof).subscribe({
      next: u => { this.session.updateStoredFields(u); this.flash('Profil médecin mis à jour.'); }
    });
  }

  changePw(): void {
    this.http.put(`${environment.apiUrl}/api/users/${this.medecinId}/change-password`, {
      currentPassword: this.pw.current,
      newPassword: this.pw.next
    }, { responseType: 'text' }).subscribe({
      next: () => { this.pw = { current: '', next: '' }; this.flash('Mot de passe modifié.'); },
      error: err => this.flash(err?.error || 'Mot de passe incorrect.')
    });
  }

  logout(): void {
    this.session.logout();
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3200);
  }
}
