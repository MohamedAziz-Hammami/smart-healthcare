import { Component, OnInit, OnDestroy, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MessagingRealtimeService } from '../../../shared/services/messaging-realtime.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-pill-tracker',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './pill-tracker.component.html',
  styleUrl: './pill-tracker.component.css'
})
export class PillTrackerComponent implements OnInit, OnDestroy {
  @Output() openOrdonnances = new EventEmitter<void>();

  patientId: string = '';
  patientNom: string = 'Patient';
  patientEmail: string = '';
  selectedDate: string = '';

  loading: boolean = true;
  sendingReminder: boolean = false;
  renewalBusyId: string | null = null;

  dashboard: any = {
    date: '',
    timeline: [],
    treatments: [],
    todayTotal: 0,
    todayTaken: 0,
    todayMissed: 0,
    todayPending: 0,
    todayRate: 100,
    adherenceRate: 100,
    streakDays: 0,
    weeklyTrend: [],
    emailCount: 0
  };

  emails: any[] = [];
  showEmailDrawer: boolean = false;
  selectedEmail: any = null;
  safeEmailHtml: SafeHtml = '';

  browserPermission: string = 'default';
  toast: { type: 'success' | 'error' | 'info'; message: string } | null = null;
  readonly Math = Math;
  private rtSub: any;

