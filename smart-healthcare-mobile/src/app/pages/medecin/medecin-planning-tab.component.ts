import { Component, Input, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-planning-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="mpl-wrap">
      <div class="m-subhero">
        <div>
          <span class="m-subhero-eye">AGENDA CABINET</span>
          <h2>Planning &amp; Demandes</h2>
          <p>Publiez vos créneaux ou soumettez un congé</p>
        </div>
        <span class="m-subhero-badge">{{ disponibilites.length }} j</span>
      </div>

      <div class="mpl-seg">
        <button type="button" [class.active]="subTab === 'slots'" (click)="subTab = 'slots'">Disponibilités</button>
        <button type="button" [class.active]="subTab === 'requests'" (click)="subTab = 'requests'">Mes Demandes ({{ requests.length }})</button>
      </div>

      <!-- DISPONIBILITES -->
      <ng-container *ngIf="subTab === 'slots'">
        <div class="m-card mpl-box">
          <h3>Publier des créneaux</h3>
          <input type="date" class="m-input" [(ngModel)]="pickedDate" (change)="syncPickedSlots()" />

          <div class="mpl-slots-grid">
            <button type="button" class="mpl-slot" *ngFor="let s of presetSlots" [class.active]="selectedSlots.includes(s)" (click)="toggleSlot(s)">
              {{ s }}
            </button>
          </div>

          <div style="display:flex;gap:8px">
            <button type="button" class="m-btn m-btn-outline m-btn-sm" style="flex:1" (click)="selectAllMorning()">Matinée</button>
            <button type="button" class="m-btn m-btn-primary" style="flex:1" (click)="saveDateSlots()">Enregistrer date</button>
          </div>
        </div>

        <div class="m-card mpl-box" *ngIf="disponibilites.length > 0">
          <h3>Dates publiées</h3>
          <div class="mpl-disp-row" *ngFor="let d of disponibilites">
            <div>
              <strong>{{ d.date }}</strong>
              <span>{{ (d.creneaux || []).length }} créneau(x)</span>
            </div>
            <button type="button" class="m-btn m-btn-danger m-btn-sm" (click)="deleteDispo(d.id)">Retirer</button>
          </div>
        </div>
      </ng-container>

      <!-- MES DEMANDES ADMIN -->
      <ng-container *ngIf="subTab === 'requests'">
        <div class="m-card mpl-box">
          <h3>Nouvelle requête administrative</h3>
          <select class="m-select" [(ngModel)]="reqType">
            <option value="CONGE">Demande de congé</option>
            <option value="DEROGATION_HORAIRE">Exception d'horaire</option>
            <option value="DUREE_CRENEAU">Durée de créneau personnalisée</option>
          </select>

          <ng-container *ngIf="reqType === 'CONGE'">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <input type="date" class="m-input" [(ngModel)]="leaveForm.dateDebut" />
              <input type="date" class="m-input" [(ngModel)]="leaveForm.dateFin" />
            </div>
            <input type="text" class="m-input" [(ngModel)]="leaveForm.motif" placeholder="Motif du congé" />
          </ng-container>

          <ng-container *ngIf="reqType === 'DEROGATION_HORAIRE'">
            <input type="date" class="m-input" [(ngModel)]="excForm.date" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <input type="time" class="m-input" [(ngModel)]="excForm.heureDebut" />
              <input type="time" class="m-input" [(ngModel)]="excForm.heureFin" />
            </div>
            <input type="text" class="m-input" [(ngModel)]="excForm.motif" placeholder="Motif de la dérogation" />
          </ng-container>

          <ng-container *ngIf="reqType === 'DUREE_CRENEAU'">
            <select class="m-select" [(ngModel)]="slotDuration">
              <option [ngValue]="15">15 minutes</option>
              <option [ngValue]="20">20 minutes</option>
              <option [ngValue]="30">30 minutes</option>
              <option [ngValue]="45">45 minutes</option>
              <option [ngValue]="60">60 minutes</option>
            </select>
          </ng-container>

          <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="submitRequest()">Envoyer à l'administrateur</button>
        </div>

        <div class="m-card mpl-box" *ngFor="let r of requests">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>{{ r.type }}</strong>
            <span class="m-pill" [ngClass]="r.status === 'APPROUVE' ? 'm-pill-green' : r.status === 'REFUSE' ? 'm-pill-red' : 'm-pill-amber'">
              {{ r.status }}
            </span>
          </div>
          <p *ngIf="r.commentaireAdmin" style="margin:0;font-size:12.5px;color:var(--sh-text-muted)">Admin : {{ r.commentaireAdmin }}</p>
          <button *ngIf="r.status === 'EN_ATTENTE'" type="button" class="m-btn m-btn-danger m-btn-sm" (click)="deleteRequest(r.id)">Annuler demande</button>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .mpl-wrap{display:flex;flex-direction:column;gap:14px}
    .mpl-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:#F1F5F9;border:1px solid #E2E8F0}
    .mpl-seg button{border:none;min-height:40px;border-radius:10px;background:transparent;font-weight:700;font-size:13px;color:#64748B;cursor:pointer;transition:all .18s ease}
    .mpl-seg button.active{background:#FFFFFF;color:#0F62FE;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .mpl-box{padding:18px;display:flex;flex-direction:column;gap:11px}
    .mpl-box h3{margin:0;font-size:16.5px;font-weight:800}
    .mpl-slots-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .mpl-slot{min-height:40px;border-radius:12px;border:1px solid #E2E8F0;background:#F8FAFC;font-size:12.5px;font-weight:700;color:#334155;cursor:pointer}
    .mpl-slot.active{border-color:#0F62FE;background:#0F62FE;color:#fff;box-shadow:0 6px 14px rgba(15,98,254,.24)}
    .mpl-disp-row{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--sh-border)}
    .mpl-disp-row strong{display:block;font-size:14.5px;font-weight:800}
    .mpl-disp-row span{font-size:12px;color:var(--sh-text-muted)}
  `]
})
export class MedecinPlanningTabComponent implements OnInit {
  @Input() medecinId = '';
  @Input() userNom = '';

  subTab: 'slots' | 'requests' = 'slots';
  pickedDate = '';
  selectedSlots: string[] = [];
  disponibilites: any[] = [];
  requests: any[] = [];
  toast = '';

  reqType: 'CONGE' | 'DEROGATION_HORAIRE' | 'DUREE_CRENEAU' = 'CONGE';
  leaveForm = { dateDebut: '', dateFin: '', motif: '' };
  excForm = { date: '', heureDebut: '09:00', heureFin: '12:00', motif: '' };
  slotDuration = 30;

  readonly presetSlots = [
    '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'
  ];

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    this.pickedDate = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    this.loadDispos();
    this.loadRequests();
  }

  loadDispos(): void {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/disponibilites/medecin/${this.medecinId}`).subscribe({
      next: list => {
        this.disponibilites = (list || []).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        this.syncPickedSlots();
        this.cdr.detectChanges();
      }
    });
  }

  syncPickedSlots(): void {
    const found = this.disponibilites.find(d => d.date === this.pickedDate);
    this.selectedSlots = found?.creneaux ? [...found.creneaux] : [];
  }

  toggleSlot(s: string): void {
    if (this.selectedSlots.includes(s)) this.selectedSlots = this.selectedSlots.filter(x => x !== s);
    else this.selectedSlots = [...this.selectedSlots, s].sort();
  }

  selectAllMorning(): void {
    this.selectedSlots = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30'];
  }

  saveDateSlots(): void {
    if (!this.pickedDate || !this.medecinId) return;
    this.http.post(`${environment.apiUrl}/api/disponibilites`, {
      medecinId: this.medecinId,
      date: this.pickedDate,
      creneaux: this.selectedSlots
    }).subscribe({
      next: () => { this.loadDispos(); this.flash('Créneaux enregistrés pour le ' + this.pickedDate); }
    });
  }

  deleteDispo(id: string): void {
    this.http.delete(`${environment.apiUrl}/api/disponibilites/${id}`).subscribe({
      next: () => { this.loadDispos(); this.flash('Date supprimée.'); }
    });
  }

  loadRequests(): void {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/doctor-requests/medecin/${this.medecinId}`).subscribe({
      next: list => { this.requests = list || []; this.cdr.detectChanges(); }
    });
  }

  submitRequest(): void {
    const details =
      this.reqType === 'CONGE' ? this.leaveForm :
      this.reqType === 'DEROGATION_HORAIRE' ? this.excForm :
      { nouvelleDuree: this.slotDuration };
    this.http.post(`${environment.apiUrl}/api/doctor-requests`, {
      medecinId: this.medecinId,
      medecinNom: this.userNom,
      type: this.reqType,
      details
    }).subscribe({
      next: () => { this.loadRequests(); this.flash('Demande envoyée à l’administration.'); }
    });
  }

  deleteRequest(id: string): void {
    this.http.delete(`${environment.apiUrl}/api/doctor-requests/${id}`).subscribe({
      next: () => { this.loadRequests(); this.flash('Demande annulée.'); }
    });
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3200);
  }
}
