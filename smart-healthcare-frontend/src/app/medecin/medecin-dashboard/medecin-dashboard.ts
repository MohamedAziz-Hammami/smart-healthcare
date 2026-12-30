import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { MedecinHeaderComponent } from '../components/medecin-header/medecin-header';
import { MedecinSidebarComponent } from '../components/medecin-sidebar/medecin-sidebar';
import { ValidationRdvComponent } from '../components/validation-rdv/validation-rdv';
import { TableauDeBordComponent } from '../components/tableau-de-bord/tableau-de-bord';
import { MonProfilComponent } from '../components/mon-profil/mon-profil';
import { PlanningComponent } from '../components/planning/planning';
import { DossiersComponent } from '../components/dossiers/dossiers';
import { DossiersLivresComponent } from '../components/dossiers-livres/dossiers-livres';
import { PrescriptionsMedecinComponent } from '../components/prescriptions-medecin/prescriptions-medecin';
import { SuggestionsIaComponent } from '../components/suggestions-ia/suggestions-ia.component';
import { MesDemandesComponent } from '../components/mes-demandes/mes-demandes';
import { TelemetrieEsp32Component } from '../components/telemetrie-esp32/telemetrie-esp32';
import { MessagingCenterComponent } from '../../shared/components/messaging-center/messaging-center.component';
import { VideoCallOverlayComponent } from '../../shared/components/video-call-overlay/video-call-overlay.component';
import { MessagingRealtimeService } from '../../shared/services/messaging-realtime.service';
import { VideoCallService } from '../../shared/services/video-call.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { stripEmojis } from '../../shared/utils/text-utils';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    IconComponent,
    MedecinHeaderComponent,
    MedecinSidebarComponent,
    ValidationRdvComponent,
    TableauDeBordComponent,
    MonProfilComponent,
    PlanningComponent,
    DossiersComponent,
    DossiersLivresComponent,
    PrescriptionsMedecinComponent,
    SuggestionsIaComponent,
    MesDemandesComponent,
    TelemetrieEsp32Component,
    MessagingCenterComponent,
    VideoCallOverlayComponent
  ],
  templateUrl: './medecin-dashboard.html',
  styleUrl: './medecin-dashboard.css'
})
export class MedecinDashboardComponent implements OnInit, OnDestroy {
  currentSection: string = 'dashboard';
  mobileSidebarOpen: boolean = false;
  userName: string = '';
  userSpecialite: string = '';
  medecinId: string = '';

  prescriptionPatientFilter: { patientId: string; patientNom: string; prescriptionId?: string | null } | null = null;
  prescriptionAiSuggestion: any = null;

  dossierPatientFilter: { patientId: string; patientNom: string } | null = null;
  dossierAiData: any = null;
  iaPreSelectedPatient: any = null;
  mesDemandesFilter: string = '';
  mesDemandesDayFilter: string = '';

  notifications: any[] = [];
  unreadCount: number = 0;
  unreadChatCount: number = 0;
  preselectChatPartnerId: string | null = null;

  pendingRdvCount: number = 0;
  pendingRequestCount: number = 0;
  deliveredUnreadCount: number = 0;
  loadingSync: boolean = false;
  toast: { type: string; message: string } | null = null;

  private pollInterval: any;
  private chatSub: any;

  constructor(
    private router: Router,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private messagingRealtime: MessagingRealtimeService,
    private videoCall: VideoCallService
  ) {}

