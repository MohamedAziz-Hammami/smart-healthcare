import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { AuthSessionService } from '../../core/auth-session.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-health-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, QrCodeComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="phh-wrap">
      <!-- HUB MENU -->
      <ng-container *ngIf="section === 'menu'">
        <div class="m-subhero">
          <div>
            <span class="m-subhero-eye">ESPACE SANTÉ &amp; IA</span>
            <h2>Dossier, Passeport &amp; QR</h2>
            <p>Tous vos outils cliniques chiffrés au même endroit</p>
          </div>
          <span class="m-subhero-badge">6 modules</span>
        </div>

        <div class="phh-grid">
          <button type="button" class="m-card phh-tile" (click)="open('ordonnances')">
            <div class="phh-ic blue"><app-icon name="pill" [size]="22"></app-icon></div>
            <strong>Ordonnances QR</strong>
            <span>Codes signés &amp; pharmacie</span>
          </button>
          <button type="button" class="m-card phh-tile" (click)="open('passport')">
            <div class="phh-ic teal"><app-icon name="shield-check" [size]="22"></app-icon></div>
            <strong>Passeport Santé</strong>
            <span>QR d'urgence &amp; confidentialité</span>
          </button>
          <button type="button" class="m-card phh-tile" (click)="open('copilot')">
            <div class="phh-ic purple"><app-icon name="activity" [size]="22"></app-icon></div>
            <strong>Carte Corporelle IA</strong>
            <span>Anatomie interactive &amp; triage</span>
          </button>
          <button type="button" class="m-card phh-tile" (click)="open('diagnostic')">
            <div class="phh-ic amber"><app-icon name="brain-circuit" [size]="22"></app-icon></div>
            <strong>Diagnostic IA</strong>
            <span>Analyse texte symptômes</span>
          </button>
          <button type="button" class="m-card phh-tile" (click)="open('dossier')">
            <div class="phh-ic green"><app-icon name="clipboard-list" [size]="22"></app-icon></div>
            <strong>Dossier Médical</strong>
            <span>Allergies &amp; antécédents</span>
          </button>
          <button type="button" class="m-card phh-tile" (click)="open('profile')">
            <div class="phh-ic slate"><app-icon name="user" [size]="22"></app-icon></div>
            <strong>Mon Profil</strong>
            <span>Coordonnées &amp; sécurité</span>
          </button>
        </div>

        <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="goVerify()">
          <app-icon name="qr-code" [size]="17"></app-icon>
          <span>Ouvrir Scanner QR Médical</span>
        </button>
      </ng-container>

      <!-- BACK HEADER FOR SUBPAGES -->
      <div class="phh-subhead" *ngIf="section !== 'menu'">
        <button type="button" class="phh-back" (click)="section = 'menu'">
          <app-icon name="chevron-left" [size]="20"></app-icon>
        </button>
        <h3>{{ sectionTitle }}</h3>
      </div>

      <!-- 1. ORDONNANCES & CRYPTO QR -->
      <ng-container *ngIf="section === 'ordonnances'">
        <div *ngIf="ordonnances.length === 0" class="m-card phh-empty">Aucune ordonnance enregistrée.</div>
        <div class="m-card phh-rx" *ngFor="let o of ordonnances" (click)="selectedRx = o">
          <div class="phh-rx-top">
            <strong>Dr. {{ o.medecinNom }}</strong>
            <span class="m-pill" [ngClass]="o.status === 'REVOKED' ? 'm-pill-red' : o.status === 'DISPENSED' ? 'm-pill-teal' : 'm-pill-green'">
              {{ o.status || 'ACTIVE' }}
            </span>
          </div>
          <div class="phh-meds">
            <span class="m-pill m-pill-blue" *ngFor="let m of (o.medicaments || [])">{{ m }}</span>
          </div>
          <div class="phh-rx-meta">
            <span>{{ o.posologie }}</span>
            <span>{{ o.duree }} · {{ o.date }}</span>
          </div>
        </div>
      </ng-container>

      <!-- 2. WALLET-STYLE HEALTH PASSPORT -->
      <ng-container *ngIf="section === 'passport' && passportData">
        <div class="phh-wallet-pass">
          <div class="phh-wp-head">
            <div>
              <span>SMARTHEALTHCARE WALLET</span>
              <h4>{{ passportData.profile?.nom }}</h4>
            </div>
            <div class="phh-wp-blood">{{ passportData.profile?.groupeSanguin || '—' }}</div>
          </div>

          <div class="phh-wp-qr">
            <app-qr-code [value]="passportVerifyUrl" [size]="156"></app-qr-code>
            <strong>{{ passportData.passport?.passportCode }}</strong>
            <span class="m-pill" [ngClass]="passportData.passport?.active ? 'm-pill-green' : 'm-pill-red'">
              {{ passportData.passport?.active ? 'Passeport Actif' : 'Accès suspendu' }} · {{ passportData.passport?.scanCount || 0 }} scan(s)
            </span>
          </div>

          <div class="phh-wp-actions">
            <button type="button" (click)="rotatePassport()">Régénérer QR</button>
            <button type="button" (click)="togglePassport()">{{ passportData.passport?.active ? 'Suspendre' : 'Réactiver' }}</button>
          </div>
        </div>

        <div class="m-card phh-box">
          <h4>Confidentialité &amp; Contact d'urgence</h4>
          <label class="phh-toggle"><input type="checkbox" [(ngModel)]="ppForm.shareBloodGroup" /><span>Groupe sanguin ({{ passportData.profile?.groupeSanguin || '—' }})</span></label>
          <label class="phh-toggle"><input type="checkbox" [(ngModel)]="ppForm.shareAllergies" /><span>Allergies déclarées</span></label>
          <label class="phh-toggle"><input type="checkbox" [(ngModel)]="ppForm.shareConditions" /><span>Antécédents médicaux</span></label>
          <label class="phh-toggle"><input type="checkbox" [(ngModel)]="ppForm.shareMedications" /><span>Traitements actuels</span></label>
          <label class="phh-toggle"><input type="checkbox" [(ngModel)]="ppForm.shareEmergencyContact" /><span>Contact d'urgence visible</span></label>
          <input type="text" class="m-input" [(ngModel)]="ppForm.emergencyContactName" placeholder="Nom du contact d'urgence" />
          <input type="tel" class="m-input" [(ngModel)]="ppForm.emergencyContactPhone" placeholder="Téléphone d'urgence" />
          <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="savePassport()">Enregistrer les préférences</button>
        </div>
      </ng-container>

      <!-- 3. INTERACTIVE ANATOMICAL BODY MAP COPILOT -->
      <ng-container *ngIf="section === 'copilot'">
        <div class="m-card phh-box">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h4>Carte Corporelle Interactive</h4>
            <div class="phh-view-seg">
              <button type="button" [class.active]="bodyView === 'front'" (click)="bodyView = 'front'">Face</button>
              <button type="button" [class.active]="bodyView === 'back'" (click)="bodyView = 'back'">Dos</button>
            </div>
          </div>

          <div class="phh-body-stage">
            <svg viewBox="0 0 220 340" class="phh-body-svg">
              <!-- Stylized anatomical silhouette -->
              <circle cx="110" cy="36" r="22" class="bsil" />
              <path d="M84,64 Q110,56 136,64 L152,110 L142,190 L132,320 L114,320 L110,220 L106,320 L88,320 L78,190 L68,110 Z" class="bsil" />
              <path d="M68,78 L42,165 L56,172 L78,110 Z" class="bsil" />
              <path d="M152,78 L178,165 L164,172 L142,110 Z" class="bsil" />

              <ng-container *ngIf="bodyView === 'front'">
                <circle cx="110" cy="32" r="16" class="bzone" [class.active]="activeRegionId === 'head'" (click)="activeRegionId = 'head'" />
                <ellipse cx="110" cy="60" rx="14" ry="9" class="bzone" [class.active]="activeRegionId === 'ent'" (click)="activeRegionId = 'ent'" />
                <ellipse cx="110" cy="108" rx="28" ry="24" class="bzone" [class.active]="activeRegionId === 'chest'" (click)="activeRegionId = 'chest'" />
                <ellipse cx="110" cy="158" rx="24" ry="22" class="bzone" [class.active]="activeRegionId === 'abdomen'" (click)="activeRegionId = 'abdomen'" />
                <ellipse cx="110" cy="196" rx="18" ry="12" class="bzone" [class.active]="activeRegionId === 'urinary'" (click)="activeRegionId = 'urinary'" />
                <circle cx="52" cy="146" r="12" class="bzone" [class.active]="activeRegionId === 'skin'" (click)="activeRegionId = 'skin'" />
                <circle cx="168" cy="146" r="12" class="bzone" [class.active]="activeRegionId === 'general'" (click)="activeRegionId = 'general'" />
              </ng-container>

              <ng-container *ngIf="bodyView === 'back'">
                <ellipse cx="110" cy="128" rx="25" ry="44" class="bzone" [class.active]="activeRegionId === 'musculoskeletal'" (click)="activeRegionId = 'musculoskeletal'" />
                <ellipse cx="110" cy="240" rx="22" ry="30" class="bzone" [class.active]="activeRegionId === 'musculoskeletal'" (click)="activeRegionId = 'musculoskeletal'" />
              </ng-container>
            </svg>
            <span class="phh-zone-hint">Zone active : <strong>{{ currentRegion?.label }}</strong></span>
          </div>

          <div class="m-hscroll">
            <button type="button" class="phh-chip" *ngFor="let r of bodyRegions" [class.active]="activeRegionId === r.id" (click)="activeRegionId = r.id">
              {{ r.label }}
            </button>
          </div>

          <div class="phh-sym-list" *ngIf="currentRegion">
            <div *ngFor="let s of currentRegion.symptoms" class="phh-sym-row" [class.selected]="selectedBodySymptoms.includes(s.id)">
              <button type="button" class="phh-sym-toggle" (click)="toggleBodySymptom(s.id)">
                <span>{{ s.label }}</span>
                <app-icon [name]="selectedBodySymptoms.includes(s.id) ? 'check-circle' : 'plus'" [size]="16"></app-icon>
              </button>
              <div class="phh-sev-row" *ngIf="selectedBodySymptoms.includes(s.id)">
                <button type="button" [class.active]="severityMap[s.id] === 'mild'" (click)="severityMap[s.id] = 'mild'">Léger</button>
                <button type="button" [class.active]="severityMap[s.id] === 'moderate'" (click)="severityMap[s.id] = 'moderate'">Modéré</button>
                <button type="button" [class.active]="severityMap[s.id] === 'severe'" (click)="severityMap[s.id] = 'severe'">Sévère</button>
              </div>
            </div>
          </div>

          <div style="display:flex;gap:8px;align-items:center">
            <span style="font-size:12px;font-weight:700">Durée :</span>
            <select class="m-select" [(ngModel)]="bodyDuration">
              <option value="< 24h">&lt; 24 heures</option>
              <option value="2-3 jours">2-3 jours</option>
              <option value="1 semaine">1 semaine</option>
              <option value="> 1 semaine">&gt; 1 semaine</option>
            </select>
          </div>

          <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="aiLoading || selectedBodySymptoms.length === 0" (click)="runCopilot()">
            <app-icon name="brain-circuit" [size]="17"></app-icon>
            <span>{{ aiLoading ? 'Analyse clinique IA...' : 'Lancer Analyse IA (' + selectedBodySymptoms.length + ')' }}</span>
          </button>
        </div>

        <div class="m-card phh-box" *ngIf="copilotResult">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="m-pill" [ngClass]="copilotResult.triage?.level === 'EMERGENCY' ? 'm-pill-red' : copilotResult.triage?.level === 'PRIORITY_24H' ? 'm-pill-amber' : 'm-pill-green'">
              {{ copilotResult.triage?.label || 'Orientation IA' }}
            </span>
            <strong>{{ copilotResult.confidence }}% confiance</strong>
          </div>
          <h4 style="margin:0">{{ copilotResult.diseaseFr || copilotResult.disease }}</h4>
          <p style="margin:0;font-size:12.5px;color:var(--sh-text-muted)">Spécialité : <strong>{{ copilotResult.specialist }}</strong></p>
          <ul *ngIf="copilotResult.precautions?.length" style="margin:4px 0;padding-left:18px;font-size:12.5px">
            <li *ngFor="let p of copilotResult.precautions">{{ p }}</li>
          </ul>
          <button type="button" class="m-btn m-btn-teal" style="width:100%" (click)="onBookFromCopilot(copilotResult)">
            <span>Réserver avec un {{ copilotResult.specialist }}</span>
          </button>
        </div>
      </ng-container>

      <!-- 4. DIAGNOSTIC IA CHAT/TEXT -->
      <ng-container *ngIf="section === 'diagnostic'">
        <div class="m-card phh-box">
          <h4>Assistant Pré-Diagnostic IA</h4>
          <p style="margin:0;font-size:12.5px;color:var(--sh-text-muted)">Décrivez vos symptômes en langage naturel pour orienter la spécialité médicale.</p>
          <textarea class="m-textarea" [(ngModel)]="diagInput" placeholder="Ex : fièvre élevée, toux sèche, fatigue depuis 2 jours..."></textarea>
          <button type="button" class="m-btn m-btn-primary" style="width:100%" [disabled]="diagBusy || !diagInput.trim()" (click)="runTextDiagnosis()">
            <app-icon name="sparkles" [size]="17"></app-icon>
            <span>{{ diagBusy ? 'Analyse en cours...' : 'Analyser mes symptômes' }}</span>
          </button>
        </div>

        <div class="m-card phh-box" *ngIf="diagResult">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>{{ diagResult.disease || 'Résultat IA' }}</strong>
            <span class="m-pill m-pill-blue">{{ diagResult.confidence }}%</span>
          </div>
          <p style="margin:0;font-size:12.5px;color:var(--sh-text-muted)">{{ diagResult.disease_description || 'Orientation vers ' + (diagResult.specialist || 'Médecine Générale') }}</p>
          <button type="button" class="m-btn m-btn-teal" style="width:100%" (click)="bookFromDiag(diagResult)">
            <span>Prendre RDV ({{ diagResult.specialist || 'Médecin' }})</span>
          </button>
        </div>
      </ng-container>

      <!-- 5. DOSSIER MEDICAL -->
      <ng-container *ngIf="section === 'dossier'">
        <div class="m-card phh-box" *ngIf="dossier">
          <div class="phh-drow"><span>Groupe sanguin</span><strong>{{ dossier.groupeSanguin || '—' }}</strong></div>
          <div class="phh-drow"><span>Allergies</span><strong>{{ dossier.allergies || 'Aucune renseignée' }}</strong></div>
          <div class="phh-drow"><span>Antécédents</span><strong>{{ dossier.antecedents || 'Aucun' }}</strong></div>
          <div class="phh-drow"><span>Traitement actuel</span><strong>{{ dossier.traitementActuel || 'Aucun' }}</strong></div>
          <div class="phh-drow" *ngIf="dossier.autresInformations"><span>Autres infos</span><strong>{{ dossier.autresInformations }}</strong></div>
          <div class="phh-drow"><span>Dernière mise à jour</span><strong>{{ dossier.dateMiseAJour || '—' }}</strong></div>
        </div>
        <div class="m-card phh-box" *ngIf="dossier?.imagesMedicales?.length">
          <h4 style="margin:0">Imagerie Médicale &amp; Scanners ({{ dossier.imagesMedicales.length }})</h4>
          <div class="phh-scans-grid">
            <div class="phh-scan-item" *ngFor="let img of dossier.imagesMedicales" (click)="lightboxImage = img">
              <img *ngIf="!isPdfScan(img)" [src]="getScanUrl(img.url)" [alt]="img.titre" />
              <div *ngIf="isPdfScan(img)" class="phh-scan-pdf"><app-icon name="file-text" [size]="22"></app-icon><span>PDF</span></div>
              <div class="phh-scan-cap">
                <span class="m-pill m-pill-blue">{{ img.typeExamen || 'Scanner' }}</span>
                <strong>{{ img.titre }}</strong>
              </div>
            </div>
          </div>
        </div>
        <div class="m-card phh-empty" *ngIf="!dossier">Aucun dossier médical renseigné pour le moment par un médecin.</div>
      </ng-container>

      <!-- 6. PROFILE & PASSWORD -->
      <ng-container *ngIf="section === 'profile'">
        <div class="m-card phh-box">
          <h4>Mes informations</h4>
          <input type="text" class="m-input" [(ngModel)]="prof.nom" placeholder="Nom complet" />
          <input type="tel" class="m-input" [(ngModel)]="prof.telephone" placeholder="Téléphone" />
          <input type="text" class="m-input" [(ngModel)]="prof.adresse" placeholder="Adresse" />
          <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="saveProfile()">Enregistrer le profil</button>
        </div>

        <div class="m-card phh-box">
          <h4>Sécurité du compte</h4>
          <input type="password" class="m-input" [(ngModel)]="pwForm.current" placeholder="Mot de passe actuel" />
          <input type="password" class="m-input" [(ngModel)]="pwForm.next" placeholder="Nouveau mot de passe (min 6)" />
          <button type="button" class="m-btn m-btn-outline" style="width:100%" (click)="changePassword()">Mettre à jour</button>
        </div>

        <button type="button" class="m-btn m-btn-danger" style="width:100%" (click)="logout()">
          <app-icon name="log-out" [size]="17"></app-icon>
          <span>Se déconnecter</span>
        </button>
      </ng-container>
    </div>

    <!-- RX QR DETAIL SHEET -->
    <div class="m-sheet-backdrop" *ngIf="selectedRx" (click)="selectedRx = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">
          <span class="m-pill m-pill-blue">SCEAU CRYPTOGRAPHIQUE HMAC-SHA256</span>
          <app-qr-code [value]="getRxVerifyUrl(selectedRx)" [size]="156"></app-qr-code>
          <strong style="font-family:monospace;font-size:15px">{{ selectedRx.verificationCode }}</strong>
          <span class="m-pill m-pill-green">Dr. {{ selectedRx.medecinNom }} · {{ selectedRx.date }}</span>
        </div>
        <div style="margin:12px 0;display:flex;flex-wrap:wrap;gap:6px;justify-content:center">
          <span class="m-pill m-pill-blue" *ngFor="let m of (selectedRx.medicaments || [])">{{ m }}</span>
        </div>
        <p style="font-size:12.5px;text-align:center;color:var(--sh-text-muted)">{{ selectedRx.posologie }} · {{ selectedRx.duree }}</p>
        <div *ngIf="selectedRx.medecinSignature" class="phh-rx-sign">
          <span>Signature Dr. {{ selectedRx.medecinNom }}</span>
          <img [src]="selectedRx.medecinSignature" alt="Signature médecin" />
        </div>
        <button type="button" class="m-btn m-btn-primary" style="width:100%" (click)="openVerifyRx(selectedRx)">Ouvrir portail pharmacie</button>
      </div>
    </div>

    <!-- PATIENT SCAN LIGHTBOX -->
    <div class="m-sheet-backdrop" *ngIf="lightboxImage" (click)="lightboxImage = null">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3 style="margin:0 0 6px">{{ lightboxImage.titre }}</h3>
        <p *ngIf="lightboxImage.notes" style="margin:0 0 10px;font-size:12.5px;color:var(--sh-text-muted)">{{ lightboxImage.notes }}</p>
        <div style="background:#0F172A;border-radius:14px;padding:10px;text-align:center">
          <img *ngIf="!isPdfScan(lightboxImage)" [src]="getScanUrl(lightboxImage.url)" [alt]="lightboxImage.titre" style="max-width:100%;max-height:55vh;object-fit:contain;border-radius:8px" />
          <a *ngIf="isPdfScan(lightboxImage)" [href]="getScanUrl(lightboxImage.url)" target="_blank" class="m-btn m-btn-primary" style="margin:20px auto">Ouvrir le PDF</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .phh-wrap{display:flex;flex-direction:column;gap:13px}
    .phh-wrap h2{margin:0;font-size:20px;font-weight:800}
    .phh-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}
    .phh-tile{padding:16px;text-align:left;display:flex;flex-direction:column;gap:7px;cursor:pointer}
    .phh-tile strong{font-size:14.5px;font-weight:800}
    .phh-tile span{font-size:11.5px;color:var(--sh-text-muted)}
    .phh-ic{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center}
    .phh-ic.blue{background:linear-gradient(135deg,#DBEAFE,#EFF6FF);color:#1D4ED8}
    .phh-ic.teal{background:linear-gradient(135deg,#CCFBF1,#E6FAF7);color:#0F766E}
    .phh-ic.purple{background:linear-gradient(135deg,#EDE9FE,#F5F3FF);color:#6D28D9}
    .phh-ic.amber{background:linear-gradient(135deg,#FEF3C7,#FFFBEB);color:#B45309}
    .phh-ic.green{background:linear-gradient(135deg,#D1FAE5,#ECFDF5);color:#047857}
    .phh-ic.slate{background:linear-gradient(135deg,#E2E8F0,#F8FAFC);color:#1E293B}
    .phh-subhead{display:flex;align-items:center;gap:10px}
    .phh-subhead h3{margin:0;font-size:18.5px;font-weight:800}
    .phh-back{width:38px;height:38px;border-radius:12px;border:1px solid var(--sh-border);background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .phh-empty{padding:28px;text-align:center;color:var(--sh-text-muted)}
    .phh-rx{padding:15px;display:flex;flex-direction:column;gap:8px;cursor:pointer}
    .phh-rx-top{display:flex;justify-content:space-between;align-items:center}
    .phh-meds{display:flex;flex-wrap:wrap;gap:6px}
    .phh-rx-meta{display:flex;justify-content:space-between;font-size:12px;color:var(--sh-text-muted)}
    .phh-wallet-pass{position:relative;border-radius:28px;overflow:hidden;background:linear-gradient(135deg,#3730A3 0%,#4F46E5 50%,#0EA5E9 100%);color:#fff;padding:20px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 44px -12px rgba(79,70,229,.42)}
    .phh-wallet-pass::before{content:'';position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#A5B4FC,#38BDF8,#34D399)}
    .phh-wp-head{display:flex;justify-content:space-between;align-items:center}
    .phh-wp-head span{font-size:9.5px;font-weight:800;letter-spacing:.14em;color:#E0E7FF}
    .phh-wp-head h4{margin:3px 0 0;font-size:19px;font-weight:800}
    .phh-wp-blood{padding:7px 14px;border-radius:13px;background:rgba(255,255,255,.22);color:#FFFFFF;font-weight:800}
    .phh-wp-qr{background:#fff;color:#0F172A;border-radius:20px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:9px}
    .phh-scans-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
    .phh-scan-item{border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;background:#F8FAFC;cursor:pointer}
    .phh-scan-item img{width:100%;height:88px;object-fit:cover;display:block}
    .phh-scan-pdf{height:88px;background:#EFF6FF;color:#1565C0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:800;gap:4px}
    .phh-scan-cap{padding:8px;display:flex;flex-direction:column;gap:3px}
    .phh-scan-cap strong{font-size:12px;color:#172B4D}
    .phh-rx-sign{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:11px;background:#F8FAFC;border:1px dashed #CBD5E1;margin-bottom:10px;font-size:11.5px;font-weight:700;color:#475569}
    .phh-rx-sign img{max-height:42px;max-width:130px;object-fit:contain}
    .phh-wp-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .phh-wp-actions button{min-height:40px;border-radius:13px;border:none;background:rgba(255,255,255,.2);color:#fff;font-weight:700;font-size:12.5px;cursor:pointer}
    .phh-box{padding:17px;display:flex;flex-direction:column;gap:11px}
    .phh-box h4{margin:0;font-size:15.5px;font-weight:800}
    .phh-toggle{display:flex;align-items:center;gap:9px;font-size:13px;font-weight:600}
    .phh-view-seg{display:flex;background:#F1F5F9;border-radius:12px;padding:3px}
    .phh-view-seg button{border:none;padding:5px 12px;border-radius:9px;font-size:11.5px;font-weight:700;background:transparent;color:#64748B;cursor:pointer}
    .phh-view-seg button.active{background:#FFFFFF;color:#4F46E5;font-weight:800;box-shadow:0 2px 8px rgba(15,23,42,.08)}
    .phh-body-stage{display:flex;flex-direction:column;align-items:center;padding:14px;border-radius:22px;background:radial-gradient(circle at center,#EEF2FF 0%,#F8FAFC 100%);border:1px solid #E0E7FF}
    .phh-body-svg{width:175px;height:250px}
    .bsil{fill:#CBD5E1;opacity:.65}
    .bzone{fill:rgba(79,70,229,.22);stroke:#4F46E5;stroke-width:1.5;cursor:pointer;transition:all .18s ease}
    .bzone.active{fill:rgba(14,165,233,.48);stroke:#0284C7;stroke-width:2.4}
    .phh-zone-hint{font-size:12px;color:#475569;margin-top:4px}
    .phh-zone-hint strong{color:#4F46E5}
    .phh-chip{border:none;background:#fff;padding:8px 14px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 4px 12px rgba(15,23,42,.05)}
    .phh-chip.active{background:#4F46E5;color:#fff}
    .phh-sym-list{display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto}
    .phh-sym-row{border-radius:14px;border:1px solid var(--sh-border);background:#F8FAFC;overflow:hidden}
    .phh-sym-row.selected{background:#F0FDFA;border-color:#00B89C}
    .phh-sym-toggle{width:100%;display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:none;background:transparent;font-size:13px;font-weight:700;color:inherit;text-align:left;cursor:pointer}
    .phh-sev-row{display:flex;gap:6px;padding:0 12px 9px}
    .phh-sev-row button{flex:1;min-height:28px;border-radius:9px;border:1px solid #99F6E4;background:#fff;font-size:11px;font-weight:700;cursor:pointer}
    .phh-sev-row button.active{background:#060B16;color:#00E5C0;border-color:#060B16}
    .phh-drow{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--sh-border);font-size:13px}
    .phh-drow span{color:var(--sh-text-muted)}
  `]
})
export class PatientHealthHubComponent implements OnInit, OnChanges {
  @Input() userId = '';
  @Input() requestedSection: string | null = null;
  @Output() sectionHandled = new EventEmitter<void>();
  @Output() bookRecommended = new EventEmitter<any>();

  section: 'menu' | 'ordonnances' | 'passport' | 'copilot' | 'diagnostic' | 'dossier' | 'profile' = 'menu';
  ordonnances: any[] = [];
  selectedRx: any = null;
  passportData: any = null;
  ppForm: any = { shareBloodGroup: true, shareAllergies: true, shareConditions: true, shareMedications: true, shareEmergencyContact: true, emergencyContactName: '', emergencyContactPhone: '' };

  bodyView: 'front' | 'back' = 'front';
  bodyRegions: any[] = [
    { id: 'chest', label: 'Thorax & Coeur', symptoms: [{ id: 'chest_pain', label: 'Douleur thoracique' }, { id: 'breathlessness', label: 'Essoufflement' }, { id: 'cough', label: 'Toux' }, { id: 'palpitations', label: 'Palpitations' }] },
    { id: 'head', label: 'Tête & Neuro', symptoms: [{ id: 'headache', label: 'Céphalées / Maux de tête' }, { id: 'dizziness', label: 'Vertiges' }, { id: 'blurred_and_distorted_vision', label: 'Vision floue' }] },
    { id: 'ent', label: 'ORL', symptoms: [{ id: 'throat_irritation', label: 'Mal de gorge' }, { id: 'runny_nose', label: 'Écoulement nasal' }, { id: 'congestion', label: 'Nez bouché' }] },
    { id: 'abdomen', label: 'Abdomen', symptoms: [{ id: 'abdominal_pain', label: 'Douleur abdominale' }, { id: 'nausea', label: 'Nausées' }, { id: 'vomiting', label: 'Vomissements' }, { id: 'diarrhoea', label: 'Diarrhée' }] },
    { id: 'urinary', label: 'Urinaire', symptoms: [{ id: 'burning_micturition', label: 'Brûlures mictionnelles' }, { id: 'dark_urine', label: 'Urines foncées' }] },
    { id: 'musculoskeletal', label: 'Dos & Articulations', symptoms: [{ id: 'back_pain', label: 'Douleur dorsale' }, { id: 'neck_pain', label: 'Douleur cervicale' }, { id: 'joint_pain', label: 'Douleurs articulaires' }] },
    { id: 'skin', label: 'Peau', symptoms: [{ id: 'skin_rash', label: 'Éruption cutanée' }, { id: 'itching', label: 'Démangeaisons' }] },
    { id: 'general', label: 'Général', symptoms: [{ id: 'high_fever', label: 'Fièvre élevée' }, { id: 'fatigue', label: 'Fatigue intense' }, { id: 'chills', label: 'Frissons' }] }
  ];
  activeRegionId = 'chest';
  selectedBodySymptoms: string[] = [];
  severityMap: Record<string, 'mild' | 'moderate' | 'severe'> = {};
  bodyDuration = '2-3 jours';
  aiLoading = false;
  copilotResult: any = null;

  diagInput = '';
  diagBusy = false;
  diagResult: any = null;
  dossier: any = null;
  lightboxImage: any = null;
  prof: any = { nom: '', telephone: '', adresse: '' };
  pwForm = { current: '', next: '' };
  doctors: any[] = [];
  toast = '';

  constructor(private http: HttpClient, private session: AuthSessionService, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const u = this.session.current;
    if (u) this.prof = { nom: u.nom, telephone: u.telephone || '', adresse: u.adresse || '' };
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: list => { this.doctors = (list || []).filter(d => (d.statut || '').toUpperCase() === 'ACTIF'); }
    });
    if (this.requestedSection) this.open(this.requestedSection as any);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['requestedSection'] && this.requestedSection) {
      this.open(this.requestedSection as any);
      this.sectionHandled.emit();
    }
  }

  get sectionTitle(): string {
    const map: Record<string, string> = {
      ordonnances: 'Mes Ordonnances QR', passport: 'Passeport Santé',
      copilot: 'Carte Corporelle IA', diagnostic: 'Diagnostic IA',
      dossier: 'Dossier Médical', profile: 'Mon Profil'
    };
    return map[this.section] || 'Santé';
  }

  open(sec: 'ordonnances' | 'passport' | 'copilot' | 'diagnostic' | 'dossier' | 'profile'): void {
    this.section = sec;
    if (sec === 'ordonnances') {
      this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/patient/${this.userId}`).subscribe({
        next: d => { this.ordonnances = (d || []).sort((a, b) => (b.date || '').localeCompare(a.date || '')); this.cdr.detectChanges(); }
      });
    } else if (sec === 'passport') {
      this.loadPassport();
    } else if (sec === 'copilot') {
      this.http.get<any>(`${environment.aiUrl}/body-map-symptoms`).subscribe({
        next: res => { if (res?.regions?.length) { this.bodyRegions = res.regions; this.cdr.detectChanges(); } },
        error: () => {}
      });
    } else if (sec === 'dossier') {
      this.http.get<any>(`${environment.apiUrl}/api/dossier-medical/patient/${this.userId}`).subscribe({
        next: d => { this.dossier = d; this.cdr.detectChanges(); },
        error: () => { this.dossier = null; }
      });
    }
  }

  loadPassport(): void {
    this.http.get<any>(`${environment.apiUrl}/api/passport/patient/${this.userId}`).subscribe({
      next: res => {
        this.passportData = res;
        const p = res?.passport || {};
        this.ppForm = {
          shareBloodGroup: p.shareBloodGroup !== false,
          shareAllergies: p.shareAllergies !== false,
          shareConditions: p.shareConditions !== false,
          shareMedications: p.shareMedications !== false,
          shareEmergencyContact: p.shareEmergencyContact !== false,
          emergencyContactName: p.emergencyContactName || '',
          emergencyContactPhone: p.emergencyContactPhone || ''
        };
        this.cdr.detectChanges();
      }
    });
  }

  get passportVerifyUrl(): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/verify?id=${this.passportData?.passport?.passportCode || ''}`;
  }

  rotatePassport(): void {
    this.http.post<any>(`${environment.apiUrl}/api/passport/patient/${this.userId}/rotate`, {}).subscribe({
      next: res => { this.passportData = res; this.flash('Nouveau code QR Passeport généré.'); }
    });
  }

  togglePassport(): void {
    this.http.post<any>(`${environment.apiUrl}/api/passport/patient/${this.userId}/toggle-active`, {}).subscribe({
      next: res => { this.passportData = res; this.flash('Visibilité du Passeport mise à jour.'); }
    });
  }

  savePassport(): void {
    this.http.put<any>(`${environment.apiUrl}/api/passport/patient/${this.userId}`, this.ppForm).subscribe({
      next: res => { this.passportData = res; this.flash('Confidentialité enregistrée.'); }
    });
  }

  get currentRegion(): any {
    return this.bodyRegions.find(r => r.id === this.activeRegionId) || this.bodyRegions[0];
  }

  toggleBodySymptom(id: string): void {
    if (this.selectedBodySymptoms.includes(id)) {
      this.selectedBodySymptoms = this.selectedBodySymptoms.filter(x => x !== id);
      delete this.severityMap[id];
    } else {
      this.selectedBodySymptoms = [...this.selectedBodySymptoms, id];
      this.severityMap[id] = 'moderate';
    }
  }

  runCopilot(): void {
    this.aiLoading = true;
    const body = {
      symptoms: this.selectedBodySymptoms,
      severityMap: this.severityMap,
      duration: this.bodyDuration,
      redFlags: {}
    };
    this.http.post<any>(`${environment.aiUrl}/copilot-analyze`, body).subscribe({
      next: res => { this.aiLoading = false; this.copilotResult = res; this.cdr.detectChanges(); },
      error: () => {
        this.http.post<any>(`${environment.apiUrl}/api/ai/copilot-analyze`, body).subscribe({
          next: res => { this.aiLoading = false; this.copilotResult = res; this.cdr.detectChanges(); },
          error: () => { this.aiLoading = false; this.flash('Module IA indisponible.'); }
        });
      }
    });
  }

  runTextDiagnosis(): void {
    this.diagBusy = true;
    const body = { text: this.diagInput };
    this.http.post<any>(`${environment.aiUrl}/predict-from-french`, body).subscribe({
      next: res => { this.diagBusy = false; this.diagResult = res; this.cdr.detectChanges(); },
      error: () => {
        this.http.post<any>(`${environment.apiUrl}/api/ai/predict`, { symptoms: [this.diagInput] }).subscribe({
          next: res => { this.diagBusy = false; this.diagResult = res; this.cdr.detectChanges(); },
          error: () => { this.diagBusy = false; this.flash('Service diagnostic IA indisponible.'); }
        });
      }
    });
  }

  onBookFromCopilot(res: any): void {
    const spec = (res.specialist || '').toLowerCase();
    const doc = this.doctors.find(d => (d.specialite || '').toLowerCase().includes(spec)) || this.doctors[0];
    this.bookRecommended.emit({
      doctor: doc,
      aiResult: {
        aiDiagnosis: res.diseaseFr || res.disease,
        aiConfidence: (res.confidence || 0) / 100,
        symptomsReported: res.symptoms_received || this.selectedBodySymptoms,
        aiTriageLevel: res.triage?.level
      }
    });
  }

  bookFromDiag(res: any): void {
    const spec = (res.specialist || '').toLowerCase();
    const doc = this.doctors.find(d => (d.specialite || '').toLowerCase().includes(spec)) || this.doctors[0];
    this.bookRecommended.emit({
      doctor: doc,
      aiResult: {
        aiDiagnosis: res.disease,
        aiConfidence: (res.confidence || 0) / 100,
        symptomsReported: res.detected_symptoms || [this.diagInput]
      }
    });
  }

  getRxVerifyUrl(rx: any): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/verify?rx=${rx.verificationCode || rx.id}`;
  }

  openVerifyRx(rx: any): void {
    this.selectedRx = null;
    this.router.navigate(['/verify'], { queryParams: { rx: rx.verificationCode } });
  }

  goVerify(): void {
    this.router.navigate(['/verify']);
  }

  saveProfile(): void {
    this.http.put<any>(`${environment.apiUrl}/api/patients/${this.userId}/profil`, this.prof).subscribe({
      next: u => { this.session.updateStoredFields(u); this.flash('Profil mis à jour.'); },
      error: err => this.flash(typeof err?.error === 'string' ? err.error : 'Erreur de mise à jour.')
    });
  }

  changePassword(): void {
    this.http.put(`${environment.apiUrl}/api/users/${this.userId}/change-password`, {
      currentPassword: this.pwForm.current,
      newPassword: this.pwForm.next
    }, { responseType: 'text' }).subscribe({
      next: () => { this.pwForm = { current: '', next: '' }; this.flash('Mot de passe modifié.'); },
      error: err => this.flash(err?.error || 'Mot de passe actuel invalide.')
    });
  }

  logout(): void {
    this.session.logout();
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3400);
  }

  getScanUrl(url: string): string {
    if (!url) return '';
    return url.startsWith('http') ? url : `${environment.apiUrl}${url}`;
  }

  isPdfScan(img: any): boolean {
    return (img?.contentType || '').toLowerCase().includes('pdf');
  }
}
