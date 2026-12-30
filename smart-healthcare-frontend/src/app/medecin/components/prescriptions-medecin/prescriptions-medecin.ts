import { Component, OnInit, OnChanges, SimpleChanges, Input, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { QrCodeComponent } from '../../../shared/components/qr-code/qr-code.component';
import { LanOriginService } from '../../../shared/services/lan-origin.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-prescriptions-medecin',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, QrCodeComponent],
  templateUrl: './prescriptions-medecin.html',
  styleUrl: './prescriptions-medecin.css'
})
export class PrescriptionsMedecinComponent implements OnInit, OnChanges {
  @Output() navigateTo = new EventEmitter<any>();

  @Input() patientFilter: { patientId: string; patientNom: string; prescriptionId?: string | null } | null = null;
  @Input() aiSuggestion: any = null;

  medecinId:         string = '';
  medecinNom:        string = '';
  medecinSpecialite: string = '';

  allPrescriptions: any[] = [];
  filtered:         any[] = [];
  renewalRequests:  any[] = [];
  renewalBusyId:    string | null = null;

  searchQuery:      string = '';
  activeDateFilter: string = 'tout';

  loading:              boolean = true;
  selectedPrescription: any     = null;
  showAiBanner          = false;
  aiBannerDisease:      string  = '';
  pendingAiSuggestion:  any     = null;

  showDeleteConfirm: boolean = false;
  deleteLoading:     boolean = false;
  revoking:          boolean = false;
  copiedCode:        boolean = false;
  toast: { type: 'success' | 'error'; message: string } | null = null;

