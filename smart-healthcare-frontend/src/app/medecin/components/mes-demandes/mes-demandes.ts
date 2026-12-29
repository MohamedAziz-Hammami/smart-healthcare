import { Component, OnInit, ChangeDetectorRef, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { SystemConfig, SystemConfigService } from '../../../shared/services/system-config.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-mes-demandes',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './mes-demandes.html',
  styleUrl: './mes-demandes.css'
})
export class MesDemandesComponent implements OnInit, OnChanges {
  medecinId: string = '';
  medecinNom: string = '';

  @Input() preSelectType: string = '';
  @Input() preSelectDay: string = '';

  requests: any[] = [];
  filteredRequests: any[] = [];
  filterStatus: string = '';

  sysConfig: SystemConfig | null = null;
  joursSemaine = [
    { key: 'lundi', label: 'Lundi', active: true, dayIndex: 1 },
    { key: 'mardi', label: 'Mardi', active: true, dayIndex: 2 },
    { key: 'mercredi', label: 'Mercredi', active: true, dayIndex: 3 },
    { key: 'jeudi', label: 'Jeudi', active: true, dayIndex: 4 },
    { key: 'vendredi', label: 'Vendredi', active: true, dayIndex: 5 },
    { key: 'samedi', label: 'Samedi', active: false, dayIndex: 6 },
    { key: 'dimanche', label: 'Dimanche', active: false, dayIndex: 0 },
  ];

  showForm: boolean = false;
  requestType: string = 'CONGE';
  formData: any = {};
  isSaving: boolean = false;
  dropdownOpen: boolean = false;
  openHourDropdownOpen: boolean = false;
  closeHourDropdownOpen: boolean = false;

  toast: { message: string; type: 'success' | 'error' } | null = null;
  selectedRequest: any = null;

