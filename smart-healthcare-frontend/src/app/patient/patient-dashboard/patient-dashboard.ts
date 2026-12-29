import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewEncapsulation, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

import { HeaderComponent } from '../components/header/header';
import { SidebarComponent } from '../components/sidebar/sidebar';
import { ProfileComponent } from '../components/profile/profile';
import { RdvComponent } from '../components/rdv/rdv';
import { OrdonnancesComponent } from '../components/ordonnances/ordonnances';
import { PillTrackerComponent } from '../components/pill-tracker/pill-tracker.component';
import { HealthPassportComponent } from '../components/health-passport/health-passport.component';
import { HistoriqueComponent } from '../components/historique/historique';
import { AccueilComponent } from '../components/accueil/accueil';
import { DiagnosticIaComponent } from '../components/diagnostic-ia/diagnostic-ia.component';
import { CopilotIaComponent } from '../components/copilot-ia/copilot-ia.component';
import { DoctorModalComponent } from '../components/doctor-modal/doctor-modal.component';
import { MessagingCenterComponent } from '../../shared/components/messaging-center/messaging-center.component';
import { VideoCallOverlayComponent } from '../../shared/components/video-call-overlay/video-call-overlay.component';
import { MessagingRealtimeService } from '../../shared/services/messaging-realtime.service';
import { VideoCallService } from '../../shared/services/video-call.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { stripEmojis } from '../../shared/utils/text-utils';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    HeaderComponent,
    SidebarComponent,
    ProfileComponent,
    RdvComponent,
    OrdonnancesComponent,
    PillTrackerComponent,
    HealthPassportComponent,
    HistoriqueComponent,
    AccueilComponent,
    DiagnosticIaComponent,
    CopilotIaComponent,
    DoctorModalComponent,
    MessagingCenterComponent,
    VideoCallOverlayComponent,
    IconComponent
  ],
  templateUrl: './patient-dashboard.html',
  styleUrls: ['./patient-dashboard.css'],
  encapsulation: ViewEncapsulation.None
})
export class PatientDashboardComponent implements OnInit, OnDestroy {
  @ViewChild('accueilRef') accueilRef!: AccueilComponent;

  currentSection: string = 'accueil';
  userName: string = 'Patient';
  userRole: string = 'Patient';
  userId: string = '';
  mobileSidebarOpen: boolean = false;
  preselectedMedecin: any = null;
  preselectedDate: string | null = null;
  preselectedSlot: string | null = null;
  pendingAiData: {
    aiDiagnosis: string;
    aiConfidence: number;
    symptomsReported: string[];
    aiTriageLevel?: string;
    aiSummaryNote?: string;
  } | null = null;

  isDoctorModalVisible: boolean = false;
  selectedDoctorForModal: any = null;
  selectedRect: DOMRect | null = null;

  notifications: any[] = [];
  unreadChatCount: number = 0;
  preselectChatPartnerId: string | null = null;
  liveReminderBanner: { titre: string; message: string } | null = null;
  private pollInterval: any;
  private chatSub: any;

  pulseTimerFlag: boolean = false;
  rdvPulseTimerFlag: boolean = false;
  focusedRdvId: string | null = null;

  constructor(
    private router: Router,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private messagingRealtime: MessagingRealtimeService,
    private videoCall: VideoCallService
  ) {}