  readonly slotOrder = [
    { key: 'MATIN', label: 'Matin', time: '08:00', icon: 'sunrise' },
    { key: 'MIDI', label: 'Midi', time: '12:30', icon: 'sun' },
    { key: 'SOIR', label: 'Soir', time: '19:30', icon: 'sunset' },
    { key: 'NUIT', label: 'Nuit', time: '22:00', icon: 'moon' }
  ];

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private realtime: MessagingRealtimeService
  ) {}

  ngOnInit(): void {
    this.selectedDate = this.todayIso();
    if (typeof Notification !== 'undefined') {
      this.browserPermission = Notification.permission;
    }
    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        this.patientId = u.userId || u.id || u._id || '';
        this.patientNom = u.nom || 'Patient';
        this.patientEmail = u.email || '';
      }
    }
    this.loadDashboard();
    this.loadEmails();

    this.rtSub = this.realtime.inboxEvents$.subscribe(ev => {
      if (ev.event === 'MEDICATION_REMINDER') {
        this.loadEmails();
        this.loadDashboard(false);
        this.showToast('info', ev.titre || 'Rappel médicament envoyé par e-mail');
      }
    });
  }

  ngOnDestroy(): void {
    if (this.rtSub) this.rtSub.unsubscribe();
  }

  todayIso(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  loadDashboard(showSpinner = true): void {
    if (!this.patientId) return;
    if (showSpinner) this.loading = true;
    this.http
      .get<any>(`${environment.apiUrl}/api/medication-tracker/patient/${this.patientId}/today?date=${this.selectedDate}`)
      .subscribe({
        next: data => {
          this.dashboard = data || this.dashboard;
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.loading = false;
          this.cdr.detectChanges();
        }
      });
  }

  loadEmails(): void {
    if (!this.patientId) return;
    this.http
      .get<any[]>(`${environment.apiUrl}/api/medication-tracker/patient/${this.patientId}/emails`)
      .subscribe({
        next: list => {
          this.emails = list || [];
          if (this.emails.length > 0 && !this.selectedEmail) {
            this.selectEmail(this.emails[0]);
          }
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  shiftDate(deltaDays: number): void {
    const base = this.selectedDate ? new Date(this.selectedDate + 'T12:00:00') : new Date();
    base.setDate(base.getDate() + deltaDays);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const day = String(base.getDate()).padStart(2, '0');
    this.selectedDate = `${y}-${m}-${day}`;
    this.loadDashboard();
  }

  onDatePicked(): void {
    this.loadDashboard();
  }

  get isToday(): boolean {
    return this.selectedDate === this.todayIso();
  }

  get slotGroups(): Array<{ key: string; label: string; time: string; icon: string; items: any[] }> {
    const list: any[] = this.dashboard?.timeline || [];
    const groups: Array<{ key: string; label: string; time: string; icon: string; items: any[] }> = [];
    for (const def of this.slotOrder) {
      const items = list.filter(i => i.doseSlot === def.key);
      if (items.length > 0) {
        groups.push({ ...def, items });
      }
    }
    const others = list.filter(i => !this.slotOrder.some(d => d.key === i.doseSlot));
    if (others.length > 0) {
      groups.push({ key: 'AUTRE', label: 'Autre moment', time: '09:00', icon: 'clock', items: others });
    }
    return groups;
  }

  markDose(item: any, status: 'PRIS' | 'OUBLIE'): void {
    if (!this.patientId) return;
    this.http
      .post<any>(`${environment.apiUrl}/api/medication-tracker/dose`, {
        patientId: this.patientId,
        prescriptionId: item.prescriptionId,
        medicament: item.medicament,
        doseSlot: item.doseSlot,
        scheduledDate: this.selectedDate,
        status
      })
      .subscribe({
        next: updated => {
          this.dashboard = updated;
          this.showToast(
            status === 'PRIS' ? 'success' : 'info',
            status === 'PRIS'
              ? `Prise enregistrée : ${item.medicament} (${item.slotLabel})`
              : `Oubli noté : ${item.medicament} (${item.slotLabel})`
          );
          this.cdr.detectChanges();
        },
        error: () => this.showToast('error', "Impossible d'enregistrer cette prise.")
      });
  }

  sendReminderEmail(): void {
    if (!this.patientId || this.sendingReminder) return;
    this.sendingReminder = true;
    this.http
      .post<any>(`${environment.apiUrl}/api/medication-tracker/patient/${this.patientId}/send-reminder`, {})
      .subscribe({
        next: res => {
          this.sendingReminder = false;
          if (res?.email) {
            this.emails = [res.email, ...this.emails];
            this.selectEmail(res.email);
            this.dashboard.emailCount = this.emails.length;
          } else {
            this.loadEmails();
          }
          this.showToast('success', res?.message || 'Rappel e-mail envoyé avec succès.');
          this.triggerBrowserNotice('Rappel médicamenteux SmartHealthcare', 'Votre alerte thérapeutique vient d’être générée par e-mail.');
          this.cdr.detectChanges();
        },
        error: err => {
          this.sendingReminder = false;
          this.showToast('error', err?.error?.message || "Aucune ordonnance active avec médicaments pour l'envoi.");
          this.cdr.detectChanges();
        }
      });
  }

  requestRenewal(tr: any): void {
    if (!tr?.prescriptionId || this.renewalBusyId) return;
    this.renewalBusyId = tr.prescriptionId;
    this.http
      .post<any>(`${environment.apiUrl}/api/medication-tracker/renewals`, {
        prescriptionId: tr.prescriptionId,
        note: 'Renouvellement demandé depuis le pilulier quotidien.'
      })
      .subscribe({
        next: req => {
          this.renewalBusyId = null;
          tr.renewalStatus = req?.status || 'EN_ATTENTE';
          tr.renewalId = req?.id;
          this.showToast('success', `Demande envoyée à Dr. ${tr.medecinNom}.`);
          this.cdr.detectChanges();
        },
        error: () => {
          this.renewalBusyId = null;
          this.showToast('error', 'Impossible de transmettre la demande.');
          this.cdr.detectChanges();
        }
      });
  }

  openEmailInbox(email?: any): void {
    this.showEmailDrawer = true;
    if (email) {
      this.selectEmail(email);
    } else if (this.emails.length > 0 && !this.selectedEmail) {
      this.selectEmail(this.emails[0]);
    }
    this.cdr.detectChanges();
  }

  selectEmail(email: any): void {
    this.selectedEmail = email;
    const raw = email?.htmlBody || '<p style="font-family:sans-serif;padding:20px;">Aperçu non disponible.</p>';
    this.safeEmailHtml = this.sanitizer.bypassSecurityTrustHtml(raw);
    this.cdr.detectChanges();
  }

  requestBrowserPermission(): void {
    if (typeof Notification === 'undefined') {
      this.showToast('info', 'Votre navigateur ne supporte pas les notifications bureau.');
      return;
    }
    Notification.requestPermission().then(perm => {
      this.browserPermission = perm;
      if (perm === 'granted') {
        this.showToast('success', 'Alertes navigateur activées.');
        this.triggerBrowserNotice('SmartHealthcare Pilulier', 'Les rappels de prise en temps réel sont activés.');
      } else {
        this.showToast('info', 'Autorisation de notification non accordée.');
      }
      this.cdr.detectChanges();
    });
  }

  private triggerBrowserNotice(title: string, body: string): void {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch {}
  }

  formatDateFr(dStr: string): string {
    if (!dStr) return '—';
    const d = new Date(dStr.length === 10 ? dStr + 'T12:00:00' : dStr);
    if (Number.isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  }

  formatDateTimeFr(dStr: string): string {
    if (!dStr) return '';
    const d = new Date(dStr);
    if (Number.isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  getEmailCategoryLabel(cat: string): string {
    switch (cat) {
      case 'PRESCRIPTION_CREATED': return 'Nouvelle ordonnance';
      case 'MEDICATION_REMINDER': return 'Rappel de prise';
      case 'RENEWAL_DECISION': return 'Renouvellement';
      default: return 'Alerte clinique';
    }
  }

  private showToast(type: 'success' | 'error' | 'info', message: string): void {
    this.toast = { type, message };
    this.cdr.detectChanges();
    setTimeout(() => {
      this.toast = null;
      this.cdr.detectChanges();
    }, 3800);
  }
}