  activePatientFilter: { id: string; nom: string; prescriptionId?: string | null } | null = null;

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private sanitizer: DomSanitizer,
    private lanOriginService: LanOriginService
  ) {}

  ngOnInit() {
    this.lanOriginService.refresh(() => this.cdr.detectChanges());
    const navState = this.router.getCurrentNavigation()?.extras?.state;
    const histState = typeof history !== 'undefined' ? history.state : null;
    const state = (navState || histState) as any;
    if (state?.aiSuggestion) {
      this.showAiBanner = true;
      this.aiBannerDisease = state.aiSuggestion.disease;
      (this as any).selectedMedicationName = state.aiSuggestion.medications[0]?.name;
      (this as any).selectedDose = state.aiSuggestion.medications[0]?.dose;
      (this as any).selectedFrequency = state.aiSuggestion.medications[0]?.frequency;
      (this as any).selectedTiming = state.aiSuggestion.medications[0]?.timing;
      (this as any).selectedMealRelation = state.aiSuggestion.medications[0]?.mealRelation;
      (this as any).selectedDuration = state.aiSuggestion.medications[0]?.duration;
      (this as any).notes = state.aiSuggestion.precautions?.join(' | ');
      if (state.patientId) this.activePatientFilter = { id: state.patientId, nom: state.patientNom || '' };
    }

    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user             = JSON.parse(userStr);
        this.medecinId         = user.userId || user.id || user._id || '';
        this.medecinNom        = (user.nom || '').replace(/^Dr\.\s*/i, '').trim();
        this.medecinSpecialite = user.specialite || user.specialty || user.specialiteMedecin || 'Médecin';

        this.http.get<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}`)
          .subscribe({
            next: (data) => {
              if (data.specialite || data.specialty) {
                this.medecinSpecialite = data.specialite || data.specialty;
                this.cdr.detectChanges();
              }
            }
          });
      }
    }

    if (this.patientFilter) {
      this.activePatientFilter = {
        id: this.patientFilter.patientId,
        nom: this.patientFilter.patientNom,
        prescriptionId: this.patientFilter.prescriptionId
      };
      this.searchQuery = this.patientFilter.patientNom;
    }

    this.load();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['patientFilter'] && !changes['patientFilter'].firstChange) {
      if (this.patientFilter) {
        this.activePatientFilter = {
          id: this.patientFilter.patientId,
          nom: this.patientFilter.patientNom,
          prescriptionId: this.patientFilter.prescriptionId
        };
        this.searchQuery = this.patientFilter.patientNom;
      } else {
        this.activePatientFilter = null;
        this.searchQuery = '';
      }
      this.applyFilters();
    }
    if (changes['aiSuggestion'] && this.aiSuggestion) {
      this.pendingAiSuggestion = this.aiSuggestion;
      this.showAiBanner = true;
      this.aiBannerDisease = this.aiSuggestion.disease || '';
    }
  }

  getSpecialtyIcon(spec: string): SafeHtml {
    const s = (spec || '').toLowerCase();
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
    else if (s.includes('orl'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M62 10 C74 16 82 30 82 48 C82 66 74 80 62 87 C56 91 50 90 47 86 C44 82 44 76 47 73" fill="none"/><path d="M56 20 C65 26 70 38 70 50 C70 62 65 73 56 79" fill="none"/><ellipse cx="44" cy="58" rx="6" ry="9" stroke-width="3.5" fill="currentColor" fill-opacity="0.2"/><path d="M36 50 C33 53 33 62 36 66 C38 68 44 68 44 65" fill="none"/><path d="M47 86 C45 90 46 97 50 97 C54 97 56 91 54 86" fill="none"/></svg>`;
    else if (s.includes('urol'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 30 C10 35 9 43 10 51 C11 59 15 66 21 69 C25 71 29 69 30 65 C31 61 30 57 28 54 C27 51 27 47 28 44 C30 40 30 36 28 32 C25 27 18 26 14 30 Z" fill="currentColor" fill-opacity="0.18"/><path d="M28 43 C32 46 32 55 28 58" stroke-width="2.8"/><path d="M30 50 Q38 50 40 62 L40 78"/><path d="M86 30 C90 35 91 43 90 51 C89 59 85 66 79 69 C75 71 71 69 70 65 C69 61 70 57 72 54 C73 51 73 47 72 44 C70 40 70 36 72 32 C75 27 82 26 86 30 Z" fill="currentColor" fill-opacity="0.18"/><path d="M72 43 C68 46 68 55 72 58" stroke-width="2.8"/><path d="M70 50 Q62 50 60 62 L60 78"/><path d="M40 78 C40 90 44 96 50 96 C56 96 60 90 60 78" fill="currentColor" fill-opacity="0.18"/></svg>`;
    else if (s.includes('endocrin'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><line x1="50" y1="5" x2="50" y2="30"/><path d="M35 42 Q50 38 65 42" fill="none"/><ellipse cx="28" cy="58" rx="20" ry="26" fill="currentColor" fill-opacity="0.2"/><path d="M46 44 C44 48 44 52 46 58 C44 64 44 68 46 72" fill="none"/><ellipse cx="72" cy="58" rx="20" ry="26" fill="currentColor" fill-opacity="0.2"/><path d="M54 44 C56 48 56 52 54 58 C56 64 56 68 54 72" fill="none"/><circle cx="10" cy="50" r="4.5" fill="currentColor" stroke="none"/><circle cx="10" cy="64" r="4.5" fill="currentColor" stroke="none"/><circle cx="90" cy="50" r="4.5" fill="currentColor" stroke="none"/><circle cx="90" cy="64" r="4.5" fill="currentColor" stroke="none"/></svg>`;
    else if (s.includes('rhumato'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="30" y="5" width="40" height="12" rx="5" fill="currentColor" fill-opacity="0.15"/><path d="M30 11 L20 11" stroke-width="3" stroke-linecap="round"/><path d="M70 11 L80 11" stroke-width="3" stroke-linecap="round"/><rect x="28" y="21" width="44" height="12" rx="5" fill="currentColor" fill-opacity="0.15"/><path d="M28 27 L18 27" stroke-width="3" stroke-linecap="round"/><path d="M72 27 L82 27" stroke-width="3" stroke-linecap="round"/><rect x="26" y="37" width="48" height="12" rx="5" fill="currentColor" fill-opacity="0.15"/><path d="M26 43 L16 43" stroke-width="3" stroke-linecap="round"/><path d="M74 43 L84 43" stroke-width="3" stroke-linecap="round"/><rect x="25" y="53" width="50" height="13" rx="5" fill="currentColor" fill-opacity="0.3" stroke-width="4.5"/><path d="M25 59.5 L13 59.5" stroke-width="3.5" stroke-linecap="round"/><path d="M75 59.5 L87 59.5" stroke-width="3.5" stroke-linecap="round"/><line x1="12" y1="54" x2="7" y2="49" stroke-width="2.2" stroke-linecap="round"/><line x1="12" y1="65" x2="7" y2="70" stroke-width="2.2" stroke-linecap="round"/><line x1="88" y1="54" x2="93" y2="49" stroke-width="2.2" stroke-linecap="round"/><line x1="88" y1="65" x2="93" y2="70" stroke-width="2.2" stroke-linecap="round"/><rect x="27" y="70" width="46" height="12" rx="5" fill="currentColor" fill-opacity="0.15"/><path d="M27 76 L17 76" stroke-width="3" stroke-linecap="round"/><path d="M73 76 L83 76" stroke-width="3" stroke-linecap="round"/><rect x="30" y="86" width="40" height="10" rx="5" fill="currentColor" fill-opacity="0.15"/><line x1="33" y1="17" x2="67" y2="17" stroke-width="1.2" opacity="0.4"/><line x1="31" y1="33" x2="69" y2="33" stroke-width="1.2" opacity="0.4"/><line x1="29" y1="49" x2="71" y2="49" stroke-width="1.2" opacity="0.4"/><line x1="28" y1="66" x2="72" y2="66" stroke-width="1.2" opacity="0.4"/><line x1="30" y1="82" x2="70" y2="82" stroke-width="1.2" opacity="0.4"/></svg>`;
    else if (s.includes('gastro'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><line x1="78" y1="8" x2="63" y2="24" stroke-width="8" stroke-linecap="round"/><path d="M63 24 C55 16 39 15 29 28 C19 41 21 64 29 76 C33 82 39 84 41 82 C41 86 39 92 33 92 C27 92 25 86 27 80 C29 74 35 72 39 76 C43 80 49 82 57 76 C65 68 69 54 67 40 C73 34 77 24 73 16 C70 10 65 10 63 16 C62 19 62 22 63 24 Z" fill="currentColor" fill-opacity="0.18"/><path d="M23 50 C31 47 39 49 42 56" stroke-width="2.2" opacity="0.8"/><path d="M23 64 C31 61 39 63 42 70" stroke-width="2.2" opacity="0.8"/></svg>`;
    else if (s.includes('pneumo'))
      svg = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M50 8 L50 30"/><path d="M50 30 C50 30 42 32 36 38"/><path d="M50 30 C50 30 58 32 64 38"/><path d="M36 38 C28 42 20 50 18 60 C16 70 20 80 26 86 C30 90 35 91 39 89 C43 87 46 82 46 76 L46 42 C42 40 39 38 36 38 Z" fill="currentColor" fill-opacity="0.15"/><path d="M21 66 C30 62 40 66 44 78" stroke-width="2.2" opacity="0.7"/><path d="M64 38 C72 42 80 50 82 60 C84 70 80 80 74 86 C70 90 65 91 61 89 C57 87 54 82 54 76 L54 42 C58 40 61 38 64 38 Z" fill="currentColor" fill-opacity="0.15"/><path d="M79 66 C70 62 60 66 56 78" stroke-width="2.2" opacity="0.7"/><path d="M78 52 C70 50 60 51 56 58" stroke-width="1.8" opacity="0.5"/></svg>`;
    else
      svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;

    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  load(showSpinner = true) {
    if (showSpinner) this.loading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/medecin/${this.medecinId}`)
      .subscribe({
        next: (data) => {
          this.allPrescriptions = data.sort((a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          this.applyFilters();
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => { this.loading = false; this.cdr.detectChanges(); }
      });

    if (this.medecinId) {
      this.http.get<any[]>(`${environment.apiUrl}/api/medication-tracker/renewals/medecin/${this.medecinId}`)
        .subscribe({
          next: (list) => {
            this.renewalRequests = list || [];
            this.cdr.detectChanges();
          },
          error: () => {}
        });
    }
  }

  get pendingRenewals(): any[] {
    return (this.renewalRequests || []).filter(r => r.status === 'EN_ATTENTE');
  }

  approveRenewal(req: any) {
    if (!req?.id || this.renewalBusyId) return;
    this.renewalBusyId = req.id;
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/renewals/${req.id}/approve`, {
      comment: 'Renouvellement validé avec nouveau QR signé.'
    }).subscribe({
      next: (res) => {
        this.renewalBusyId = null;
        this.renewalRequests = this.renewalRequests.filter(r => r.id !== req.id);
        this.load(false);
        this.showToast('success', `Ordonnance renouvelée (${res?.prescription?.verificationCode || 'nouveau QR'}) et e-mail envoyé.`);
      },
      error: () => {
        this.renewalBusyId = null;
        this.showToast('error', 'Erreur lors du renouvellement.');
      }
    });
  }

  rejectRenewal(req: any) {
    if (!req?.id || this.renewalBusyId) return;
    this.renewalBusyId = req.id;
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/renewals/${req.id}/reject`, {
      comment: 'Une consultation de contrôle est recommandée avant renouvellement.'
    }).subscribe({
      next: () => {
        this.renewalBusyId = null;
        this.renewalRequests = this.renewalRequests.filter(r => r.id !== req.id);
        this.load(false);
        this.showToast('success', 'Réponse envoyée au patient par notification et e-mail.');
      },
      error: () => {
        this.renewalBusyId = null;
        this.showToast('error', 'Impossible de traiter cette demande.');
      }
    });
  }

  setDateFilter(filter: string) {
    this.activeDateFilter = filter;
    this.applyFilters();
  }

  applyFilters() {
    let result = [...this.allPrescriptions];

    if (this.activePatientFilter) {
      result = result.filter(p => p.patientId === this.activePatientFilter!.id);
    }

    if (this.activeDateFilter !== 'tout') {
      const now = new Date();
      result = result.filter(p => {
        const d = new Date(p.date);
        if (this.activeDateFilter === 'semaine') {
          const weekAgo = new Date(now);
          weekAgo.setDate(now.getDate() - 7);
          return d >= weekAgo;
        } else if (this.activeDateFilter === 'mois') {
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        return true;
      });
    }

    if (!this.activePatientFilter) {
      const q = this.searchQuery.trim().toLowerCase();
      if (q) result = result.filter(p => p.patientNom?.toLowerCase().includes(q));
    }

    this.filtered = result;

    if (this.activePatientFilter?.prescriptionId) {
      const target = result.find(p => (p.id || p._id) === this.activePatientFilter!.prescriptionId);
      if (target) {
        this.selectedPrescription = target;
      }
    }

    this.cdr.detectChanges();
  }

  onSearch() {
    if (this.activePatientFilter && this.searchQuery !== this.activePatientFilter.nom) {
      this.activePatientFilter = null;
    }
    this.applyFilters();
  }

  clearSearch() {
    this.searchQuery         = '';
    this.activePatientFilter = null;
    this.applyFilters();
  }

  clearPatientFilter() {
    this.activePatientFilter = null;
    this.searchQuery         = '';
    this.applyFilters();
  }

  get totalCount():         number { return this.allPrescriptions.length; }
  get filteredCount():      number { return this.filtered.length; }

  get thisMonthCount(): number {
    const now = new Date();
    return this.allPrescriptions.filter(p => {
      const d = new Date(p.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  }

  get thisWeekCount(): number {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    return this.allPrescriptions.filter(p => new Date(p.date) >= weekAgo).length;
  }

  get uniquePatientCount(): number {
    return new Set(this.allPrescriptions.map(p => p.patientId)).size;
  }

  openDetail(p: any) { this.selectedPrescription = p; this.showDeleteConfirm = false; this.copiedCode = false; }
  closeDetail()      { this.selectedPrescription = null; this.showDeleteConfirm = false; this.copiedCode = false; }
  confirmDelete()    { this.showDeleteConfirm = true; this.cdr.detectChanges(); }
  cancelDelete()     { this.showDeleteConfirm = false; this.cdr.detectChanges(); }

  getVerifyUrl(p: any): string {
    const code = p?.verificationCode || p?.id || p?._id || '';
    return `${this.lanOriginService.getOrigin()}/verify?rx=${code}`;
  }

  getStatusInfo(p: any): { key: string; label: string; cls: string } {
    const raw = (p?.status || 'ACTIVE').toUpperCase();
    if (raw === 'DISPENSED') return { key: 'DISPENSED', label: 'Délivrée en pharmacie', cls: 'st-dispensed' };
    if (raw === 'REVOKED') return { key: 'REVOKED', label: 'Révoquée', cls: 'st-revoked' };
    if (raw === 'EXPIRED' || (p?.expiresAt && new Date() > new Date(p.expiresAt + 'T23:59:59'))) {
      return { key: 'EXPIRED', label: 'Expirée', cls: 'st-expired' };
    }
    return { key: 'ACTIVE', label: 'Valide · QR Actif', cls: 'st-active' };
  }

  copyCode(code: string) {
    if (!code || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(code);
    this.copiedCode = true;
    setTimeout(() => {
      this.copiedCode = false;
      this.cdr.detectChanges();
    }, 1800);
  }

  openVerifyPortal(p: any) {
    if (!p?.verificationCode) return;
    this.closeDetail();
    this.router.navigate(['/verify'], { queryParams: { rx: p.verificationCode } });
  }

  revokePrescription() {
    if (!this.selectedPrescription || this.revoking) return;
    const pId = this.selectedPrescription.id || this.selectedPrescription._id;
    this.revoking = true;
    this.http.post<any>(`${environment.apiUrl}/api/prescriptions/${pId}/revoke`, {})
      .subscribe({
        next: (updated) => {
          this.selectedPrescription.status = updated?.status || 'REVOKED';
          this.allPrescriptions = this.allPrescriptions.map(item =>
            (item.id || item._id) === pId ? { ...item, status: 'REVOKED' } : item
          );
          this.applyFilters();
          this.revoking = false;
          this.showToast('success', 'Ordonnance révoquée : le QR code est immédiatement bloqué en pharmacie.');
          this.cdr.detectChanges();
        },
        error: () => {
          this.revoking = false;
          this.showToast('error', 'Impossible de révoquer cette ordonnance.');
          this.cdr.detectChanges();
        }
      });
  }

  private showToast(type: 'success' | 'error', message: string) {
    this.toast = { type, message };
    this.cdr.detectChanges();
    setTimeout(() => {
      this.toast = null;
      this.cdr.detectChanges();
    }, 3500);
  }

  deletePrescription() {
    if (!this.selectedPrescription) return;
    this.deleteLoading = true;
    const pId = this.selectedPrescription.id || this.selectedPrescription._id;

    this.http.delete(`${environment.apiUrl}/api/prescriptions/${pId}`)
      .subscribe({
        next: () => {
          this.allPrescriptions = this.allPrescriptions.filter(p => (p.id || p._id) !== pId);
          this.applyFilters();
          this.deleteLoading = false;
          this.closeDetail();
          this.showToast('success', 'Ordonnance supprimée avec succès.');
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('[Presc] Delete error:', err);
          this.deleteLoading = false;
          this.showToast('error', 'Erreur lors de la suppression. Veuillez réessayer.');
          this.cdr.detectChanges();
        }
      });
  }

  redigerNouveau(p: any) {
    if (!p) return;
    this.closeDetail();
    this.navigateTo.emit({
      section: 'patients',
      data: {
        patientId: p.patientId,
        patientNom: p.patientNom,
        autoOpenPrescription: true
      }
    });
  }

  printPrescription(p: any) {
    const printWindow = window.open('', '_blank', 'width=820,height=640');
    if (!printWindow) return;

    const medsHtml = p.medicaments.map((m: string, i: number) => `
      <tr>
        <td class="med-num">${i + 1}</td>
        <td class="med-name">${m}</td>
      </tr>
    `).join('');

    const html = `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <title>Ordonnance — ${p.patientNom}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:'Segoe UI',Arial,sans-serif; color:#172B4D; background:white; padding:40px; }
    .header { display:flex; justify-content:space-between; align-items:flex-start; padding-bottom:24px; border-bottom:3px solid #1565C0; margin-bottom:28px; }
    .doctor-block h1 { font-size:22px; font-weight:800; color:#1565C0; margin-bottom:4px; }
    .doctor-block p  { font-size:13px; color:#64748B; margin-bottom:2px; }
    .logo-block { text-align:right; }
    .logo-block .logo-title { font-size:18px; font-weight:800; color:#1565C0; }
    .logo-block .logo-sub   { font-size:11px; color:#64748B; margin-top:2px; }
    .date-block { font-size:12px; color:#475569; margin-top:6px; font-weight:600; }
    .patient-section { background:#F5F8FC; border-left:4px solid #1565C0; border-radius:8px; padding:16px 20px; margin-bottom:28px; }
    .patient-section .label { font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:#64748B; margin-bottom:6px; }
    .patient-section .name  { font-size:18px; font-weight:700; color:#172B4D; }
    .ordo-title { font-size:14px; font-weight:800; color:#1565C0; text-transform:uppercase; letter-spacing:0.9px; margin-bottom:16px; padding-bottom:8px; border-bottom:1px solid #E2E8F0; }
    table { width:100%; border-collapse:collapse; margin-bottom:24px; }
    table th { background:#1565C0; color:white; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; padding:10px 14px; text-align:left; }
    table td { padding:12px 14px; font-size:14px; border-bottom:1px solid #E2E8F0; }
    table tr:nth-child(even) td { background:#F8FAFC; }
    .med-num  { width:40px; font-weight:800; color:#1565C0; text-align:center; }
    .med-name { font-weight:600; color:#172B4D; }
    .details-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:24px; }
    .detail-box { background:#F8FAFC; border-radius:8px; padding:14px 16px; border:1px solid #E2E8F0; }
    .detail-box .label { font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.6px; color:#64748B; margin-bottom:6px; }
    .detail-box .value { font-size:14px; font-weight:600; color:#172B4D; }
    .notes-box { background:#FFFBEB; border:1px solid #FDE68A; border-radius:8px; padding:14px 16px; margin-bottom:28px; }
    .notes-box .label { font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.6px; color:#D97706; margin-bottom:6px; }
    .notes-box .value { font-size:13px; color:#475569; line-height:1.6; white-space:pre-line; }
    .footer { display:flex; justify-content:space-between; align-items:flex-end; padding-top:24px; border-top:2px solid #E2E8F0; margin-top:10px; }
    .footer .validity { font-size:11px; color:#64748B; max-width:290px; line-height:1.5; }
    .signature-block { text-align:center; }
    .signature-line  { width:180px; border-bottom:1.5px solid #172B4D; margin-bottom:6px; height:48px; }
    .signature-block p { font-size:12px; color:#172B4D; font-weight:600; }
    @media print { body { padding:20px; } @page { margin:1.5cm; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="doctor-block">
      <h1>Dr. ${this.medecinNom}</h1>
      <p>${this.medecinSpecialite || 'Médecin'}</p>
    </div>
    <div class="logo-block">
      <div class="logo-title">SmartHealthcare</div>
      <div class="logo-sub">Plateforme de santé numérique</div>
      <div class="date-block">Tunis, le ${this.formatDateLong(p.date)}</div>
    </div>
  </div>
  <div class="patient-section">
    <div class="label">Patient</div>
    <div class="name">${p.patientNom}</div>
  </div>
  <div class="ordo-title">Ordonnance médicale</div>
  <table>
    <thead><tr><th style="width:44px">#</th><th>Médicament prescrit</th></tr></thead>
    <tbody>${medsHtml}</tbody>
  </table>
  <div class="details-grid">
    <div class="detail-box"><div class="label">Posologie</div><div class="value">${p.posologie}</div></div>
    <div class="detail-box"><div class="label">Durée du traitement</div><div class="value">${p.duree}</div></div>
  </div>
  ${p.notes ? `<div class="notes-box"><div class="label">Recommandations</div><div class="value">${p.notes}</div></div>` : ''}
  <div class="footer">
    <div class="validity">Cette ordonnance est valable jusqu'au ${p.expiresAt || '3 mois'}. ${p.verificationCode ? `Code de vérification : <strong>${p.verificationCode}</strong> (${this.getVerifyUrl(p)}).` : ''}</div>
    <div class="signature-block">
      <div class="signature-line">${p.medecinSignature ? `<img src="${p.medecinSignature}" alt="Signature" style="max-height:46px;max-width:170px;object-fit:contain;" />` : ''}</div>
      <p>Dr. ${this.medecinNom}</p>
    </div>
  </div>
</body>
</html>`;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 400);
  }

  formatDate(date: string): string {
    if (!date) return '';
    const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
    const d = new Date(date);
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  formatDateLong(date: string): string {
    if (!date) return '';
    const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    const d = new Date(date);
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  getInitial(nom: string): string { return (nom || 'P').charAt(0).toUpperCase(); }
}
