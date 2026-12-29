import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-demandes-medecins',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './demandes-medecins.html',
  styleUrl: './demandes-medecins.css'
})
export class DemandesMedecinsComponent implements OnInit, OnChanges {
  @Input() pendingDoctors: any[] = [];
  @Input() reanalyzingDoctorId: string | null = null;
  @Output() valider = new EventEmitter<any>();
  @Output() rejeter = new EventEmitter<any>();
  @Output() ignorer = new EventEmitter<any>();
  @Output() reanalyzeDiploma = new EventEmitter<any>();
  @Output() openDocument = new EventEmitter<string>();
  @Output() navigateTo = new EventEmitter<string>();
  @Output() viewDoctorProfile = new EventEmitter<string>();

  aiModalDoctor: any = null;

  activeTab: 'inscriptions' | 'requetes' = 'inscriptions';

  doctorRequests: any[] = [];
  filteredRequests: any[] = [];
  filterStatus: string = 'EN_ATTENTE';
  filterType: string = '';
  private medecinsById = new Map<string, any>();

  rejectModal: any = null;
  rejectComment: string = '';
  detailsModal: any = null;

  toast: { message: string; type: 'success' | 'error' } | null = null;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.loadMedecins();
    this.loadRequests();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['pendingDoctors'] && this.aiModalDoctor) {
      const updated = (this.pendingDoctors || []).find(d => d.id === this.aiModalDoctor.id);
      if (updated) {
        this.aiModalDoctor = updated;
      } else {
        this.aiModalDoctor = null;
      }
    }
  }

  openAiModal(doctor: any) {
    this.aiModalDoctor = doctor;
    this.cdr.detectChanges();
  }

  getAiVerdictLabel(status: string | null | undefined): string {
    switch ((status || '').toUpperCase()) {
      case 'AUTHENTIQUE': return 'Authentique (IA vérifié)';
      case 'SUSPECT': return 'Suspect / À risque';
      case 'A_VERIFIER': return 'Vérification manuelle conseillée';
      default: return 'Analyse IA en attente';
    }
  }

  getAiVerdictClass(status: string | null | undefined): string {
    switch ((status || '').toUpperCase()) {
      case 'AUTHENTIQUE': return 'ai-v-auth';
      case 'SUSPECT': return 'ai-v-suspect';
      default: return 'ai-v-warn';
    }
  }

  loadMedecins() {
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: (medecins) => {
        const entries: Array<[string, any]> = (medecins || [])
          .map(m => [String(m.id || m._id), m] as [string, any])
          .filter(([id]) => !!id);
        this.medecinsById = new Map(entries);
        this.enrichRequestsWithMedecins();
        this.applyFilters();
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  loadRequests() {
    this.http.get<any[]>(`${environment.apiUrl}/api/doctor-requests`).subscribe({
      next: (data) => {
        this.doctorRequests = (data || []).sort((a, b) =>
          new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime()
        );
        this.enrichRequestsWithMedecins();
        this.applyFilters();
        this.cdr.detectChanges();
      },
      error: () => this.showToast('Erreur lors du chargement des requêtes.', 'error')
    });
  }

  applyFilters() {
    this.filteredRequests = this.doctorRequests.filter(r => {
      const matchStatus = !this.filterStatus || r.status === this.filterStatus;
      const matchType = !this.filterType || r.type === this.filterType;
      return matchStatus && matchType;
    });
    this.cdr.detectChanges();
  }

  setStatusFilter(status: string) {
    this.filterStatus = status;
    this.applyFilters();
  }

  get approvedCount(): number {
    return this.doctorRequests.filter(r => r.status === 'APPROUVE').length;
  }

  get refusedCount(): number {
    return this.doctorRequests.filter(r => r.status === 'REFUSE').length;
  }

  get pendingCount(): number {
    return this.doctorRequests.filter(r => r.status === 'EN_ATTENTE').length;
  }

  getDayForDate(dateStr: string): string {
    if (!dateStr) return '--';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '--';
    return String(d.getDate()).padStart(2, '0');
  }

  getMonthForDate(dateStr: string): string {
    if (!dateStr) return '---';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '---';
    const months = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
    return months[d.getMonth()];
  }

  private enrichRequestsWithMedecins() {
    if (!this.doctorRequests.length || this.medecinsById.size === 0) return;
    this.doctorRequests = this.doctorRequests.map(r => {
      const medecinId = r.medecinId || r.medecin?.id || r.medecin?._id;
      const medecin = medecinId ? this.medecinsById.get(String(medecinId)) : null;
      return {
        ...r,
        medecinSpecialite: r.medecinSpecialite || medecin?.specialite || r.specialite
      };
    });
  }

  approveRequest(req: any) {
    this.http.put<any>(`${environment.apiUrl}/api/doctor-requests/${req.id}/status`, {
      status: 'APPROUVE',
      commentaire: ''
    }).subscribe({
      next: (updated) => {
        this.updateLocal(updated);
        this.showToast(`Demande de Dr. ${req.medecinNom} approuvée.`, 'success');
      },
      error: () => this.showToast("Erreur lors de l'approbation.", 'error')
    });
  }

  openRejectModal(req: any) {
    this.rejectModal = req;
    this.rejectComment = '';
    this.cdr.detectChanges();
  }

  openDetailsModal(req: any) {
    this.detailsModal = req;
    this.cdr.detectChanges();
  }

  onViewDoctorProfile(medecinId: string) {
    this.detailsModal = null;
    this.viewDoctorProfile.emit(medecinId);
  }

  confirmReject() {
    if (!this.rejectModal) return;
    this.http.put<any>(`${environment.apiUrl}/api/doctor-requests/${this.rejectModal.id}/status`, {
      status: 'REFUSE',
      commentaire: this.rejectComment
    }).subscribe({
      next: (updated) => {
        this.updateLocal(updated);
        this.showToast('Demande refusée.', 'error');
        this.rejectModal = null;
        this.cdr.detectChanges();
      },
      error: () => this.showToast('Erreur lors du refus.', 'error')
    });
  }

  private updateLocal(updated: any) {
    const idx = this.doctorRequests.findIndex(r => r.id === updated.id);
    if (idx > -1) this.doctorRequests[idx] = updated;
    this.applyFilters();
    this.cdr.detectChanges();
  }

  formatType(type: string): string {
    switch (type) {
      case 'CONGE': return 'Demande de congé';
      case 'DEROGATION_HORAIRE': return 'Exception de jour';
      case 'CHANGEMENT_HORAIRE': return "Changement d'horaire";
      case 'DUREE_CRENEAU': return 'Durée de créneau';
      default: return type;
    }
  }

  formatDetails(req: any): string {
    const d = req.details;
    if (!d) return '—';
    if (req.type === 'CONGE') return `Du ${d.dateDebut} au ${d.dateFin}${d.motif ? ' — ' + d.motif : ''}`;

    if (req.type === 'DEROGATION_HORAIRE') {
      const dayName = d.jour ? d.jour.charAt(0).toUpperCase() + d.jour.slice(1) : d.date || 'jour';
      const period = d.dateDebutApp && d.dateFinApp ? ` (Du ${d.dateDebutApp} au ${d.dateFinApp})` : '';
      return `Déblocage du ${dayName} de ${d.heureDebut || '—'} à ${d.heureFin || '—'}${period}${d.motif ? ' — ' + d.motif : ''}`;
    }

    if (req.type === 'CHANGEMENT_HORAIRE') {
      const dayName = d.jour ? d.jour.charAt(0).toUpperCase() + d.jour.slice(1) : d.date || 'jour';
      const period = d.dateDebutApp && d.dateFinApp ? ` (Du ${d.dateDebutApp} au ${d.dateFinApp})` : '';
      return `Modification des horaires du ${dayName} de ${d.heureDebut || '—'} à ${d.heureFin || '—'}${period}${d.motif ? ' — ' + d.motif : ''}`;
    }

    if (req.type === 'DUREE_CRENEAU') return `Nouvelle durée : ${d.nouvelleDuree} min`;
    return JSON.stringify(d);
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'EN_ATTENTE': return 'hc-badge-warning';
      case 'APPROUVE': return 'hc-badge-success';
      case 'REFUSE': return 'hc-badge-error';
      default: return '';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'EN_ATTENTE': return 'En attente';
      case 'APPROUVE': return 'Approuvé';
      case 'REFUSE': return 'Refusé';
      default: return status;
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'EN_ATTENTE': return 'clock';
      case 'APPROUVE': return 'check-circle';
      case 'REFUSE': return 'x-circle';
      default: return 'info';
    }
  }

  getTypeIcon(type: string): string {
    switch (type) {
      case 'CONGE': return 'briefcase';
      case 'DEROGATION_HORAIRE': return 'unlock';
      case 'CHANGEMENT_HORAIRE': return 'calendar-clock';
      case 'DUREE_CRENEAU': return 'clock';
      default: return 'clipboard-list';
    }
  }

  getRequestAvatarColor(req: any): string {
    const specialite =
      req?.medecinSpecialite ||
      req?.specialite ||
      req?.medecin?.specialite ||
      req?.medecin?.specialiteNom ||
      req?.details?.specialite ||
      '';
    const s = specialite.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (s.includes('cardio')) return 'linear-gradient(135deg, #DC2626, #991B1B)';
    if (s.includes('dent')) return 'linear-gradient(135deg, #0284C7, #1E40AF)';
    if (s.includes('derm')) return 'linear-gradient(135deg, #EA580C, #C2410C)';
    if (s.includes('ped')) return 'linear-gradient(135deg, #D97706, #92400E)';
    if (s.includes('general') || s.includes('interne')) return 'linear-gradient(135deg, #00A6A6, #0F766E)';
    if (s.includes('gynec')) return 'linear-gradient(135deg, #DB2777, #9D174D)';
    if (s.includes('neuro')) return 'linear-gradient(135deg, #7C3AED, #5B21B6)';
    if (s.includes('ophtalm')) return 'linear-gradient(135deg, #0891B2, #155E75)';
    if (s.includes('orthop')) return 'linear-gradient(135deg, #1565C0, #0D47A1)';
    if (s.includes('psy')) return 'linear-gradient(135deg, #6366F1, #4338CA)';
    if (s) return 'linear-gradient(135deg, #1565C0, #00A6A6)';

    const nameSeed = (req?.medecinNom || '').toLowerCase();
    const palette = [
      'linear-gradient(135deg, #1565C0, #0284C7)',
      'linear-gradient(135deg, #00A6A6, #0F766E)',
      'linear-gradient(135deg, #0F9D58, #047857)',
      'linear-gradient(135deg, #6366F1, #4338CA)',
      'linear-gradient(135deg, #D97706, #B45309)'
    ];
    const hash = nameSeed.split('').reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0);
    return palette[hash % palette.length];
  }

  formatDayLabel(details: any): string {
    const raw = details?.jour || details?.date;
    if (!raw) return 'Jour';
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  formatExactDate(details: any): string {
    const raw = details?.date || details?.dateDebutApp || '';
    if (!raw) return '—';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  }

  formatTimeRange(details: any): string {
    const start = details?.heureDebut || '—';
    const end = details?.heureFin || '—';
    return `${start} - ${end}`;
  }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  formatDateLong(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('fr-FR', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
    });
  }

  computeDuration(dateDebut: string, dateFin: string): string {
    if (!dateDebut || !dateFin) return '';
    const d1 = new Date(dateDebut);
    const d2 = new Date(dateFin);
    const totalDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (totalDays < 1) return '';
    if (totalDays >= 30) {
      const months = Math.floor(totalDays / 30);
      const days = totalDays % 30;
      return days > 0 ? `${months} mois ${days} jour${days > 1 ? 's' : ''}` : `${months} mois`;
    }
    return `${totalDays} jour${totalDays > 1 ? 's' : ''}`;
  }

  getInitials(nom: string): string {
    return (nom || 'D').split(' ').filter(Boolean).map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  showToast(message: string, type: 'success' | 'error') {
    this.toast = { message, type };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4000);
  }
}