  readonly durations = [15, 20, 30, 45, 60, 90];
  openingHoursOptions: string[] = [];
  closingHoursOptions: string[] = [];
  fullHoursOptions: string[] = [];

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private configService: SystemConfigService
  ) {}

  ngOnInit() {
    const hrs: string[] = [];
    for (let h = 0; h < 24; h++) {
      const hh = h < 10 ? '0' + h : '' + h;
      hrs.push(`${hh}:00`);
      hrs.push(`${hh}:30`);
    }
    hrs.push('00:00');
    this.fullHoursOptions = hrs;

    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        this.medecinId = u.userId || u.id || u._id || '';
        this.medecinNom = (u.nom || '').replace(/^Dr\.\s*/i, '').trim();
      }
    }

    this.configService.getConfig().subscribe(c => {
      this.sysConfig = c;
      if (c && c.joursActifs) {
        this.joursSemaine.forEach(j => {
          j.active = !!c.joursActifs[j.key as keyof typeof c.joursActifs];
        });
      }
      this.generateHourLists();
    });

    this.loadRequests();

    this.route.queryParams.subscribe(params => {
      if (params['type']) {
        this.requestType = params['type'];
        this.showForm = true;
        this.cdr.detectChanges();
      }
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('click', () => {
        this.dropdownOpen = false;
        this.openHourDropdownOpen = false;
        this.closeHourDropdownOpen = false;
        this.cdr.detectChanges();
      });
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    let hasType = false;
    if (changes['preSelectType'] && changes['preSelectType'].currentValue) {
      this.requestType = changes['preSelectType'].currentValue;
      this.showForm = true;
      this.initFormData();
      hasType = true;
    }
    if (changes['preSelectDay'] && changes['preSelectDay'].currentValue) {
      if (!hasType && !this.formData.jour) {
        this.showForm = true;
      }
      this.formData.jour = changes['preSelectDay'].currentValue;
      if (this.requestType === 'CHANGEMENT_HORAIRE') {
        this.formData.jour = 'lundi';
      }
      this.onJourChange();
    }
    this.cdr.detectChanges();
  }

  loadRequests() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/doctor-requests/medecin/${this.medecinId}`).subscribe({
      next: (data) => {
        this.requests = (data || []).sort((a, b) =>
          new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime()
        );
        this.applyFilter();
        this.cdr.detectChanges();
      },
      error: () => this.showToast('Erreur lors du chargement des demandes.', 'error')
    });
  }

  applyFilter() {
    this.filteredRequests = this.filterStatus
      ? this.requests.filter(r => r.status === this.filterStatus)
      : [...this.requests];
    this.cdr.detectChanges();
  }

  get pendingCount(): number { return this.requests.filter(r => r.status === 'EN_ATTENTE').length; }
  get approvedCount(): number { return this.requests.filter(r => r.status === 'APPROUVE').length; }
  get refusedCount(): number { return this.requests.filter(r => r.status === 'REFUSE').length; }

  openForm() {
    this.showForm = true;
    this.requestType = 'CONGE';
    this.initFormData();
    this.cdr.detectChanges();
  }

  onTypeChange() {
    this.initFormData();
    this.cdr.detectChanges();
  }

  initFormData() {
    this.formData = {};
    this.dropdownOpen = false;
    this.openHourDropdownOpen = false;
    this.closeHourDropdownOpen = false;

    if (this.requestType === 'CONGE') {
      this.formData.dateDebut = '';
      this.formData.dateFin = '';
      this.formData.motif = '';
    } else if (this.requestType === 'CHANGEMENT_HORAIRE') {
      this.formData.jour = 'lundi';
      this.formData.applyMode = 'cette_semaine';
      this.formData.applyWeeks = 4;
      this.formData.applyMonths = 1;
      this.formData.applyStartDate = '';
      this.formData.applyEndDate = '';
      this.formData.heureDebut = '';
      this.formData.heureFin = '';
      this.calculateDates();
    } else if (this.requestType === 'DEROGATION_HORAIRE') {
      this.formData.jour = '';
      this.formData.applyMode = 'cette_semaine';
      this.formData.applyWeeks = 4;
      this.formData.applyMonths = 1;
      this.formData.applyStartDate = '';
      this.formData.applyEndDate = '';
      this.formData.heureDebut = '';
      this.formData.heureFin = '';
    }
  }

  toggleDropdown(event: Event) {
    event.stopPropagation();
    this.dropdownOpen = !this.dropdownOpen;
    this.openHourDropdownOpen = false;
    this.closeHourDropdownOpen = false;
  }

  toggleOpenHourDropdown(event: Event) {
    event.stopPropagation();
    this.openHourDropdownOpen = !this.openHourDropdownOpen;
    this.closeHourDropdownOpen = false;
    this.dropdownOpen = false;
  }

  toggleCloseHourDropdown(event: Event) {
    event.stopPropagation();
    this.closeHourDropdownOpen = !this.closeHourDropdownOpen;
    this.openHourDropdownOpen = false;
    this.dropdownOpen = false;
  }

  selectOpenHour(hour: string, event: Event) {
    event.stopPropagation();
    this.formData.heureDebut = hour;
    this.formData.heureFin = '';
    this.openHourDropdownOpen = false;
  }

  selectCloseHour(hour: string, event: Event) {
    event.stopPropagation();
    this.formData.heureFin = hour;
    this.closeHourDropdownOpen = false;
  }

  getOpeningOptionsForMode(): string[] {
    if (this.requestType === 'CHANGEMENT_HORAIRE') return this.openingHoursOptions;
    return this.fullHoursOptions;
  }

  getClosingOptionsForMode(): string[] {
    if (this.requestType === 'CHANGEMENT_HORAIRE') return this.closingHoursOptions;
    if (!this.formData || !this.formData.heureDebut) return this.fullHoursOptions;
    const idx = this.fullHoursOptions.indexOf(this.formData.heureDebut);
    return idx === -1 ? this.fullHoursOptions : this.fullHoursOptions.slice(idx + 1);
  }

  generateHourLists() {
    const startHour = this.sysConfig?.heureOuverture || '08:00';
    const endHour = this.sysConfig?.heureFermeture || '17:00';

    const opens: string[] = [];
    const [startH, startM] = startHour.split(':').map(Number);
    for (let h = 0; h <= startH; h++) {
      const hh = h < 10 ? '0' + h : '' + h;
      if (h === startH) {
        opens.push(`${hh}:00`);
        if (startM === 30) opens.push(`${hh}:30`);
      } else {
        opens.push(`${hh}:00`);
        opens.push(`${hh}:30`);
      }
    }
    this.openingHoursOptions = opens;

    const closes: string[] = [];
    const [endH, endM] = endHour.split(':').map(Number);
    for (let h = endH; h < 24; h++) {
      const hh = h < 10 ? '0' + h : '' + h;
      if (h === endH) {
        if (endM === 0) closes.push(`${hh}:00`);
        closes.push(`${hh}:30`);
      } else {
        closes.push(`${hh}:00`);
        closes.push(`${hh}:30`);
      }
    }
    closes.push('00:00');
    this.closingHoursOptions = closes;
  }

  selectDay(day: any, event: Event) {
    event.stopPropagation();
    if (this.isDayDisabled(day)) return;
    this.formData.jour = day.key;
    this.dropdownOpen = false;
    this.onJourChange();
  }

  isDayDisabled(day: any): boolean {
    if (this.requestType === 'DEROGATION_HORAIRE') return day.active;
    if (this.requestType === 'CHANGEMENT_HORAIRE') return !day.active;
    return false;
  }

  getSelectedDayLabel(): string {
    if (!this.formData || !this.formData.jour) return '';
    const found = this.joursSemaine.find(j => j.key === this.formData.jour);
    return found ? found.label : '';
  }

  onJourChange() {
    this.calculateDates();
  }

  getClosingHours(): string[] {
    if (!this.formData || !this.formData.heureDebut) return this.openingHoursOptions;
    const idx = this.openingHoursOptions.indexOf(this.formData.heureDebut);
    return idx === -1 ? this.openingHoursOptions : this.openingHoursOptions.slice(idx + 1);
  }

  onApplyModeChange(mode: 'cette_semaine' | 'semaines' | 'mois' | 'plage') {
    this.formData.applyMode = mode;
    this.calculateDates();
  }

  onApplyValueChange(val: number, field: string) {
    if (val < 1) val = 1;
    if (field === 'weeks') this.formData.applyWeeks = val;
    if (field === 'months') this.formData.applyMonths = val;
    this.calculateDates();
  }

  calculateDates() {
    if (!this.formData.jour) {
      this.formData.applyStartDate = '';
      this.formData.applyEndDate = '';
      return;
    }

    const dayObj = this.joursSemaine.find(j => j.key === this.formData.jour);
    if (!dayObj) return;

    const today = new Date();
    const todayIndex = today.getDay();
    const targetIndex = dayObj.dayIndex;

    let daysUntilNext = targetIndex - todayIndex;
    if (daysUntilNext <= 0) daysUntilNext += 7;

    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + daysUntilNext);
    this.formData.applyStartDate = nextDate.toISOString().split('T')[0];

    if (this.formData.applyMode === 'cette_semaine') {
      this.formData.applyEndDate = this.formData.applyStartDate;
    } else if (this.formData.applyMode === 'plage') {
      if (!this.formData.applyEndDate || this.formData.applyEndDate < this.formData.applyStartDate) {
        this.formData.applyEndDate = this.formData.applyStartDate;
      }
    } else {
      const endDate = new Date(nextDate);
      if (this.formData.applyMode === 'semaines') {
        endDate.setDate(endDate.getDate() + (this.formData.applyWeeks * 7) - 1);
      } else if (this.formData.applyMode === 'mois') {
        endDate.setMonth(endDate.getMonth() + this.formData.applyMonths);
        endDate.setDate(endDate.getDate() - 1);
      }
      this.formData.applyEndDate = endDate.toISOString().split('T')[0];
    }
    this.cdr.detectChanges();
  }

  buildDetails(): any {
    switch (this.requestType) {
      case 'CONGE':
        return { dateDebut: this.formData.dateDebut, dateFin: this.formData.dateFin, motif: this.formData.motif || '' };
      case 'DEROGATION_HORAIRE':
      case 'CHANGEMENT_HORAIRE':
        return {
          jour: this.formData.jour,
          heureDebut: this.formData.heureDebut,
          heureFin: this.formData.heureFin,
          applyMode: this.formData.applyMode,
          applyWeeks: this.formData.applyWeeks,
          applyMonths: this.formData.applyMonths,
          dateDebutApp: this.formData.applyStartDate,
          dateFinApp: this.formData.applyEndDate,
          motif: this.formData.motif || ''
        };
      case 'DUREE_CRENEAU':
        return { nouvelleDuree: Number(this.formData.nouvelleDuree), motif: this.formData.motif || '' };
      default:
        return {};
    }
  }

  isFormValid(): boolean {
    switch (this.requestType) {
      case 'CONGE':
        return !!(this.formData.dateDebut && this.formData.dateFin && this.formData.dateDebut <= this.formData.dateFin);
      case 'DEROGATION_HORAIRE':
      case 'CHANGEMENT_HORAIRE':
        return !!(this.formData.jour && this.formData.heureDebut && this.formData.heureFin &&
          this.formData.heureDebut < this.formData.heureFin && this.formData.applyEndDate);
      case 'DUREE_CRENEAU':
        return !!(this.formData.nouvelleDuree);
      default:
        return false;
    }
  }

  submitRequest() {
    if (!this.isFormValid() || this.isSaving) return;
    this.isSaving = true;
    const payload = {
      medecinId: this.medecinId,
      medecinNom: this.medecinNom,
      type: this.requestType,
      details: this.buildDetails()
    };
    this.http.post<any>(`${environment.apiUrl}/api/doctor-requests`, payload).subscribe({
      next: (saved) => {
        this.requests.unshift(saved);
        this.applyFilter();
        this.showForm = false;
        this.isSaving = false;
        this.showToast("Demande envoyée à l'administration.", 'success');
        this.cdr.detectChanges();
      },
      error: () => {
        this.isSaving = false;
        this.showToast("Erreur lors de l'envoi.", 'error');
      }
    });
  }

  openDetailsModal(req: any) {
    this.selectedRequest = req;
    this.cdr.detectChanges();
  }

  cancelRequest(req: any, event?: Event) {
    if (event) event.stopPropagation();
    if (!confirm('Voulez-vous vraiment annuler cette demande ?')) return;
    this.http.delete(`${environment.apiUrl}/api/doctor-requests/${req.id}`).subscribe({
      next: () => {
        this.requests = this.requests.filter(r => r.id !== req.id);
        this.applyFilter();
        this.showToast('Demande annulée.', 'success');
        this.cdr.detectChanges();
      },
      error: () => this.showToast("Erreur lors de l'annulation.", 'error')
    });
  }

  formatType(type: string): string {
    switch (type) {
      case 'CONGE': return 'Demande de congé';
      case 'DEROGATION_HORAIRE': return 'Exception de jour';
      case 'CHANGEMENT_HORAIRE': return 'Changement horaire';
      case 'DUREE_CRENEAU': return 'Durée de créneau';
      default: return type;
    }
  }

  formatDetails(req: any): string {
    const d = req.details;
    if (!d) return '—';
    if (req.type === 'CONGE') return `Du ${d.dateDebut} au ${d.dateFin}${d.motif ? ' — ' + d.motif : ''}`;
    if (req.type === 'DEROGATION_HORAIRE') {
      const dayName = d.jour ? d.jour.charAt(0).toUpperCase() + d.jour.slice(1) : d.date;
      const period = d.dateDebutApp && d.dateFinApp ? ` (Du ${d.dateDebutApp} au ${d.dateFinApp})` : '';
      return `Déblocage des ${dayName}s de ${d.heureDebut} à ${d.heureFin}${period}${d.motif ? ' — ' + d.motif : ''}`;
    }
    if (req.type === 'CHANGEMENT_HORAIRE') {
      const dayName = d.jour ? d.jour.charAt(0).toUpperCase() + d.jour.slice(1) : d.date;
      const period = d.dateDebutApp && d.dateFinApp ? ` (Du ${d.dateDebutApp} au ${d.dateFinApp})` : '';
      return `Modification des horaires du ${dayName} de ${d.heureDebut} à ${d.heureFin}${period}${d.motif ? ' — ' + d.motif : ''}`;
    }
    if (req.type === 'DUREE_CRENEAU') return `Nouvelle durée : ${d.nouvelleDuree} min${d.motif ? ' — ' + d.motif : ''}`;
    return JSON.stringify(d);
  }

  getStatusClass(s: string): string {
    return s === 'EN_ATTENTE' ? 'hc-badge-warning' : s === 'APPROUVE' ? 'hc-badge-success' : 'hc-badge-error';
  }

  getStatusLabel(s: string): string {
    return s === 'EN_ATTENTE' ? 'En attente' : s === 'APPROUVE' ? 'Approuvé' : 'Refusé';
  }

  getTypeIcon(type: string): string {
    return type === 'CONGE' ? 'calendar-x' : type === 'DEROGATION_HORAIRE' ? 'unlock' : type === 'CHANGEMENT_HORAIRE' ? 'clock' : 'sliders';
  }

  computeDuration(dateDebut: string, dateFin: string): string {
    if (!dateDebut || !dateFin) return '';
    const d1 = new Date(dateDebut);
    const d2 = new Date(dateFin);
    const diffMs = d2.getTime() - d1.getTime();
    if (diffMs < 0) return '';
    const totalDays = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
    if (totalDays >= 30) {
      const months = Math.floor(totalDays / 30);
      const days = totalDays % 30;
      return days > 0 ? `${months} mois ${days} jour${days > 1 ? 's' : ''}` : `${months} mois`;
    }
    return `${totalDays} jour${totalDays > 1 ? 's' : ''}`;
  }

  formatDateLong(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  }

  formatShortDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  }

  getDateParts(d: string): { day: string; month: string } {
    if (!d) return { day: '—', month: '—' };
    const date = new Date(d);
    const day = date.getDate().toString().padStart(2, '0');
    const months = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
    return { day, month: months[date.getMonth()] };
  }

  formatShortDetail(req: any): string {
    const d = req.details;
    if (!d) return '—';
    if (req.type === 'CONGE') return `${this.formatShortDate(d.dateDebut)} au ${this.formatShortDate(d.dateFin)}`;
    if (req.type === 'DEROGATION_HORAIRE' || req.type === 'CHANGEMENT_HORAIRE') {
      const dayName = d.jour ? d.jour.charAt(0).toUpperCase() + d.jour.slice(1) : 'Jour';
      return `${dayName} · ${d.heureDebut} – ${d.heureFin}`;
    }
    if (req.type === 'DUREE_CRENEAU') return `Durée ${d.nouvelleDuree} min`;
    return '—';
  }

  getRequestMessage(req: any): string {
    if (req.status === 'EN_ATTENTE') {
      return "L'administration examine votre demande. Vous serez notifié dès son traitement.";
    }
    if (req.status === 'APPROUVE') {
      return "Votre demande a été approuvée par l'administration.";
    }
    return 'Votre demande a été refusée.' + (req.commentaireAdmin ? ' Motif : ' + req.commentaireAdmin : '');
  }

  showToast(message: string, type: 'success' | 'error') {
    this.toast = { message, type };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4000);
  }
}
