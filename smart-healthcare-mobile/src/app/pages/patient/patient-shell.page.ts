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
import { PatientHomeTabComponent } from './patient-home-tab.component';
import { PatientRdvTabComponent } from './patient-rdv-tab.component';
import { PatientPilulierTabComponent } from './patient-pilulier-tab.component';
import { PatientHealthHubComponent } from './patient-health-hub.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-shell',
  standalone: true,
  imports: [
    CommonModule,
    IconComponent,
    MobileMessagingComponent,
    MobileVideoCallOverlayComponent,
    PatientHomeTabComponent,
    PatientRdvTabComponent,
    PatientPilulierTabComponent,
    PatientHealthHubComponent
  ],
  template: `
    <div class="ms-shell">
      <header class="ms-top">
        <div class="ms-brand">
          <div class="ms-logo"><app-icon name="heart-pulse" [size]="18"></app-icon></div>
          <div>
            <strong>SmartHealthCare</strong>
            <span>{{ userNom }}</span>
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
        <app-patient-home-tab *ngIf="tab === 'home'"
          [userId]="userId" [userNom]="userNom" [bloodGroup]="bloodGroup"
          (openTab)="onOpenTab($event)"
          (openHealthSection)="onOpenHealthSection($event)"
          (bookWithDoctor)="onBookWithDoctor($event)"
          (chatWithDoctor)="onChatWithDoctor($event)">
        </app-patient-home-tab>

        <app-patient-rdv-tab *ngIf="tab === 'rdv'"
          [userId]="userId" [userNom]="userNom"
          [preselectedDoctor]="preselectedDoctor"
          [pendingAiData]="pendingAiData"
          (chatWithDoctor)="onChatWithDoctor($event)">
        </app-patient-rdv-tab>

        <app-patient-pilulier-tab *ngIf="tab === 'pilulier'" [userId]="userId"></app-patient-pilulier-tab>

        <app-mobile-messaging *ngIf="tab === 'messages'"
          role="PATIENT" [userId]="userId"
          [preselectPartnerId]="preselectPartnerId"
          (preselectHandled)="preselectPartnerId = null"
          (unreadTotalChange)="unreadChat = $event">
        </app-mobile-messaging>

        <app-patient-health-hub *ngIf="tab === 'more'"
          [userId]="userId"
          [requestedSection]="requestedHealthSection"
          (sectionHandled)="requestedHealthSection = null"
          (bookRecommended)="onBookRecommended($event)">
        </app-patient-health-hub>
      </main>

      <!-- BOTTOM 5-TAB FLOATING DOCK -->
      <nav class="ms-tabbar">
        <button type="button" [class.active]="tab === 'home'" (click)="tab = 'home'">
          <div class="ms-tab-pill"><app-icon name="home" [size]="19"></app-icon></div>
          <span>Accueil</span>
        </button>
        <button type="button" [class.active]="tab === 'rdv'" (click)="tab = 'rdv'">
          <div class="ms-tab-pill"><app-icon name="calendar" [size]="19"></app-icon></div>
          <span>RDV</span>
        </button>
        <button type="button" [class.active]="tab === 'pilulier'" (click)="tab = 'pilulier'">
          <div class="ms-tab-pill"><app-icon name="calendar-check" [size]="19"></app-icon></div>
          <span>Pilulier</span>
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
          <div class="ms-tab-pill"><app-icon name="grid" [size]="19"></app-icon></div>
          <span>Santé</span>
        </button>
      </nav>
    </div>

    <!-- NOTIFICATIONS SHEET -->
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

    <!-- LIVE PILL REMINDER BANNER -->
    <div class="ms-live-banner" *ngIf="liveReminder" (click)="tab = 'pilulier'; liveReminder = null">
      <app-icon name="bell" [size]="18"></app-icon>
      <div>
        <strong>{{ liveReminder.titre }}</strong>
        <span>{{ liveReminder.message }}</span>
      </div>
    </div>

    <app-mobile-video-call-overlay (openMessagingThread)="onChatWithDoctor($event)"></app-mobile-video-call-overlay>
  `,
  styles: [`
    .ms-shell{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;background:var(--sh-bg);padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    .ms-top{position:sticky;top:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 10px;background:rgba(238,242,247,.88);backdrop-filter:blur(16px);border-bottom:1px solid rgba(15,23,42,.06)}
    .ms-brand{display:flex;align-items:center;gap:10px}
    .ms-logo{width:40px;height:40px;border-radius:13px;background:linear-gradient(135deg,#060B16,#10264F);color:#00E5C0;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(6,11,22,.22)}
    .ms-brand strong{display:block;font-size:15px;font-weight:800;line-height:1.1;color:var(--sh-text)}
    .ms-brand span{font-size:11.5px;color:var(--sh-text-muted);font-weight:600}
    .ms-top-actions{display:flex;gap:8px}
    .ms-icon-btn{position:relative;width:39px;height:39px;border-radius:13px;border:1px solid rgba(15,23,42,.08);background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--sh-text);box-shadow:0 4px 12px rgba(15,23,42,.05)}
    .ms-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#E11D48;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(225,29,72,.35)}
    .ms-content{max-width:520px;margin:0 auto;padding:12px 14px 20px}
    .ms-content > *{display:block;animation:mFadeSlide .22s ease}
    .ms-tabbar{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom,0px));left:12px;right:12px;max-width:480px;margin:0 auto;z-index:200;display:grid;grid-template-columns:repeat(5,1fr);background:rgba(7,13,25,.94);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.12);border-radius:26px;box-shadow:0 20px 44px rgba(5,10,20,.42);padding:7px 6px}
    .ms-tabbar button{border:none;background:transparent;color:#94A3B8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:10px;font-weight:700;padding:3px 0;cursor:pointer;transition:color .18s ease}
    .ms-tab-pill{padding:6px 14px;border-radius:999px;transition:all .2s cubic-bezier(.22,1,.36,1);display:flex;align-items:center;justify-content:center}
    .ms-tabbar button.active{color:#00E5C0}
    .ms-tabbar button.active .ms-tab-pill{background:linear-gradient(135deg,#00E5C0,#38BDF8);color:#050A14;box-shadow:0 6px 16px rgba(0,229,192,.35);transform:translateY(-2px)}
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
export class PatientShellPage implements OnInit, OnDestroy {
  tab: 'home' | 'rdv' | 'pilulier' | 'messages' | 'more' = 'home';
  userId = '';
  userNom = 'Patient';
  bloodGroup = '';

  notifications: any[] = [];
  unreadNotifs = 0;
  unreadChat = 0;
  showNotifs = false;

  preselectedDoctor: any = null;
  pendingAiData: any = null;
  preselectPartnerId: string | null = null;
  requestedHealthSection: string | null = null;
  liveReminder: { titre: string; message: string } | null = null;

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
    this.userId = u.userId;
    this.userNom = u.nom;
    this.bloodGroup = u.groupeSanguin || '';

    this.callService.initSessionContext(this.userId, 'PATIENT');
    this.rt.ensureConnected(this.userId);
    this.loadNotifications();
    this.loadUnreadChat();

    this.sub = this.rt.inboxEvents$.subscribe(ev => {
      if (ev.event === 'ACCOUNT_BANNED') this.logout();
      else if (ev.event === 'INBOX_UPDATE') this.loadUnreadChat();
      else if (ev.event === 'MEDICATION_REMINDER') {
        this.liveReminder = {
          titre: this.session.stripEmojis(ev.titre || 'Rappel médicamenteux'),
          message: this.session.stripEmojis(ev.message || 'Un rappel de prise a été envoyé par e-mail.')
        };
        this.loadNotifications();
        setTimeout(() => { this.liveReminder = null; this.cdr.detectChanges(); }, 6000);
      }
    });
  }

  loadNotifications(): void {
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.userId}`).subscribe({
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
        this.unreadChat = (list || []).reduce((acc, c) => acc + (c.unreadForPatient || 0), 0);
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
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.userId}/lire-tout`, {}).subscribe({ error: () => {} });
  }

  onOpenTab(t: string): void {
    if (t === 'rdv' || t === 'pilulier' || t === 'home' || t === 'messages' || t === 'more') this.tab = t;
  }

  onOpenHealthSection(sec: string): void {
    this.requestedHealthSection = sec;
    this.tab = 'more';
  }

  onBookWithDoctor(doc: any): void {
    this.preselectedDoctor = doc;
    this.pendingAiData = null;
    this.tab = 'rdv';
  }

  onBookRecommended(ev: any): void {
    this.preselectedDoctor = ev?.doctor || null;
    this.pendingAiData = ev?.aiResult || null;
    this.tab = 'rdv';
  }

  onChatWithDoctor(docId: string): void {
    this.preselectPartnerId = docId;
    this.tab = 'messages';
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