  ngOnInit(): void {
    const userStr = localStorage.getItem('user');
    if (!userStr) { this.router.navigate(['/login']); return; }
    const user = JSON.parse(userStr);
    if (user.role !== 'PATIENT') { this.router.navigate(['/login']); return; }
    this.userName = user.nom || 'Patient';
    this.userRole = user.role || 'Patient';
    this.userId = user.userId || user.id || user._id || '';
    this.loadNotifications();
    this.loadChatUnreadCount();
    this.videoCall.initSessionContext(this.userId, 'PATIENT');
    this.messagingRealtime.ensureConnected(this.userId, false);
    this.chatSub = this.messagingRealtime.inboxEvents$.subscribe(ev => {
      if (ev.event === 'ACCOUNT_BANNED') {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        this.videoCall.forceReset();
        this.messagingRealtime.disconnect();
        this.router.navigate(['/login']);
        return;
      }
      if (ev.event === 'INBOX_UPDATE') {
        this.loadChatUnreadCount();
      }
      if (ev.event === 'MEDICATION_REMINDER') {
        this.liveReminderBanner = {
          titre: stripEmojis(ev.titre || 'Rappel médicamenteux'),
          message: stripEmojis(ev.message || 'Une prise médicamenteuse est programmée et un e-mail de rappel a été envoyé.')
        };
        this.loadNotifications();
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(this.liveReminderBanner.titre, { body: this.liveReminderBanner.message });
          }
        } catch {}
        this.cdr.detectChanges();
        setTimeout(() => {
          this.liveReminderBanner = null;
          this.cdr.detectChanges();
        }, 7000);
      }
    });
    this.pollInterval = setInterval(() => this.loadNotifications(), 30000);
  }

  ngOnDestroy() {
    if (this.pollInterval) clearInterval(this.pollInterval);
    if (this.chatSub) this.chatSub.unsubscribe();
  }

  loadChatUnreadCount() {
    this.messagingRealtime.listConversations().subscribe({
      next: list => {
        this.unreadChatCount = (list || []).reduce((acc, c) => acc + (c.unreadForPatient || 0), 0);
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  get unreadCount(): number {
    return this.notifications.filter(n => !n.lu).length;
  }

  loadNotifications() {
    if (!this.userId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.userId}`)
      .subscribe({
        next: (data) => {
          this.notifications = (data || [])
            .map(n => ({
              ...n,
              titre: stripEmojis(n.titre || n.title || 'Notification'),
              message: stripEmojis(n.message || n.contenu || '')
            }))
            .sort((a, b) =>
              new Date(b.dateEnvoi || b.createdAt || 0).getTime() -
              new Date(a.dateEnvoi || a.createdAt || 0).getTime()
            );
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  markAllAsRead() {
    this.notifications = this.notifications.map(n => ({ ...n, lu: true }));
    this.cdr.detectChanges();
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.userId}/lire-tout`, {})
      .subscribe({ error: () => {} });
  }

  syncNotificationsReadAll() {
    this.notifications = this.notifications.map(n => ({ ...n, lu: true }));
    this.cdr.detectChanges();
  }

  getNotifIcon(type: string): string {
    const map: Record<string, string> = {
      'BIENVENUE': 'sparkles',
      'RDV_EN_ATTENTE': 'calendar-clock',
      'RDV_DEMANDE': 'calendar',
      'RDV_CONFIRME': 'calendar-check',
      'RDV_ANNULE': 'calendar-x',
      'PRESCRIPTION': 'pill',
      'MESSAGE': 'message-square',
      'SYSTEM': 'bell'
    };
    return map[type] || 'bell';
  }

  formatNotifTime(dateStr: string): string {
    if (!dateStr) return '';
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diff < 60) return "À l'instant";
    if (diff < 3600) return `Il y a ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `Il y a ${Math.floor(diff / 3600)}h`;
    const days = Math.floor(diff / 86400);
    return `Il y a ${days} jour${days > 1 ? 's' : ''}`;
  }

  onSectionChange(section: string) {
    this.mobileSidebarOpen = false;
    if (section === 'logout') {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      this.videoCall.forceReset();
      this.messagingRealtime.disconnect();
      this.router.navigate(['/login']);
      return;
    }

    if (section !== 'rdv') {
      this.preselectedMedecin = null;
      this.pendingAiData = null;
      this.focusedRdvId = null;
    }

    this.currentSection = section;
    if (section === 'notifications' && this.unreadCount > 0) {
      this.markAllAsRead();
    }
  }

  onNavigateToHistoriqueFromPopup() {
    this.pulseTimerFlag = true;
    this.onSectionChange('historique');
    setTimeout(() => { this.pulseTimerFlag = false; }, 4000);
  }

  onNavigateToRdvFromPopup() {
    this.rdvPulseTimerFlag = true;
    this.focusedRdvId = null;
    this.onSectionChange('rdv');
    setTimeout(() => { this.rdvPulseTimerFlag = false; }, 4000);
  }

  onNavigateToRdvFromHistorique(rdv: any) {
    this.preselectedMedecin = null;
    this.pendingAiData = null;
    this.focusedRdvId = null;
    this.rdvPulseTimerFlag = true;
    this.currentSection = 'rdv';
    setTimeout(() => {
      this.focusedRdvId = rdv?.id != null ? String(rdv.id) : null;
      this.cdr.detectChanges();
    }, 30);
    setTimeout(() => {
      this.rdvPulseTimerFlag = false;
      this.cdr.detectChanges();
    }, 4000);
  }

  onDoctorSelected(event: { doctor: any, rect: DOMRect }) {
    this.selectedDoctorForModal = event.doctor;
    this.selectedRect = event.rect;
    this.isDoctorModalVisible = true;
    this.cdr.detectChanges();
  }

  onModalClosed() {
    this.isDoctorModalVisible = false;
    if (this.accueilRef) {
      this.accueilRef.restoreCard();
    }
    this.cdr.detectChanges();
  }

  onBookFromModal(event: any) {
    this.isDoctorModalVisible = false;
    this.preselectedMedecin = event.medecin || event;
    this.preselectedDate = event.date || null;
    this.preselectedSlot = event.slot || null;
    this.pendingAiData = null;
    this.currentSection = 'rdv';

    setTimeout(() => {
      this.preselectedMedecin = null;
      this.preselectedDate = null;
      this.preselectedSlot = null;
      this.cdr.detectChanges();
    }, 0);
  }

  onDiagnosticRdv(event: any): void {
    this.preselectedMedecin = event.doctor;
    this.pendingAiData = event.aiResult || null;
    this.currentSection = 'rdv';
  }

  onMessageFromModal(doctor: any): void {
    this.isDoctorModalVisible = false;
    this.preselectChatPartnerId = doctor?.id || null;
    this.currentSection = 'messagerie';
    this.cdr.detectChanges();
  }

  onCallFromModal(doctor: any): void {
    if (!doctor?.id) return;
    this.isDoctorModalVisible = false;
    this.videoCall.startCallWithPartner({
      partnerId: doctor.id,
      partnerNom: doctor.nom,
      partnerRole: 'MEDECIN',
      partnerSpecialite: doctor.specialite || ''
    }, 'VIDEO');
  }

  onCallOpenChat(partnerId: string): void {
    this.preselectChatPartnerId = partnerId || null;
    this.currentSection = 'messagerie';
    this.cdr.detectChanges();
  }
}
