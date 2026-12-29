import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { QrCodeComponent } from '../../../shared/components/qr-code/qr-code.component';
import { LanOriginService } from '../../../shared/services/lan-origin.service';

@Component({
  selector: 'app-health-passport',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, QrCodeComponent],
  templateUrl: './health-passport.component.html',
  styleUrls: ['./health-passport.component.css']
})
export class HealthPassportComponent implements OnInit {
  patientId: string = '';
  loading: boolean = true;
  saving: boolean = false;
  rotating: boolean = false;
  copied: boolean = false;
  feedbackMsg: string = '';
  errorMsg: string = '';

  passport: any = null;
  profile: any = {};
  dossier: any = {};
  activePrescriptionsCount: number = 0;
  totalPrescriptionsCount: number = 0;

  form = {
    emergencyContactName: '',
    emergencyContactPhone: '',
    shareBloodGroup: true,
    shareAllergies: true,
    shareConditions: true,
    shareMedications: true,
    shareEmergencyContact: true
  };

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private lanOriginService: LanOriginService
  ) {}

  ngOnInit(): void {
    this.lanOriginService.refresh(() => this.cdr.detectChanges());
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      this.patientId = user.userId || user.id || user._id || '';
    }
    this.loadPassport();
  }

  get qrBaseOrigin(): string {
    return this.lanOriginService.getOrigin();
  }

  get verifyUrl(): string {
    if (!this.passport?.passportCode) return '';
    return `${this.qrBaseOrigin}/verify?id=${this.passport.passportCode}`;
  }

  get mrzLine1(): string {
    const clean = (this.profile?.nom || 'PATIENT SMARTHEALTHCARE')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9 ]/g, '')
      .trim()
      .replace(/\s+/g, '<<');
    return `P<SHC<<${clean}`.padEnd(36, '<').slice(0, 36);
  }

  get mrzLine2(): string {
    const code = (this.passport?.passportCode || 'SHID0000').replace(/-/g, '');
    const bg = (this.dossier?.groupeSanguin || 'ND').toUpperCase().replace(/[^A-Z0-9+-]/g, '');
    return `${code}<SHC<MED<${bg}`.padEnd(36, '<').slice(0, 36);
  }

  get allergyList(): string[] {
    const raw = (this.dossier?.allergies || '').trim();
    if (!raw || raw.toLowerCase().includes('aucune')) return [];
    return raw.split(/[,;\n]+/).map((s: string) => s.trim()).filter(Boolean);
  }

  loadPassport(): void {
    if (!this.patientId) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.http.get<any>(`${environment.apiUrl}/api/passport/patient/${this.patientId}`).subscribe({
      next: (res) => {
        this.applyResponse(res);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorMsg = 'Impossible de charger votre Passeport Santé.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private applyResponse(res: any): void {
    this.passport = res?.passport || null;
    this.profile = res?.profile || {};
    this.dossier = res?.dossier || {};
    this.activePrescriptionsCount = res?.activePrescriptionsCount || 0;
    this.totalPrescriptionsCount = res?.totalPrescriptionsCount || 0;

    if (this.passport) {
      this.form = {
        emergencyContactName: this.passport.emergencyContactName || '',
        emergencyContactPhone: this.passport.emergencyContactPhone || '',
        shareBloodGroup: this.passport.shareBloodGroup !== false,
        shareAllergies: this.passport.shareAllergies !== false,
        shareConditions: this.passport.shareConditions !== false,
        shareMedications: this.passport.shareMedications !== false,
        shareEmergencyContact: this.passport.shareEmergencyContact !== false
      };
    }
  }

  saveSettings(): void {
    if (!this.patientId || this.saving) return;
    this.saving = true;
    this.feedbackMsg = '';
    this.errorMsg = '';

    this.http.put<any>(`${environment.apiUrl}/api/passport/patient/${this.patientId}`, this.form).subscribe({
      next: (res) => {
        this.applyResponse(res);
        this.saving = false;
        this.feedbackMsg = 'Paramètres de confidentialité et contact d\'urgence enregistrés.';
        this.cdr.detectChanges();
      },
      error: () => {
        this.saving = false;
        this.errorMsg = 'Erreur lors de la sauvegarde des paramètres.';
        this.cdr.detectChanges();
      }
    });
  }

  rotateToken(): void {
    if (!this.patientId || this.rotating) return;
    this.rotating = true;
    this.feedbackMsg = '';
    this.http.post<any>(`${environment.apiUrl}/api/passport/patient/${this.patientId}/rotate`, {}).subscribe({
      next: (res) => {
        this.applyResponse(res);
        this.rotating = false;
        this.feedbackMsg = 'Nouveau QR cryptographique généré. L\'ancien code est immédiatement invalidé.';
        this.cdr.detectChanges();
      },
      error: () => {
        this.rotating = false;
        this.errorMsg = 'Échec de la régénération du jeton.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleActive(): void {
    if (!this.patientId) return;
    this.http.post<any>(`${environment.apiUrl}/api/passport/patient/${this.patientId}/toggle-active`, {}).subscribe({
      next: (res) => {
        this.applyResponse(res);
        this.feedbackMsg = this.passport?.active
          ? 'Passeport Santé activé pour la lecture d\'urgence.'
          : 'Passeport Santé mis en pause : aucun scan externe autorisé.';
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorMsg = 'Impossible de modifier le statut du passeport.';
        this.cdr.detectChanges();
      }
    });
  }

  copyCode(): void {
    if (!this.passport?.passportCode || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(this.passport.passportCode);
    this.copied = true;
    setTimeout(() => {
      this.copied = false;
      this.cdr.detectChanges();
    }, 1800);
  }

  openEmergencyPreview(): void {
    if (!this.passport?.passportCode) return;
    this.router.navigate(['/verify'], { queryParams: { id: this.passport.passportCode } });
  }

  printCard(): void {
    if (typeof window !== 'undefined') window.print();
  }

  getInitials(name: string): string {
    const parts = (name || 'P').trim().split(/\s+/);
    return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('');
  }
}
