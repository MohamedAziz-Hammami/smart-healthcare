import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-validation-rdv',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './validation-rdv.html',
  styleUrl: './validation-rdv.css'
})
export class ValidationRdvComponent implements OnInit {

  @Output() navigateTo = new EventEmitter<{ section: string; data?: any }>();
  pendingRdvs: any[] = [];
  confirmedRdvs: any[] = [];
  upcomingConfirmedRdvs: any[] = [];
  pastConfirmedRdvs: any[] = [];
  annuledRdvs: any[] = [];

  medecinId: string = '';
  medecinNom: string = '';
  activeTab: string = 'confirmed';
  toast: { type: string; title: string; message: string } | null = null;

  selectedRdv: any = null;

  showAbsenceModal: boolean = false;
  showAbsenceSuccess: boolean = false;
  absenceModalRdv: any = null;
  absenceModalData: { currentStrikes: number; historyCount: number; maxStrikes: number; banMonths: number } | null = null;
  absenceSuccessInfo: { patientName: string; absences: number; isBanned: boolean; banMonths: number } | null = null;

  showCancelChoiceModal: boolean = false;
  cancelTargetRdv: any = null;

  showProposeModal: boolean = false;
  selectedProposeDate: string = '';
  availableSlots: string[] = [];
  notePatient: string = '';
  proposeTargetRdv: any = null;
  calendarDays: any[] = [];
  currentMonth: Date = new Date();
  selectedSlot: string | null = null;

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) {}

  ngOnInit() {
    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        this.medecinId = user.userId || user.id || user._id || '';
        this.medecinNom = user.nom || '';
      }
    }
    this.loadRdvs();
  }

  private toRdvDateTime(dateStr: string | Date, heure?: string): Date {
    let d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const parts = String(dateStr).split('/');
      if (parts.length === 3) {
        d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      }
    }
    const [h, m] = (heure || '00:00').split(':').map(Number);
    if (!isNaN(h) && !isNaN(m)) {
      d.setHours(h, m, 0, 0);
    } else {
      d.setHours(0, 0, 0, 0);
    }
    return d;
  }

  private sortNewestToOldest(list: any[]): any[] {
    return [...list].sort((a, b) => {
      const aDt = this.toRdvDateTime(a.date, a.heure).getTime();
      const bDt = this.toRdvDateTime(b.date, b.heure).getTime();
      return bDt - aDt;
    });
  }

  private sortOldestToNewest(list: any[]): any[] {
    return [...list].sort((a, b) => {
      const aDt = this.toRdvDateTime(a.date, a.heure).getTime();
      const bDt = this.toRdvDateTime(b.date, b.heure).getTime();
      return aDt - bDt;
    });
  }

  isPastRdvDateTime(rdv: any): boolean {
    const dt = this.toRdvDateTime(rdv?.date, rdv?.heure);
    return dt.getTime() < Date.now();
  }

  loadRdvs() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${this.medecinId}`)
      .subscribe({
        next: (data) => {
          const list = data || [];
          this.pendingRdvs = this.sortNewestToOldest(list.filter(r => r.statut === 'EN_ATTENTE' || r.statut === 'REPORT_PROPOSE'));
          this.confirmedRdvs = list.filter(r => r.statut === 'CONFIRME');
          this.upcomingConfirmedRdvs = this.sortOldestToNewest(this.confirmedRdvs.filter(r => !this.isPastRdvDateTime(r)));
          this.pastConfirmedRdvs = this.sortNewestToOldest(list.filter(r => (r.statut === 'CONFIRME' || r.statut === 'ABSENT') && this.isPastRdvDateTime(r)));
          this.annuledRdvs = this.sortNewestToOldest(list.filter(r => r.statut === 'ANNULE'));
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  openDetail(rdv: any) {
    this.selectedRdv = rdv;
    this.cdr.detectChanges();
  }

  closeDetail() {
    this.selectedRdv = null;
    this.cdr.detectChanges();
  }

  confirmer(rdv: any) {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${rdv.id}/confirmer`, {})
      .subscribe({
        next: () => {
          this.loadRdvs();
          this.showToast('success', 'Rendez-vous confirmé', `Le rendez-vous avec ${rdv.patientNom} a été confirmé.`);
        }
      });
  }

  annuler(rdv: any) {
    this.http.put(`${environment.apiUrl}/api/rendezvous/${rdv.id}/annuler`, {})
      .subscribe({
        next: () => {
          this.loadRdvs();
          this.showToast('error', 'Rendez-vous annulé', `Le rendez-vous avec ${rdv.patientNom} a été annulé définitivement.`);
        }
      });
  }

  confirmerAndClose(rdv: any) {
    this.confirmer(rdv);
    this.closeDetail();
  }

  openAbsenceModal(rdv: any) {
    if (!rdv || !rdv.id) return;
    this.absenceModalRdv = rdv;
    this.http.get<any>(`${environment.apiUrl}/api/users/${rdv.patientId}`).subscribe({
      next: (patient) => {
        const currentStrikes = (patient.absencesNonJustifiees || 0) + 1;
        this.http.get<any>(`${environment.apiUrl}/api/system-config/global`).subscribe({
          next: (cfg) => {
            this.absenceModalData = {
              currentStrikes,
              historyCount: patient.absencesNonJustifiees || 0,
              maxStrikes: cfg.sanctionsAbsence || 3,
              banMonths: cfg.dureeBlocageAbsence || 6
            };
            this.showAbsenceModal = true;
            this.cdr.detectChanges();
          },
          error: () => {
            this.absenceModalData = {
              currentStrikes,
              historyCount: patient.absencesNonJustifiees || 0,
              maxStrikes: 3,
              banMonths: 6
            };
            this.showAbsenceModal = true;
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.absenceModalData = { currentStrikes: 1, historyCount: 0, maxStrikes: 3, banMonths: 6 };
        this.showAbsenceModal = true;
        this.cdr.detectChanges();
      }
    });
  }

  closeAbsenceModal() {
    this.showAbsenceModal = false;
    this.absenceModalRdv = null;
    this.absenceModalData = null;
    this.cdr.detectChanges();
  }

  confirmAbsence() {
    const rdv = this.absenceModalRdv;
    const data = this.absenceModalData;
    if (!rdv || !data) return;

    this.http.put(`${environment.apiUrl}/api/rendezvous/${rdv.id}/absent`, {}).subscribe({
      next: () => {
        rdv.statut = 'ABSENT';
        this.absenceSuccessInfo = {
          patientName: rdv.patientNom,
          absences: data.currentStrikes,
          isBanned: data.currentStrikes >= data.maxStrikes,
          banMonths: data.banMonths
        };
        this.loadRdvs();
        this.closeAbsenceModal();
        this.showAbsenceSuccess = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.closeAbsenceModal();
        this.showToast('error', 'Erreur', "Impossible de signaler l'absence.");
      }
    });
  }

  closeAbsenceSuccess() {
    this.showAbsenceSuccess = false;
    this.absenceSuccessInfo = null;
    this.cdr.detectChanges();
  }

  signalerAbsence(rdv: any) {
    this.openAbsenceModal(rdv);
  }

  annulerAndClose(rdv: any) {
    this.closeDetail();
    this.cancelTargetRdv = rdv;
    this.showCancelChoiceModal = true;
    this.cdr.detectChanges();
  }

  confirmDefinitiveCancel() {
    if (this.cancelTargetRdv) {
      this.annuler(this.cancelTargetRdv);
    }
    this.showCancelChoiceModal = false;
    this.cancelTargetRdv = null;
    this.cdr.detectChanges();
  }

  closeCancelChoice() {
    this.showCancelChoiceModal = false;
    this.cancelTargetRdv = null;
    this.cdr.detectChanges();
  }

  goToDossier(patientId: string, patientNom: string) {
    this.closeDetail();
    this.navigateTo.emit({ section: 'patients', data: { patientId, patientNom } });
  }

  goToPrescription(patientId: string, patientNom: string) {
    this.closeDetail();
    this.navigateTo.emit({ section: 'prescriptions', data: { patientId, patientNom } });
  }

  openProposeModal() {
    this.proposeTargetRdv = this.cancelTargetRdv;
    this.showCancelChoiceModal = false;
    this.cancelTargetRdv = null;
    this.showProposeModal = true;
    this.notePatient = '';
    this.selectedProposeDate = '';
    this.availableSlots = [];
    this.selectedSlot = null;
    this.currentMonth = new Date();
    this.generateCalendar();
    this.cdr.detectChanges();
  }

  closeProposeModal() {
    this.showProposeModal = false;
    this.proposeTargetRdv = null;
    this.cdr.detectChanges();
  }

  generateCalendar() {
    this.calendarDays = [];
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startDayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    for (let i = 0; i < startDayOfWeek; i++) {
      this.calendarDays.push({ empty: true });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      const ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      this.calendarDays.push({
        empty: false,
        date: d,
        dateString: ds,
        dayNum: i,
        past: d < today
      });
    }
    this.cdr.detectChanges();
  }

  prevMonth() {
    this.currentMonth.setMonth(this.currentMonth.getMonth() - 1);
    this.generateCalendar();
  }

  nextMonth() {
    this.currentMonth.setMonth(this.currentMonth.getMonth() + 1);
    this.generateCalendar();
  }

  selectProposeDate(day: any) {
    if (day.empty || day.past) return;
    this.selectedProposeDate = day.dateString;
    this.availableSlots = [];
    this.selectedSlot = null;

    this.http.get<any[]>(`${environment.apiUrl}/api/disponibilites/medecin/${this.medecinId}`)
      .subscribe({
        next: (dispos) => {
          if (dispos && dispos.length > 0) {
            const dispo = dispos.find((d: any) => d.date === this.selectedProposeDate);
            if (dispo && dispo.creneaux) {
              this.availableSlots = [...dispo.creneaux].sort();
            }
          }
          this.cdr.detectChanges();
        }
      });
  }

  getSlotsMatin(): string[] {
    return this.availableSlots.filter(s => parseInt(s.split(':')[0], 10) < 12);
  }

  getSlotsApresMidi(): string[] {
    return this.availableSlots.filter(s => parseInt(s.split(':')[0], 10) >= 12);
  }

  selectSlot(slot: string) {
    this.selectedSlot = slot;
  }

  submitProposal() {
    if (!this.proposeTargetRdv || !this.selectedProposeDate || !this.selectedSlot) return;
    const payload = {
      newDate: this.selectedProposeDate,
      newTime: this.selectedSlot,
      notePatient: this.notePatient
    };

    this.http.put(`${environment.apiUrl}/api/rendezvous/${this.proposeTargetRdv.id}/proposer-report`, payload)
      .subscribe({
        next: () => {
          this.showToast('success', 'Proposition envoyée', `La proposition a été envoyée à ${this.proposeTargetRdv.patientNom}.`);
          this.closeProposeModal();
          this.loadRdvs();
        }
      });
  }

  showToast(type: string, title: string, message: string) {
    this.toast = { type, title, message };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4000);
  }

  formatDate(date: string): string {
    if (!date) return '';
    const months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const d = new Date(date);
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  formatDateShort(date: string): { day: string; month: string } {
    if (!date) return { day: '', month: '' };
    const months = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
    const d = new Date(date);
    return { day: d.getDate().toString(), month: months[d.getMonth()] };
  }

  getRdvEta(rdv: any): string {
    const target = this.toRdvDateTime(rdv?.date, rdv?.heure).getTime();
    const diff = target - Date.now();
    if (diff <= 0) return 'Passé';

    const totalMin = Math.floor(diff / 60000);
    const days = Math.floor(totalMin / (24 * 60));
    const hours = Math.floor((totalMin % (24 * 60)) / 60);

    const targetDateStr = new Date(target).toDateString();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (targetDateStr === new Date().toDateString()) return "Aujourd'hui";
    if (targetDateStr === tomorrow.toDateString()) return 'Demain';

    if (days > 0) return `Dans ${days} j`;
    if (hours > 0) return `Dans ${hours} h`;
    return "Moins d'1 h";
  }
}
