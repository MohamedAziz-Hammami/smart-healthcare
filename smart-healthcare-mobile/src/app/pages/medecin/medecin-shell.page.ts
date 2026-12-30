import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { AuthSessionService } from '../../core/auth-session.service';
import { MessagingRealtimeService } from '../../core/messaging-realtime.service';
import { VideoCallService } from '../../core/video-call.service';
import { IconComponent } from '../../shared/icon.component';
import { MobileMessagingComponent } from '../../shared/mobile-messaging/mobile-messaging.component';
import { MobileVideoCallOverlayComponent } from '../../shared/video-call-overlay/mobile-video-call-overlay.component';
import { MedecinHomeTabComponent } from './medecin-home-tab.component';
import { MedecinPlanningTabComponent } from './medecin-planning-tab.component';
import { MedecinPatientsTabComponent } from './medecin-patients-tab.component';
import { MedecinMoreHubComponent } from './medecin-more-hub.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-medecin-shell',
  standalone: true,
  imports: [
    CommonModule,
    IconComponent,
    MobileMessagingComponent,
    MobileVideoCallOverlayComponent,
    MedecinHomeTabComponent,
    MedecinPlanningTabComponent,
    MedecinPatientsTabComponent,
    MedecinMoreHubComponent
  ],
  template: `
    <div class="ms-shell">
      <header class="ms-top">
        <div class="ms-brand">
          <div class="ms-logo doc"><app-icon name="stethoscope" [size]="18"></app-icon></div>
          <div>
            <strong>Dr. {{ userNom }}</strong>
            <span>{{ specialite || 'Médecin' }}</span>
          </div>
        </div>
        <div class="ms-top-actions">
          <button type="button" class="ms-icon-btn" (click)="openNotifications()" aria-label="Notifications">
            <app-icon name="bell" [size]="18"></app-icon>
            <span class="ms-badge" *ngIf="unreadNotifs > 0">{{ unreadNotifs }}</span>
          </button>
          <button type="button" class="ms-icon-btn" (click)="logout()" aria-label="Déconnexion">
            <app-icon name="log-out" [size]="17"></app-icon>
          </button>
        </div>
      </header>

      <main class="ms-content">
        <app-medecin-home-tab *ngIf="tab === 'home'"
          [medecinId]="medecinId" [userNom]="userNom" [specialite]="specialite"
          (chatPatient)="onChatPatient($event)"
          (openTab)="tab = $event"
          (openPatientsTab)="onOpenPatients($event)">
        </app-medecin-home-tab>

        <app-medecin-planning-tab *ngIf="tab === 'planning'"
          [medecinId]="medecinId" [userNom]="userNom">
        </app-medecin-planning-tab>

        <app-medecin-patients-tab *ngIf="tab === 'patients'"
          [medecinId]="medecinId" [userNom]="userNom" [intent]="patientIntent"
          (chatColleague)="onChatPatient($event)"
          (deliveredUnreadChange)="deliveredUnread = $event">
        </app-medecin-patients-tab>

        <app-mobile-messaging *ngIf="tab === 'messages'"
          role="MEDECIN" [userId]="medecinId"
          [preselectPartnerId]="preselectPartnerId"
          (preselectHandled)="preselectPartnerId = null"
          (unreadTotalChange)="unreadChat = $event">
        </app-mobile-messaging>

        <app-medecin-more-hub *ngIf="tab === 'more'" [medecinId]="medecinId"
          (createRxFromSoap)="onOpenPatients($event)">
        </app-medecin-more-hub>
      </main>

      <nav class="ms-tabbar">
        <button type="button" [class.active]="tab === 'home'" (click)="tab = 'home'">
          <div class="ms-tab-pill"><app-icon name="activity" [size]="19"></app-icon></div>
          <span>Tableau</span>
        </button>
        <button type="button" [class.active]="tab === 'planning'" (click)="tab = 'planning'">
          <div class="ms-tab-pill"><app-icon name="calendar" [size]="19"></app-icon></div>
          <span>Planning</span>
        </button>
        <button type="button" [class.active]="tab === 'patients'" (click)="tab = 'patients'">
          <div class="ms-tab-pill">
            <div class="ms-tab-ic-wrap">
              <app-icon name="users" [size]="19"></app-icon>
              <span class="ms-badge" *ngIf="deliveredUnread > 0">{{ deliveredUnread }}</span>
            </div>
          </div>
          <span>Patients</span>
        </button>
        <button type="button" [class.active]="tab === 'messages'" (click)="tab = 'messages'">
          <div class="ms-tab-pill">
            <div class="ms-tab-ic-wrap">
              <app-icon name="message-square" [size]="19"></app-icon>
              <span class="ms-badge" *ngIf="unreadChat > 0">{{ unreadChat }}</span>
            </div>
          </div>
          <span>Messages</span>
        </button>
        <button type="button" [class.active]="tab === 'more'" (click)="tab = 'more'">
          <div class="ms-tab-pill"><app-icon name="brain-circuit" [size]="19"></app-icon></div>
          <span>IA &amp; Plus</span>
        </button>
      </nav>
    </div>

    <div class="m-sheet-backdrop" *ngIf="showNotifs" (click)="showNotifs = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">Notifications</h3>
          <button type="button" class="m-btn m-btn-outline m-btn-sm" *ngIf="unreadNotifs > 0" (click)="markAllRead()">Tout lire</button>
        </div>
        <div *ngIf="notifications.length === 0" style="font-size:13px;color:var(--sh-text-muted)">Aucune notification.</div>
        <div class="ms-notif-list">
          <div class="ms-notif-card" *ngFor="let n of notifications" [class.unread]="!n.lu">
            <strong>{{ n.titre }}</strong>
            <p>{{ n.message }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="ms-live-banner" *ngIf="renewalAlert" (click)="onOpenPatients({ sub: 'renewals' }); renewalAlert = ''">
      <app-icon name="refresh" [size]="18"></app-icon>
      <div>
        <strong>Demande de renouvellement 1-clic</strong>
        <span>{{ renewalAlert }}</span>
      </div>
    </div>

    <app-mobile-video-call-overlay (openMessagingThread)="onChatPatient($event)"></app-mobile-video-call-overlay>
  `,
  styles: [`
    .ms-shell{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;background:var(--sh-bg);padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    .ms-top{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 10px;background:rgba(248,250,252,.94);backdrop-filter:blur(16px);border-bottom:1px solid #E2E8F0}
    .ms-brand{display:flex;align-items:center;gap:10px}
    .ms-logo.doc{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,#0F172A,#0F62FE);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px -4px rgba(15,23,42,.35)}
    .ms-brand strong{display:block;font-size:15px;font-weight:800;line-height:1.1;color:var(--sh-text);letter-spacing:-.015em}
    .ms-brand span{font-size:11.5px;color:var(--sh-text-muted);font-weight:600}
    .ms-top-actions{display:flex;gap:8px}
    .ms-icon-btn{position:relative;width:38px;height:38px;border-radius:12px;border:1px solid #E2E8F0;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--sh-text)}
    .ms-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#E11D48;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;border:1.5px solid #FFFFFF}
    .ms-content{max-width:520px;margin:0 auto;padding:14px 15px 20px}
    .ms-content > *{display:block;animation:mFadeSlide .22s ease}
    .ms-tabbar{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom,0px));left:12px;right:12px;max-width:480px;margin:0 auto;z-index:200;display:grid;grid-template-columns:repeat(5,1fr);background:rgba(255,255,255,.97);backdrop-filter:blur(20px);border:1px solid #E2E8F0;border-radius:22px;box-shadow:0 12px 32px -10px rgba(15,23,42,.14);padding:6px 5px}
    .ms-tabbar button{border:none;background:transparent;color:#64748B;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:10.5px;font-weight:700;padding:3px 0;cursor:pointer;transition:color .18s ease}
    .ms-tab-pill{padding:5px 14px;border-radius:999px;transition:all .2s cubic-bezier(.22,1,.36,1);display:flex;align-items:center;justify-content:center}
    .ms-tabbar button.active{color:#0F62FE}
    .ms-tabbar button.active .ms-tab-pill{background:#EDF5FF;color:#0F62FE}
    .ms-tab-ic-wrap{position:relative;display:inline-flex}
    .ms-notif-list{display:flex;flex-direction:column;gap:8px;max-height:58vh;overflow-y:auto}
    .ms-notif-card{padding:11px 12px;border-radius:13px;background:#F8FAFC;border:1px solid var(--sh-border);font-size:12.5px}
    .ms-notif-card.unread{background:#EFF6FF;border-color:#BFDBFE}
    .ms-notif-card p{margin:3px 0 0;color:var(--sh-text-secondary)}
    .ms-live-banner{position:fixed;bottom:84px;left:16px;right:16px;max-width:460px;margin:0 auto;z-index:2200;padding:12px 14px;border-radius:16px;background:#0F172A;color:#fff;display:flex;align-items:center;gap:10px;box-shadow:var(--sh-shadow-lg);cursor:pointer}
    .ms-live-banner strong{display:block;font-size:13px}
    .ms-live-banner span{font-size:11.5px;color:#BAE6FD}
  `]
})
export class MedecinShellPage implements OnInit, OnDestroy {
  tab: 'home' | 'planning' | 'patients' | 'messages' | 'more' = 'home';
  medecinId = '';
  userNom = '';
  specialite = '';
  notifications: any[] = [];
  unreadNotifs = 0;
  unreadChat = 0;
  deliveredUnread = 0;
  showNotifs = false;
  preselectPartnerId: string | null = null;
  patientIntent: any = null;
  renewalAlert = '';

