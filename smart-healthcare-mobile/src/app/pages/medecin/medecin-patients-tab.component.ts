import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/icon.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { AuthSessionService } from '../../core/auth-session.service';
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
        <button type="button" [class.active]="sub === 'livres'" (click)="sub = 'livres'">Livrés ({{ unreadDelivered }})</button>
        <button type="button" [class.active]="sub === 'renewals'" (click)="sub = 'renewals'">Renouv. ({{ pendingRenewals.length }})</button>
        <button type="button" [class.active]="sub === 'presc'" (click)="sub = 'presc'">Ord.</button>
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

      <!-- DELIVERED DOSSIERS -->
      <ng-container *ngIf="sub === 'livres'">
        <div class="mpt-seg2" style="margin-top:0">
          <button type="button" [class.active]="deliveredBox === 'received'" (click)="deliveredBox = 'received'">Reçus ({{ deliveredReceived.length }})</button>
          <button type="button" [class.active]="deliveredBox === 'sent'" (click)="deliveredBox = 'sent'">Envoyés ({{ deliveredSent.length }})</button>
        </div>

        <div *ngIf="(deliveredBox === 'received' ? deliveredReceived : deliveredSent).length === 0" class="m-card mpt-empty">
          {{ deliveredBox === 'received' ? 'Aucun dossier livré reçu.' : 'Aucun dossier livré envoyé.' }}
        </div>

        <div class="m-card mpt-rx" *ngFor="let dd of (deliveredBox === 'received' ? deliveredReceived : deliveredSent)" (click)="openDelivered(dd)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <strong>{{ dd.patientNom || 'Patient' }}</strong>
            <span class="m-pill" [ngClass]="dd.urgence === 'URGENT' ? 'm-pill-red' : dd.urgence === 'PRIORITAIRE' ? 'm-pill-amber' : 'm-pill-blue'">
              {{ dd.urgence || 'STANDARD' }}
            </span>
          </div>
          <div style="font-size:12.5px;color:var(--sh-text-secondary)">
            {{ deliveredBox === 'received' ? 'De Dr. ' + (dd.fromMedecinNom || 'Confrère') : 'À Dr. ' + (dd.toMedecinNom || 'Confrère') }}
            <span *ngIf="dd.motifTransfert"> · {{ dd.motifTransfert }}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--sh-text-muted)">
            <span>{{ (dd.imagesMedicales || []).length }} cliché(s)</span>
            <span *ngIf="deliveredBox === 'received' && !dd.lu" class="m-pill m-pill-blue">Nouveau</span>
          </div>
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

        <div class="mpt-seg4">
          <button type="button" [class.active]="sheetMode === 'rx'" (click)="sheetMode = 'rx'">Ordonnance</button>
          <button type="button" [class.active]="sheetMode === 'dossier'" (click)="sheetMode = 'dossier'">Dossier</button>
          <button type="button" [class.active]="sheetMode === 'scans'" (click)="sheetMode = 'scans'">Scanners</button>
          <button type="button" [class.active]="sheetMode === 'deliver'" (click)="sheetMode = 'deliver'">Livrer</button>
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
            <textarea class="m-textarea" [(ngModel)]="dossierForm.autresInformations" placeholder="Autres informations cliniques (constantes, examens...)"></textarea>
            <button type="button" class="m-btn m-btn-success" style="width:100%" (click)="saveDossier()">Enregistrer dossier</button>
          </div>
        </ng-container>

        <ng-container *ngIf="sheetMode === 'scans'">
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px">
              <select class="m-select" [(ngModel)]="scanForm.typeExamen">
                <option *ngFor="let t of scanTypes" [value]="t">{{ t }}</option>
              </select>
              <input type="text" class="m-input" [(ngModel)]="scanForm.titre" placeholder="Titre (ex: IRM genou)" />
            </div>
            <input type="text" class="m-input" [(ngModel)]="scanForm.notes" placeholder="Compte rendu / notes (optionnel)" />
            <label class="m-btn m-btn-outline" style="width:100%;cursor:pointer">
              <app-icon name="upload" [size]="15"></app-icon>
              <span>{{ scanForm.fileName || 'Choisir image (PNG/JPG) ou PDF' }}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden (change)="onScanPicked($event)" />
            </label>
            <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="!scanForm.file || scanBusy" (click)="uploadScan()">
              {{ scanBusy ? 'Téléversement...' : 'Ajouter au dossier patient' }}
            </button>

            <div class="mpt-scans-list" *ngIf="patientScans.length > 0">
              <div class="mpt-scan-row" *ngFor="let img of patientScans" (click)="lightboxScan = img">
                <img *ngIf="!isPdfScan(img)" [src]="getScanUrl(img.url)" [alt]="img.titre" class="mpt-scan-img" />
                <div *ngIf="isPdfScan(img)" class="mpt-scan-pdf"><app-icon name="file-text" [size]="20"></app-icon></div>
                <div style="flex:1;min-width:0">
                  <span class="m-pill m-pill-blue">{{ img.typeExamen || 'Scanner' }}</span>
                  <strong style="display:block;font-size:13px">{{ img.titre }}</strong>
                </div>
                <button type="button" class="mpt-scan-del" (click)="deleteScan(img.id, $event)" aria-label="Supprimer">
                  <app-icon name="trash" [size]="14"></app-icon>
                </button>
              </div>
            </div>
          </div>
        </ng-container>

        <ng-container *ngIf="sheetMode === 'deliver'">
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <select class="m-select" [(ngModel)]="deliverForm.toMedecinId">
              <option value="" disabled>Choisir le médecin destinataire...</option>
              <option *ngFor="let c of colleagues" [value]="c.id || c._id">Dr. {{ c.nom }} — {{ c.specialite || 'Médecine' }}</option>
            </select>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
              <button type="button" class="mpt-chip" [class.active]="deliverForm.urgence === 'STANDARD'" (click)="deliverForm.urgence = 'STANDARD'">Standard</button>
              <button type="button" class="mpt-chip" [class.active]="deliverForm.urgence === 'PRIORITAIRE'" (click)="deliverForm.urgence = 'PRIORITAIRE'">Prioritaire</button>
              <button type="button" class="mpt-chip" [class.active]="deliverForm.urgence === 'URGENT'" (click)="deliverForm.urgence = 'URGENT'">Urgent</button>
            </div>
            <input type="text" class="m-input" [(ngModel)]="deliverForm.motifTransfert" placeholder="Motif du transfert (ex: Avis cardiologique)" />
            <textarea class="m-textarea" [(ngModel)]="deliverForm.notesCliniques" placeholder="Notes cliniques pour le confrère..."></textarea>
            <div *ngIf="medecinSignature" class="mpt-sig-mini">
              <span>Signature jointe :</span>
              <img [src]="medecinSignature" alt="Signature" />
            </div>
            <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="deliverBusy || !deliverForm.toMedecinId || !deliverForm.notesCliniques.trim()" (click)="deliverDossier()">
              <app-icon name="share-2" [size]="15"></app-icon>
              <span>{{ deliverBusy ? 'Transmission...' : 'Livrer le dossier au confrère' }}</span>
            </button>
          </div>
        </ng-container>
      </div>
    </div>

    <!-- DELIVERED DOSSIER READER SHEET -->
    <div class="m-sheet-backdrop" *ngIf="selectedDelivered" (click)="selectedDelivered = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
          <h3 style="margin:0">{{ selectedDelivered.patientNom }}</h3>
          <span class="m-pill" [ngClass]="selectedDelivered.urgence === 'URGENT' ? 'm-pill-red' : selectedDelivered.urgence === 'PRIORITAIRE' ? 'm-pill-amber' : 'm-pill-blue'">
            {{ selectedDelivered.urgence || 'STANDARD' }}
          </span>
        </div>
        <p style="margin:0 0 10px;font-size:12.5px;color:var(--sh-text-muted)">
          De Dr. {{ selectedDelivered.fromMedecinNom }} à Dr. {{ selectedDelivered.toMedecinNom }}
        </p>
        <div class="mpt-note-card" *ngIf="selectedDelivered.motifTransfert || selectedDelivered.notesCliniques">
          <strong *ngIf="selectedDelivered.motifTransfert">{{ selectedDelivered.motifTransfert }}</strong>
          <p>{{ selectedDelivered.notesCliniques }}</p>
        </div>
        <div class="mpt-kv-grid">
          <div><span>Groupe</span><strong>{{ selectedDelivered.groupeSanguin || '—' }}</strong></div>
          <div><span>Allergies</span><strong>{{ selectedDelivered.allergies || 'Aucune' }}</strong></div>
          <div><span>Antécédents</span><strong>{{ selectedDelivered.antecedents || 'Aucun' }}</strong></div>
          <div><span>Traitement</span><strong>{{ selectedDelivered.traitementActuel || 'Aucun' }}</strong></div>
        </div>
        <div class="mpt-note-card" *ngIf="selectedDelivered.autresInformations" style="margin-top:8px">
          <strong>Autres informations</strong>
          <p>{{ selectedDelivered.autresInformations }}</p>
        </div>
        <div class="mpt-scans-list" *ngIf="(selectedDelivered.imagesMedicales || []).length > 0" style="margin-top:10px">
          <div class="mpt-scan-row" *ngFor="let img of selectedDelivered.imagesMedicales" (click)="lightboxScan = img">
            <img *ngIf="!isPdfScan(img)" [src]="getScanUrl(img.url)" [alt]="img.titre" class="mpt-scan-img" />
            <div *ngIf="isPdfScan(img)" class="mpt-scan-pdf"><app-icon name="file-text" [size]="20"></app-icon></div>
            <div style="flex:1;min-width:0">
              <span class="m-pill m-pill-blue">{{ img.typeExamen || 'Scanner' }}</span>
              <strong style="display:block;font-size:13px">{{ img.titre }}</strong>
            </div>
          </div>
        </div>
        <div *ngIf="selectedDelivered.fromMedecinSignature" class="mpt-sig-mini" style="margin-top:10px">
          <span>Signature Dr. {{ selectedDelivered.fromMedecinNom }}</span>
          <img [src]="selectedDelivered.fromMedecinSignature" alt="Signature confrère" />
        </div>
        <button type="button" class="m-btn m-btn-primary" style="width:100%;margin-top:12px" (click)="messageColleagueFromDelivered(selectedDelivered)">
          <app-icon name="message-square" [size]="15"></app-icon>
          <span>Discuter avec le confrère</span>
        </button>
      </div>
    </div>

    <!-- SCAN LIGHTBOX SHEET -->
    <div class="m-sheet-backdrop" *ngIf="lightboxScan" (click)="lightboxScan = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3 style="margin:0 0 6px">{{ lightboxScan.titre }}</h3>
        <p *ngIf="lightboxScan.notes" style="margin:0 0 10px;font-size:12.5px;color:var(--sh-text-muted)">{{ lightboxScan.notes }}</p>
        <div style="background:#0F172A;border-radius:14px;padding:10px;text-align:center">
          <img *ngIf="!isPdfScan(lightboxScan)" [src]="getScanUrl(lightboxScan.url)" [alt]="lightboxScan.titre" style="max-width:100%;max-height:55vh;object-fit:contain;border-radius:8px" />
          <a *ngIf="isPdfScan(lightboxScan)" [href]="getScanUrl(lightboxScan.url)" target="_blank" class="m-btn m-btn-primary" style="margin:20px auto">Ouvrir le PDF</a>
        </div>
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
          <div *ngIf="selectedRx.medecinSignature" class="mpt-sig-mini" style="width:100%">
            <span>Signature Dr. {{ selectedRx.medecinNom || userNom }}</span>
            <img [src]="selectedRx.medecinSignature" alt="Signature" />
          </div>
        </div>
        <button *ngIf="selectedRx.status !== 'REVOKED'" type="button" class="m-btn m-btn-danger" style="width:100%;margin-top:14px" (click)="revokeRx(selectedRx)">
          Révoquer l'ordonnance QR
        </button>
      </div>
    </div>
  `,
  styles: [`
    .mpt-wrap{display:flex;flex-direction:column;gap:14px}
    .mpt-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:14px;background:#F1F5F9;border:1px solid #E2E8F0}
    .mpt-seg button{border:none;min-height:38px;border-radius:10px;background:transparent;font-weight:700;font-size:11px;color:#64748B;cursor:pointer;transition:all .18s ease}
    .mpt-seg button.active{background:#FFFFFF;color:#0F62FE;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .mpt-seg4{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:13px;background:#F1F5F9;border:1px solid #E2E8F0;margin-top:8px}
    .mpt-seg4 button{border:none;min-height:36px;border-radius:9px;background:transparent;font-weight:700;font-size:11.5px;color:#64748B;cursor:pointer}
    .mpt-seg4 button.active{background:#FFFFFF;color:#0F62FE;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .mpt-scans-list{display:flex;flex-direction:column;gap:8px;max-height:210px;overflow-y:auto}
    .mpt-scan-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;cursor:pointer}
    .mpt-scan-img{width:46px;height:46px;border-radius:9px;object-fit:cover;background:#0F172A;flex-shrink:0}
    .mpt-scan-pdf{width:46px;height:46px;border-radius:9px;background:#EFF6FF;color:#1565C0;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mpt-scan-del{width:30px;height:30px;border-radius:8px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
    .mpt-sig-mini{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:11px;background:#F8FAFC;border:1px dashed #CBD5E1;font-size:11.5px;font-weight:700;color:#475569}
    .mpt-sig-mini img{max-height:42px;max-width:130px;object-fit:contain}
    .mpt-note-card{padding:11px 13px;border-radius:12px;background:#FFFBEB;border:1px solid #FDE68A;font-size:12.5px}
    .mpt-note-card strong{display:block;color:#92400E;margin-bottom:3px}
    .mpt-note-card p{margin:0;color:#1E293B;white-space:pre-wrap}
    .mpt-kv-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
    .mpt-kv-grid div{padding:9px 11px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0}
    .mpt-kv-grid span{display:block;font-size:10.5px;color:#64748B;font-weight:700;text-transform:uppercase}
    .mpt-kv-grid strong{font-size:13px;color:#172B4D}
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
  @Output() chatColleague = new EventEmitter<string>();
  @Output() deliveredUnreadChange = new EventEmitter<number>();

  sub: 'patients' | 'livres' | 'renewals' | 'presc' = 'patients';
  patients: any[] = [];
  colleagues: any[] = [];
  deliveredReceived: any[] = [];
  deliveredSent: any[] = [];
  deliveredBox: 'received' | 'sent' = 'received';
  selectedDelivered: any = null;
  renewals: any[] = [];
  prescriptions: any[] = [];
  search = '';

  activePatient: any = null;
  sheetMode: 'rx' | 'dossier' | 'scans' | 'deliver' = 'rx';
  dossierForm: any = { groupeSanguin: '', allergies: '', antecedents: '', traitementActuel: '', autresInformations: '' };
  patientScans: any[] = [];
  scanTypes = ['Scanner', 'IRM', 'Radio', 'Échographie', 'ECG', 'Bilan'];
  scanForm: { typeExamen: string; titre: string; notes: string; file: File | null; fileName: string } = {
    typeExamen: 'Scanner', titre: '', notes: '', file: null, fileName: ''
  };
  scanBusy = false;
  lightboxScan: any = null;
  deliverForm = { toMedecinId: '', motifTransfert: '', notesCliniques: '', urgence: 'STANDARD' };
  deliverBusy = false;
  medecinSignature = '';
  rxMoments = ['Matin', 'Soir'];
  rxForm = { medsText: '', meal: 'Après les repas', duree: '7 jours', notes: '' };
  selectedRx: any = null;
  toast = '';

  readonly quickMeds = ['Amoxicilline 1g', 'Doliprane 1000mg', 'Bisoprolol 5mg', 'Oméprazole 20mg', 'Amlodipine 5mg'];

  constructor(private http: HttpClient, private session: AuthSessionService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.medecinSignature = this.session.current?.signatureData || '';
    this.loadAll();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['intent'] && this.intent) {
      if (this.intent.sub === 'renewals') this.sub = 'renewals';
      else if (this.intent.sub === 'livres') this.sub = 'livres';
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
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: list => {
        this.colleagues = (list || []).filter(m => (m.id || m._id) !== this.medecinId);
        if (!this.deliverForm.toMedecinId && this.colleagues.length) {
          this.deliverForm.toMedecinId = this.colleagues[0].id || this.colleagues[0]._id;
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    if (this.medecinId) {
      this.http.get<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}`).subscribe({
        next: doc => { if (doc?.signatureData !== undefined) this.medecinSignature = doc.signatureData || ''; },
        error: () => {}
      });
      this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/received/${this.medecinId}`).subscribe({
        next: list => {
          this.deliveredReceived = list || [];
          this.deliveredUnreadChange.emit(this.unreadDelivered);
          this.cdr.detectChanges();
        },
        error: () => {}
      });
      this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/sent/${this.medecinId}`).subscribe({
        next: list => { this.deliveredSent = list || []; this.cdr.detectChanges(); },
        error: () => {}
      });
      this.http.get<any[]>(`${environment.apiUrl}/api/medication-tracker/renewals/medecin/${this.medecinId}`).subscribe({
        next: list => { this.renewals = list || []; this.cdr.detectChanges(); }
      });
      this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/medecin/${this.medecinId}`).subscribe({
        next: list => { this.prescriptions = (list || []).sort((a, b) => (b.date || '').localeCompare(a.date || '')); this.cdr.detectChanges(); }
      });
    }
  }

  get unreadDelivered(): number {
    return this.deliveredReceived.filter(d => !d.lu).length;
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
    this.patientScans = [];
    this.dossierForm = { groupeSanguin: '', allergies: '', antecedents: '', traitementActuel: '', autresInformations: '' };
    this.http.get<any>(`${environment.apiUrl}/api/dossier-medical/patient/${p.id}`).subscribe({
      next: d => {
        if (d) {
          this.dossierForm = {
            groupeSanguin: d.groupeSanguin || '',
            allergies: d.allergies || '',
            antecedents: d.antecedents || '',
            traitementActuel: d.traitementActuel || '',
            autresInformations: d.autresInformations || ''
          };
          this.patientScans = d.imagesMedicales || [];
        }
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
      lastUpdatedById: this.medecinId,
      lastUpdatedByNom: this.userNom ? `Dr. ${this.userNom}` : 'Médecin',
      ...this.dossierForm
    }).subscribe({
      next: () => this.flash('Dossier médical mis à jour.')
    });
  }

  onScanPicked(evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.scanForm.file = file;
    this.scanForm.fileName = file.name;
    if (!this.scanForm.titre.trim()) this.scanForm.titre = file.name.replace(/\.[^.]+$/, '');
    input.value = '';
  }

  uploadScan(): void {
    if (!this.activePatient || !this.scanForm.file) return;
    this.scanBusy = true;
    const fd = new FormData();
    fd.append('file', this.scanForm.file);
    fd.append('titre', (this.scanForm.titre || this.scanForm.typeExamen).trim());
    fd.append('typeExamen', this.scanForm.typeExamen);
    fd.append('notes', this.scanForm.notes.trim());
    fd.append('patientNom', this.activePatient.nom || '');
    fd.append('uploadedById', this.medecinId);
    fd.append('uploadedByNom', this.userNom ? `Dr. ${this.userNom}` : 'Médecin');
    this.http.post<any>(`${environment.apiUrl}/api/dossier-medical/patient/${this.activePatient.id}/images`, fd).subscribe({
      next: d => {
        this.scanBusy = false;
        this.patientScans = d?.imagesMedicales || [];
        this.scanForm = { typeExamen: 'Scanner', titre: '', notes: '', file: null, fileName: '' };
        this.flash('Cliché médical ajouté au dossier.');
      },
      error: () => { this.scanBusy = false; this.flash('Erreur téléversement cliché.'); }
    });
  }

  deleteScan(imageId: string, evt: Event): void {
    evt.stopPropagation();
    if (!this.activePatient || !imageId) return;
    this.http.delete<any>(`${environment.apiUrl}/api/dossier-medical/patient/${this.activePatient.id}/images/${imageId}`).subscribe({
      next: d => { this.patientScans = d?.imagesMedicales || []; this.flash('Cliché supprimé.'); }
    });
  }

  deliverDossier(): void {
    if (!this.activePatient || !this.deliverForm.toMedecinId || !this.deliverForm.notesCliniques.trim()) return;
    this.deliverBusy = true;
    this.http.post<any>(`${environment.apiUrl}/api/delivered-dossiers`, {
      patientId: this.activePatient.id,
      patientNom: this.activePatient.nom,
      fromMedecinId: this.medecinId,
      toMedecinId: this.deliverForm.toMedecinId,
      motifTransfert: this.deliverForm.motifTransfert.trim(),
      notesCliniques: this.deliverForm.notesCliniques.trim(),
      urgence: this.deliverForm.urgence,
      fromMedecinSignature: this.medecinSignature || ''
    }).subscribe({
      next: () => {
        this.deliverBusy = false;
        this.deliverForm.motifTransfert = '';
        this.deliverForm.notesCliniques = '';
        this.activePatient = null;
        this.loadAll();
        this.flash('Dossier livré au confrère avec succès.');
      },
      error: () => { this.deliverBusy = false; this.flash('Erreur transmission dossier.'); }
    });
  }

  openDelivered(dd: any): void {
    this.selectedDelivered = dd;
    if (this.deliveredBox === 'received' && dd && !dd.lu && dd.id) {
      dd.lu = true;
      this.deliveredUnreadChange.emit(this.unreadDelivered);
      this.http.put(`${environment.apiUrl}/api/delivered-dossiers/${dd.id}/read`, {}).subscribe({ error: () => {} });
    }
  }

  messageColleagueFromDelivered(dd: any): void {
    const partnerId = this.deliveredBox === 'received' ? dd.fromMedecinId : dd.toMedecinId;
    this.selectedDelivered = null;
    if (partnerId) this.chatColleague.emit(partnerId);
  }

  getScanUrl(url: string): string {
    if (!url) return '';
    return url.startsWith('http') ? url : `${environment.apiUrl}${url}`;
  }

  isPdfScan(img: any): boolean {
    return (img?.contentType || '').toLowerCase().includes('pdf');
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
      notes: this.rxForm.notes,
      medecinSignature: this.medecinSignature || undefined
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
