import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MedicalIllustrationComponent } from '../../../shared/components/medical-illustration/medical-illustration.component';
import { QrCodeComponent } from '../../../shared/components/qr-code/qr-code.component';
import { LanOriginService } from '../../../shared/services/lan-origin.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-ordonnances',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, MedicalIllustrationComponent, QrCodeComponent],
  templateUrl: './ordonnances.html',
  styleUrl: './ordonnances.css'
})
export class OrdonnancesComponent implements OnInit {
  @Output() openPillTracker = new EventEmitter<void>();
  patientId: string = '';
  patientNom: string = 'Patient';
  ordonnances: any[] = [];
  loading: boolean = true;
  selectedOrdonnance: any = null;
  copiedCode: boolean = false;

  // Filter state
  filterMode: 'recent' | 'by-doctor' = 'recent';
  selectedDoctorFilter: string = '';
  
  // Mapping for real specialties
  medecinSpecialtyMap: Map<string, string> = new Map();

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private router: Router,
    private lanOriginService: LanOriginService
  ) {}

  ngOnInit() {
    this.lanOriginService.refresh(() => this.cdr.detectChanges());
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      this.patientId = user.userId || user.id || user._id || '';
      this.patientNom = user.nom || 'Patient';
    }
    this.loadOrdonnances();
  }

  loadOrdonnances() {
    if (!this.patientId) return;
    this.loading = true;

    // First, fetch rendezvous to build a specialty map for doctors
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/patient/${this.patientId}`)
      .subscribe({
        next: (rdvs) => {
          rdvs.forEach(r => {
            if (r.medecinNom && r.specialite) {
              this.medecinSpecialtyMap.set(r.medecinNom, r.specialite);
            }
          });
          
          // Now fetch prescriptions
          this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/patient/${this.patientId}`)
            .subscribe({
              next: (data) => {
                this.ordonnances = data.map(ord => ({
                  ...ord,
                  // Assign real specialty from map if available
                  specialite: ord.specialite || this.medecinSpecialtyMap.get(ord.medecinNom) || 'Médecine Générale'
                })).sort((a, b) =>
                  new Date(b.date).getTime() - new Date(a.date).getTime()
                );
                this.loading = false;
                this.cdr.detectChanges();
              },
              error: (err) => {
                console.error('Erreur ordonnances:', err);
                this.loading = false;
                this.cdr.detectChanges();
              }
            });
        },
        error: (err) => {
          console.error('Erreur rdv map:', err);
          // Fallback to prescriptions only if rdv fails
          this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/patient/${this.patientId}`)
            .subscribe({
              next: (data) => {
                this.ordonnances = data.sort((a, b) =>
                  new Date(b.date).getTime() - new Date(a.date).getTime()
                );
                this.loading = false;
                this.cdr.detectChanges();
              },
              error: (err) => {
                this.loading = false;
                this.cdr.detectChanges();
              }
            });
        }
      });
  }

  // ── Stats ──
  get totalOrdonnances(): number {
    return this.ordonnances.length;
  }

  get totalMedecins(): number {
    const unique = new Set(this.ordonnances.map(o => o.medecinNom));
    return unique.size;
  }

  get ordonnancesCeMois(): number {
    const now = new Date();
    return this.ordonnances.filter(o => {
      const d = new Date(o.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  }

  // ── Unique doctors for dropdown ──
  get uniqueDoctors(): string[] {
    const unique = Array.from(new Set(this.ordonnances.map(o => o.medecinNom)));
    return unique.sort();
  }

  // Helper to format notes with newlines for bullet points
  formatNotes(notes: string): string {
    if (!notes) return '';
    // If note has dashes, ensure they start on a new line
    return notes.replace(/- /g, '\n- ').trim();
  }

  // Helper to get specialty name
  getSpecialtyName(docName: string): string {
    return this.medecinSpecialtyMap.get(docName) || 'Médecine Générale';
  }

  // Helper to get specialty icon (SMV)
  getSpecialtyIcon(specialty: string): SafeHtml {
    const s = (specialty || '').toLowerCase();
    let svg = '';

    if (s.includes('cardio'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
    else if (s.includes('dent'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C9 2 6 4 6 7c0 1.5.5 3 1 4.5C8 14 8 17 9 20c.4 1.2 1 2 1.8 2 .8 0 1.2-.8 1.5-2l.7-4 .7 4c.3 1.2.7 2 1.5 2 .8 0 1.4-.8 1.8-2 1-3 1-6 2-8.5.5-1.5 1-3 1-4.5 0-3-3-5-6-5z"/></svg>`;
    else if (s.includes('derm'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>`;
    else if (s.includes('péd') || s.includes('ped'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="6"/><circle cx="6.5" cy="7.5" r="2.5"/><circle cx="17.5" cy="7.5" r="2.5"/><circle cx="10" cy="12" r="0.8" fill="currentColor" stroke="none"/><circle cx="14" cy="12" r="0.8" fill="currentColor" stroke="none"/><path d="M10 15.5c.5.8 1 1.2 2 1.2s1.5-.4 2-1.2"/></svg>`;
    else if (s.includes('général') || s.includes('general') || s.includes('interne'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;
    else if (s.includes('gynéc') || s.includes('gynec'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M12 13v8M9 18h6"/></svg>`;
    else if (s.includes('neuro'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.46 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.14Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.46 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.14Z"/></svg>`;
    else if (s.includes('ophtalm'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    else if (s.includes('rhumato') || s.includes('ortho'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m8 15 4-4 4 4m-4-4v10M5.505 10.5A5.5 5.5 0 1 1 12 5a5.44 5.44 0 0 1 5.5 5.5"/></svg>`;
    else if (s.includes('psy'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0-9-9 9.1 9.1 0 0 0 9 9z"/><path d="M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0z"/><path d="M12 7v5"/></svg>`;
    else if (s.includes('uro'))
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
    else
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;

    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  // ── Filtered list ──
  get filteredOrdonnances(): any[] {
    if (this.filterMode === 'by-doctor') {
      if (!this.selectedDoctorFilter) return []; // Don't show anything until a doctor is picked
      return this.ordonnances.filter(o => o.medecinNom === this.selectedDoctorFilter);
    }
    // 'recent' — already sorted by date desc
    return this.ordonnances;
  }

  setFilter(mode: 'recent' | 'by-doctor') {
    this.filterMode = mode;
    if (mode === 'recent') {
      this.selectedDoctorFilter = '';
    }
    this.cdr.detectChanges();
  }

  countByDoctor(doc: string): number {
    return this.ordonnances.filter(o => o.medecinNom === doc).length;
  }

  selectDoctor(doc: string) {
    this.selectedDoctorFilter = doc;
    this.filterMode = 'by-doctor';
    this.cdr.detectChanges();
  }

  openDetail(ord: any) {
    this.selectedOrdonnance = ord;
    this.copiedCode = false;
  }

  get qrBaseOrigin(): string {
    return this.lanOriginService.getOrigin();
  }

  getVerifyUrl(ord: any): string {
    const code = ord?.verificationCode || ord?.id || '';
    return `${this.qrBaseOrigin}/verify?rx=${code}`;
  }

  getStatusInfo(ord: any): { key: string; label: string; cls: string } {
    const raw = (ord?.status || 'ACTIVE').toUpperCase();
    if (raw === 'DISPENSED') return { key: 'DISPENSED', label: 'Délivrée', cls: 'st-dispensed' };
    if (raw === 'REVOKED') return { key: 'REVOKED', label: 'Révoquée', cls: 'st-revoked' };
    if (raw === 'EXPIRED' || (ord?.expiresAt && new Date() > new Date(ord.expiresAt + 'T23:59:59'))) {
      return { key: 'EXPIRED', label: 'Expirée', cls: 'st-expired' };
    }
    return { key: 'ACTIVE', label: 'Valide · QR', cls: 'st-active' };
  }

  copyVerificationCode(code: string): void {
    if (!code || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(code);
    this.copiedCode = true;
    setTimeout(() => {
      this.copiedCode = false;
      this.cdr.detectChanges();
    }, 1800);
  }

  openVerifyPortal(ord: any): void {
    if (!ord?.verificationCode) return;
    this.router.navigate(['/verify'], { queryParams: { rx: ord.verificationCode } });
  }

  printOrdonnance() {
    window.print();
  }

  closeDetail() {
    this.selectedOrdonnance = null;
  }

  formatDate(date: string): string {
    if (!date) return '';
    const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                    'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    const d = new Date(date);
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
}