  ngOnInit() {
    if (typeof localStorage === 'undefined') return;
    const userStr = localStorage.getItem('user');
    if (!userStr) { this.router.navigate(['/login']); return; }
    const user = JSON.parse(userStr);
    if (user.role !== 'MEDECIN') { this.router.navigate(['/login']); return; }
    this.userName = (user.nom || '').replace(/^Dr\.\s*/i, '').trim();
    this.userSpecialite = user.specialite || 'Médecin';
    this.medecinId = user.userId || user.id || user._id || '';

    this.loadNotifications();
    this.loadPendingCount();
    this.loadChatUnreadCount();
    this.loadDeliveredUnreadCount();
    this.videoCall.initSessionContext(this.medecinId, 'MEDECIN');
    this.messagingRealtime.ensureConnected(this.medecinId, false);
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
      if (ev.event === 'RENEWAL_REQUEST') {
        this.showToast('info', `Demande de renouvellement d'ordonnance — ${ev.patientNom || 'Patient'}`);
        this.loadNotifications();
      }
      if (ev.event === 'DOSSIER_LIVRE') {
        this.showToast('info', `Dossier patient reçu de Dr. ${ev.fromMedecinNom || 'Confrère'} — ${ev.patientNom || ''}`);
        this.loadDeliveredUnreadCount();
        this.loadNotifications();
      }
    });
    this.pollInterval = setInterval(() => {
      this.loadNotifications();
      this.loadPendingCount();
      this.loadDeliveredUnreadCount();
    }, 30000);
  }

  ngOnDestroy() {
    if (this.pollInterval) clearInterval(this.pollInterval);
    if (this.chatSub) this.chatSub.unsubscribe();
  }

  loadChatUnreadCount() {
    this.messagingRealtime.listConversations().subscribe({
      next: list => {
        this.unreadChatCount = (list || []).reduce((acc, c) => acc + (c.unreadForMedecin || 0), 0);
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  loadDeliveredUnreadCount() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/received/${this.medecinId}`)
      .subscribe({
        next: (list) => {
          this.deliveredUnreadCount = (list || []).filter(d => !d.lu).length;
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  loadNotifications() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.medecinId}`)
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
          this.unreadCount = this.notifications.filter(n => !n.lu).length;
          this.cdr.detectChanges();
        },
        error: () => { this.notifications = []; this.unreadCount = 0; }
      });
  }

  loadPendingCount() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${this.medecinId}`)
      .subscribe({
        next: (data) => {
          this.pendingRdvCount = (data || []).filter(r => r.statut === 'EN_ATTENTE').length;
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  markAllAsRead() {
    this.notifications = this.notifications.map(n => ({ ...n, lu: true }));
    this.unreadCount = 0;
    this.cdr.detectChanges();
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.medecinId}/lire-tout`, {})
      .subscribe({ error: () => {} });
  }

  syncNotificationsReadAll() {
    this.notifications = this.notifications.map(n => ({ ...n, lu: true }));
    this.unreadCount = 0;
    this.cdr.detectChanges();
  }

  getNotifIcon(type: string): string {
    const map: Record<string, string> = {
      BIENVENUE: 'sparkles',
      RDV_EN_ATTENTE: 'calendar-clock',
      RDV_DEMANDE: 'calendar-clock',
      RDV_CONFIRME: 'calendar-check',
      RDV_ANNULE: 'calendar-x',
      PRESCRIPTION: 'pill',
      MESSAGE: 'message-square',
      SYSTEM: 'bell'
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

  syncIdentity() {
    if (this.loadingSync) return;
    this.loadingSync = true;
    this.showToast('info', 'Synchronisation des identités patients en cours...');

    this.http.get(`${environment.apiUrl}/api/patients/fix-all-identities`, { responseType: 'text' }).subscribe({
      next: () => {
        this.loadingSync = false;
        this.showToast('success', 'Synchronisation réussie.');
        this.loadNotifications();
        this.loadPendingCount();
        this.cdr.detectChanges();
        const oldSection = this.currentSection;
        this.currentSection = '';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.currentSection = oldSection;
          this.cdr.detectChanges();
        }, 100);
      },
      error: () => {
        this.loadingSync = false;
        this.showToast('error', 'Échec de la synchronisation.');
      }
    });
  }

  showToast(type: string, message: string) {
    this.toast = { type, message };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4000);
  }

  onSectionChange(section: string) {
    this.mobileSidebarOpen = false;
    if (section === 'sync') {
      this.syncIdentity();
      return;
    }
    if (section === 'logout') {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      this.videoCall.forceReset();
      this.messagingRealtime.disconnect();
      this.router.navigate(['/login']);
      return;
    }
    this.prescriptionPatientFilter = null;
    this.currentSection = section;

    if (section === 'notifications' && this.unreadCount > 0) {
      this.markAllAsRead();
    }
  }

  onNavigateTo(event: { section: string; data?: any }) {
    if (event.section === 'call-patient' && event.data?.partnerId) {
      this.videoCall.startCallWithPartner({
        partnerId: event.data.partnerId,
        partnerNom: event.data.partnerNom || 'Patient',
        partnerRole: 'PATIENT'
      }, 'VIDEO');
      return;
    }
    if (event.section === 'prescriptions' && event.data) {
      this.prescriptionPatientFilter = {
        patientId: event.data.patientId,
        patientNom: event.data.patientNom,
        prescriptionId: event.data.prescriptionId
      };
      this.prescriptionAiSuggestion = event.data.aiSuggestion || null;
      this.dossierPatientFilter = null;
    } else if (event.section === 'patients' && event.data) {
      this.dossierPatientFilter = {
        patientId: event.data.patientId,
        patientNom: event.data.patientNom
      };
      this.dossierAiData = {
        aiSuggestion: event.data.aiSuggestion,
        autoOpenPrescription: event.data.autoOpenPrescription,
        rdvId: event.data.rdvId,
        rdvDate: event.data.rdvDate
      };
      this.prescriptionPatientFilter = null;
      this.prescriptionAiSuggestion = null;
    } else if (event.section === 'ia') {
      this.prescriptionPatientFilter = null;
      this.prescriptionAiSuggestion = null;
      this.dossierPatientFilter = null;
      this.dossierAiData = null;
      this.iaPreSelectedPatient = event.data;
    } else if (event.section === 'mes-demandes' && event.data) {
      this.mesDemandesFilter = event.data.type || '';
      this.mesDemandesDayFilter = event.data.dayKey || '';
    } else if (event.section === 'messagerie' && event.data) {
      this.preselectChatPartnerId = event.data.partnerId || null;
    } else {
      this.prescriptionPatientFilter = null;
      this.prescriptionAiSuggestion = null;
      this.dossierPatientFilter = null;
      this.dossierAiData = null;
      this.mesDemandesFilter = '';
      this.mesDemandesDayFilter = '';
    }
    this.currentSection = event.section;
    this.mobileSidebarOpen = false;
    this.cdr.detectChanges();
  }

  clearDossierAiData() {
    this.dossierAiData = null;
    this.cdr.detectChanges();
  }

  onCallOpenChat(partnerId: string): void {
    this.preselectChatPartnerId = partnerId || null;
    this.currentSection = 'messagerie';
    this.cdr.detectChanges();
  }
}