  private sub: Subscription | null = null;

  constructor(
    private session: AuthSessionService,
    private http: HttpClient,
    private rt: MessagingRealtimeService,
    private callService: VideoCallService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const u = this.session.current;
    if (!u) return;
    this.medecinId = u.userId;
    this.userNom = u.nom;
    this.specialite = u.specialite || 'Médecin';

    this.callService.initSessionContext(this.medecinId, 'MEDECIN');
    this.rt.ensureConnected(this.medecinId);
    this.loadNotifications();
    this.loadUnreadChat();
    this.loadDeliveredUnread();

    this.sub = this.rt.inboxEvents$.subscribe(ev => {
      if (ev.event === 'ACCOUNT_BANNED') this.logout();
      else if (ev.event === 'INBOX_UPDATE') this.loadUnreadChat();
      else if (ev.event === 'DOSSIER_LIVRE') {
        this.loadDeliveredUnread();
        this.loadNotifications();
      } else if (ev.event === 'RENEWAL_REQUEST') {
        this.renewalAlert = `${ev.patientNom || 'Un patient'} demande un renouvellement d'ordonnance.`;
        this.loadNotifications();
        setTimeout(() => { this.renewalAlert = ''; this.cdr.detectChanges(); }, 6000);
      }
    });
  }

  loadNotifications(): void {
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.medecinId}`).subscribe({
      next: list => {
        this.notifications = (list || []).map(n => ({
          ...n,
          titre: this.session.stripEmojis(n.titre || 'Notification'),
          message: this.session.stripEmojis(n.message || '')
        }));
        this.unreadNotifs = this.notifications.filter(n => !n.lu).length;
        this.cdr.detectChanges();
      }
    });
  }

  loadUnreadChat(): void {
    this.rt.listConversations().subscribe({
      next: list => {
        this.unreadChat = (list || []).reduce((acc, c) => {
          const unread = c.patientId === this.medecinId ? (c.unreadForPatient || 0) : (c.unreadForMedecin || 0);
          return acc + unread;
        }, 0);
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  loadDeliveredUnread(): void {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/received/${this.medecinId}`).subscribe({
      next: list => {
        this.deliveredUnread = (list || []).filter(d => !d.lu).length;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  openNotifications(): void {
    this.showNotifs = true;
    this.loadNotifications();
  }

  markAllRead(): void {
    this.notifications = this.notifications.map(n => ({ ...n, lu: true }));
    this.unreadNotifs = 0;
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.medecinId}/lire-tout`, {}).subscribe({ error: () => {} });
  }

  onChatPatient(patientId: string): void {
    this.preselectPartnerId = patientId;
    this.tab = 'messages';
  }

  onOpenPatients(ev: any): void {
    this.patientIntent = { ...ev, _ts: Date.now() };
    this.tab = 'patients';
  }

  logout(): void {
    this.callService.forceReset();
    this.rt.disconnect();
    this.session.logout();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
