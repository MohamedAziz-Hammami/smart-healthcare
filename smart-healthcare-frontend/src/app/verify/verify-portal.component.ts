import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { IconComponent } from '../shared/components/icon/icon.component';

@Component({
  selector: 'app-verify-portal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent],
  templateUrl: './verify-portal.component.html',
  styleUrls: ['./verify-portal.component.css']
})
export class VerifyPortalComponent implements OnInit {
  mode: 'prescription' | 'passport' = 'prescription';
  codeInput: string = '';
  loading: boolean = false;
  dispensing: boolean = false;
  fromQrParam: boolean = false;
  showManualLookup: boolean = false;
  pharmacyName: string = 'Pharmacie Centrale Agréée';

  rxResult: any = null;
  passportResult: any = null;
  errorMsg: string = '';
  actionMsg: string = '';

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['rx']) {
        this.mode = 'prescription';
        this.codeInput = String(params['rx']).trim();
        this.fromQrParam = true;
        this.showManualLookup = false;
        this.verify();
      } else if (params['id']) {
        this.mode = 'passport';
        this.codeInput = String(params['id']).trim();
        this.fromQrParam = true;
        this.showManualLookup = false;
        this.verify();
      }
    });
  }

  setMode(mode: 'prescription' | 'passport'): void {
    this.mode = mode;
    this.rxResult = null;
    this.passportResult = null;
    this.errorMsg = '';
    this.actionMsg = '';
  }

  toggleManualLookup(): void {
    this.showManualLookup = !this.showManualLookup;
  }

  verify(): void {
    const clean = this.codeInput.trim().toUpperCase();
    if (!clean) {
      this.errorMsg = 'Saisissez un code de vérification (ex. SH-RX-... ou SH-ID-...).';
      return;
    }

    if (clean.startsWith('SH-ID-')) {
      this.mode = 'passport';
    } else if (clean.startsWith('SH-RX-')) {
      this.mode = 'prescription';
    }

    this.loading = true;
    this.errorMsg = '';
    this.actionMsg = '';
    this.rxResult = null;
    this.passportResult = null;

    const endpoint = this.mode === 'prescription'
      ? `${environment.apiUrl}/api/verify/prescription/${encodeURIComponent(clean)}`
      : `${environment.apiUrl}/api/verify/passport/${encodeURIComponent(clean)}`;

    this.http.get<any>(endpoint).subscribe({
      next: (res) => {
        if (this.mode === 'prescription') this.rxResult = res;
        else this.passportResult = res;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorMsg = 'Impossible de joindre le serveur de vérification cryptographique.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  dispense(): void {
    if (!this.rxResult?.code || this.dispensing) return;
    this.dispensing = true;
    this.errorMsg = '';
    this.actionMsg = '';

    this.http.post<any>(
      `${environment.apiUrl}/api/verify/prescription/${encodeURIComponent(this.rxResult.code)}/dispense`,
      { pharmacyName: this.pharmacyName || 'Pharmacie Officinale Vérifiée' }
    ).subscribe({
      next: (res) => {
        this.rxResult = res;
        this.dispensing = false;
        this.actionMsg = 'Délivrance enregistrée et scellée. Le patient a été notifié.';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.dispensing = false;
        this.errorMsg = err?.error?.message || 'Impossible de valider la délivrance.';
        this.cdr.detectChanges();
      }
    });
  }

  getRxVerdictMeta(): { cls: string; icon: string; title: string } {
    const v = this.rxResult?.verdict;
    if (v === 'VALID') return { cls: 'verdict-valid', icon: 'check-circle', title: 'ORDONNANCE AUTHENTIQUE & ACTIVE' };
    if (v === 'DISPENSED') return { cls: 'verdict-dispensed', icon: 'shield-check', title: 'ORDONNANCE DÉJÀ DÉLIVRÉE' };
    if (v === 'EXPIRED') return { cls: 'verdict-warn', icon: 'clock', title: 'ORDONNANCE EXPIRÉE' };
    if (v === 'REVOKED') return { cls: 'verdict-danger', icon: 'ban', title: 'ORDONNANCE RÉVOQUÉE' };
    if (v === 'TAMPERED') return { cls: 'verdict-danger', icon: 'alert-triangle', title: 'SIGNATURE INVALIDE / ALTÉRÉE' };
    return { cls: 'verdict-danger', icon: 'alert-triangle', title: 'CODE INTROUVABLE' };
  }

  getPassportAllergies(): string[] {
    const raw = (this.passportResult?.allergies || '').trim();
    if (!raw || raw.toLowerCase().includes('aucune') || raw.toLowerCase().includes('masqué')) return [];
    return raw.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean);
  }

  getPassportInitials(): string {
    const name = this.passportResult?.patientNom || 'P';
    const parts = name.trim().split(/\s+/);
    return parts.slice(0, 2).map((p: string) => p.charAt(0).toUpperCase()).join('') || 'SH';
  }

  getPassportMrzLine1(): string {
    const clean = (this.passportResult?.patientNom || 'PATIENT SMARTHEALTHCARE')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9 ]/g, '')
      .trim()
      .replace(/\s+/g, '<<');
    return `P<SHC<<${clean}`.padEnd(36, '<').slice(0, 36);
  }

  getPassportMrzLine2(): string {
    const code = (this.passportResult?.code || 'SHID0000').replace(/-/g, '');
    const bg = (this.passportResult?.bloodGroup || 'ND').toUpperCase().replace(/[^A-Z0-9+-]/g, '');
    const scans = String(this.passportResult?.scanCount || 0).padStart(3, '0');
    return `${code}<SHC<${bg}<S${scans}`.padEnd(36, '<').slice(0, 36);
  }
}
