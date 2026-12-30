import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { MessagingRealtimeService } from '../../core/messaging-realtime.service';
import { VideoCallService } from '../../core/video-call.service';
import { IconComponent } from '../icon.component';

@Component({
  selector: 'app-mobile-messaging',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-info" *ngIf="toast">
      <app-icon name="info" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <!-- CONVERSATIONS LIST VIEW -->
    <div class="mm-wrap" *ngIf="!activeConv">
      <div class="m-subhero">
        <div>
          <span class="m-subhero-eye">MESSAGERIE SÉCURISÉE</span>
          <h2>{{ role === 'MEDECIN' ? 'Patients &amp; Confrères' : 'Discussions &amp; Vidéo HD' }}</h2>
          <p>{{ role === 'MEDECIN' ? 'Suivi patients et échanges inter-médecins' : 'Échangez en direct avec vos praticiens' }}</p>
        </div>
        <button type="button" class="mm-new-pill" (click)="openPickerModal('default')">
          <app-icon name="plus" [size]="15"></app-icon>
          <span>Nouveau</span>
        </button>
      </div>

      <!-- QUICK FILTER FOR DOCTORS (ALL / PATIENTS / CONFRERES) -->
      <div class="mm-filter-bar" *ngIf="role === 'MEDECIN'">
        <button type="button" class="mm-fchip" [class.active]="inboxFilter === 'all'" (click)="inboxFilter = 'all'">
          Toutes ({{ conversations.length }})
        </button>
        <button type="button" class="mm-fchip" [class.active]="inboxFilter === 'patients'" (click)="inboxFilter = 'patients'">
          Patients ({{ patientConvCount }})
        </button>
        <button type="button" class="mm-fchip teal" [class.active]="inboxFilter === 'doctors'" (click)="inboxFilter = 'doctors'">
          Confrères ({{ peerConvCount }})
        </button>
      </div>

      <!-- DOCTOR COLLEAGUE QUICK LAUNCH STRIP -->
      <div class="mm-colleagues-banner" *ngIf="role === 'MEDECIN' && doctorPartners.length > 0" (click)="openPickerModal('doctors')">
        <div class="mm-cb-ic"><app-icon name="stethoscope" [size]="18"></app-icon></div>
        <div class="mm-cb-txt">
          <strong>Réseau Confrères ({{ doctorPartners.length }} médecins)</strong>
          <span>Demandez un avis spécialisé ou démarrez un appel vidéo</span>
        </div>
        <app-icon name="chevron-right" [size]="17"></app-icon>
      </div>

      <div class="mm-search">
        <app-icon name="search" [size]="16"></app-icon>
        <input type="text" [(ngModel)]="search" placeholder="Rechercher un patient, confrère ou spécialité..." />
      </div>

      <div *ngIf="loading" class="mm-skel-list">
        <div class="m-skeleton" style="height: 74px"></div>
        <div class="m-skeleton" style="height: 74px"></div>
      </div>

      <div *ngIf="!loading && filteredConversations.length === 0" class="m-card mm-empty">
        <app-icon name="message-square" [size]="30"></app-icon>
        <h4>Aucune conversation</h4>
        <p>{{ role === 'MEDECIN' ? 'Échangez avec un patient ou demandez un avis à un confrère.' : 'Appuyez sur « Nouveau » pour démarrer une discussion sécurisée.' }}</p>
        <button type="button" class="m-btn m-btn-primary m-btn-sm" (click)="openPickerModal(inboxFilter === 'doctors' ? 'doctors' : 'default')">
          Démarrer une discussion
        </button>
      </div>

      <div class="mm-list" *ngIf="!loading && filteredConversations.length > 0">
        <div class="m-card mm-conv-card" *ngFor="let c of filteredConversations" (click)="selectConversation(c)">
          <div class="mm-av" [class.peer]="isPeerMedecin(c)">{{ getInitials(getPartnerName(c)) }}</div>
          <div class="mm-conv-mid">
            <div class="mm-conv-top">
              <strong>{{ getPartnerLabel(c) }}</strong>
              <span class="mm-time">{{ formatTime(c.lastMessageAt) }}</span>
            </div>
            <div class="mm-conv-sub">
              <span class="mm-role-tag" [class.peer]="isPeerMedecin(c)" *ngIf="role === 'MEDECIN'">
                {{ isPeerMedecin(c) ? 'Confrère' : 'Patient' }}
              </span>
              <span *ngIf="getPartnerSpecialty(c)">{{ getPartnerSpecialty(c) }}</span>
            </div>
            <div class="mm-conv-prev">{{ c.lastMessagePreview || 'Conversation ouverte' }}</div>
          </div>
          <span class="mm-unread" *ngIf="getUnread(c) > 0">{{ getUnread(c) }}</span>
        </div>
      </div>
    </div>

    <!-- ACTIVE THREAD VIEW -->
    <div class="mm-thread" *ngIf="activeConv">
      <div class="mm-thread-head">
        <button type="button" class="mm-back" (click)="backToList()" aria-label="Retour">
          <app-icon name="chevron-left" [size]="20"></app-icon>
        </button>
        <div class="mm-av sm" [class.peer]="isPeerMedecin(activeConv)">{{ getInitials(getPartnerName(activeConv)) }}</div>
        <div class="mm-th-info">
          <strong>{{ getPartnerLabel(activeConv) }}</strong>
          <span>{{ isPeerMedecin(activeConv) ? ('Confrère · ' + (getPartnerSpecialty(activeConv) || 'Médecin')) : (role === 'PATIENT' ? (getPartnerSpecialty(activeConv) || 'Médecin') : 'Patient vérifié') }}</span>
        </div>
        <div class="mm-th-actions">
          <button type="button" class="mm-icon-btn" (click)="startCall('AUDIO')" aria-label="Appel audio">
            <app-icon name="phone" [size]="17"></app-icon>
          </button>
          <button type="button" class="mm-icon-btn primary" (click)="startCall('VIDEO')" aria-label="Appel vidéo">
            <app-icon name="video" [size]="17"></app-icon>
          </button>
          <button type="button" class="mm-icon-btn warn" (click)="showReport = true" aria-label="Signaler">
            <app-icon name="flag" [size]="16"></app-icon>
          </button>
        </div>
      </div>

      <div class="mm-msgs">
        <div *ngFor="let m of messages" class="mm-msg-row" [class.mine]="m.senderId === userId" [class.call-row]="m.messageType === 'CALL'">
          <div class="mm-call-bubble" *ngIf="m.messageType === 'CALL'">
            <app-icon [name]="m.callMode === 'AUDIO' ? 'phone' : 'video'" [size]="14"></app-icon>
            <span>{{ m.content }}</span>
          </div>
          <div class="mm-bubble" *ngIf="m.messageType !== 'CALL'">
            <div *ngIf="m.content" class="mm-text">{{ m.content }}</div>
            <button *ngIf="m.attachmentId" type="button" class="mm-att-btn" (click)="openAttachment(m)">
              <app-icon name="paperclip" [size]="14"></app-icon>
              <span>{{ m.attachmentName || 'Pièce jointe' }}</span>
            </button>
            <div class="mm-msg-meta">{{ formatTime(m.createdAt) }}</div>
          </div>
        </div>
      </div>

      <div class="mm-composer">
        <input type="file" #fileInput (change)="onFileSelected($event)" accept="image/*,.pdf" hidden />
        <button type="button" class="mm-icon-btn" (click)="fileInput.click()" [disabled]="uploading">
          <app-icon name="paperclip" [size]="18"></app-icon>
        </button>
        <input type="text" [(ngModel)]="draftText" (keyup.enter)="send()" placeholder="Écrire un message..." />
        <button type="button" class="mm-send-btn" (click)="send()" [disabled]="sending || (!draftText.trim() && !pendingAttachment)">
          <app-icon name="send" [size]="17"></app-icon>
        </button>
      </div>
      <div class="mm-att-preview" *ngIf="pendingAttachment">
        <span>Pièce jointe : {{ pendingAttachment.name }}</span>
        <button type="button" (click)="pendingAttachment = null">Retirer</button>
      </div>
    </div>

    <!-- PARTNER PICKER BOTTOM SHEET (PATIENTS + CONFRERES DOCTORS) -->
    <div class="m-sheet-backdrop" *ngIf="showPicker" (click)="showPicker = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3 style="margin:0 0 10px;font-size:17px;font-weight:800">
          {{ role === 'PATIENT' ? 'Contacter un médecin' : 'Nouvelle discussion' }}
        </h3>

        <div class="mm-pick-seg" *ngIf="role === 'MEDECIN'">
          <button type="button" [class.active]="pickerTab === 'patients'" (click)="pickerTab = 'patients'; pickerSpec = ''">
            Patients ({{ partners.length }})
          </button>
          <button type="button" [class.active]="pickerTab === 'doctors'" (click)="pickerTab = 'doctors'">
            Confrères ({{ doctorPartners.length }})
          </button>
        </div>

        <div class="mm-search" style="margin-bottom:8px;box-shadow:none;background:#F8FAFC">
          <app-icon name="search" [size]="15"></app-icon>
          <input type="text" [(ngModel)]="pickerSearch"
            [placeholder]="role === 'PATIENT' || pickerTab === 'doctors' ? 'Nom ou spécialité du médecin...' : 'Nom ou téléphone du patient...'" />
        </div>

        <div class="m-hscroll" *ngIf="(role === 'PATIENT' || pickerTab === 'doctors') && doctorSpecialties.length > 0" style="margin-bottom:8px">
          <button type="button" class="mm-fchip" [class.active]="pickerSpec === ''" (click)="pickerSpec = ''">Toutes</button>
          <button type="button" class="mm-fchip teal" *ngFor="let sp of doctorSpecialties" [class.active]="pickerSpec === sp" (click)="pickerSpec = sp">
            {{ sp }}
          </button>
        </div>

        <div class="mm-picker-list">
          <div *ngIf="filteredPickerList.length === 0" style="padding:20px;text-align:center;font-size:13px;color:var(--sh-text-muted)">
            Aucun profil trouvé.
          </div>
          <button type="button" class="mm-pick-row" *ngFor="let p of filteredPickerList" (click)="openPartner(p)">
            <div class="mm-av sm" [class.peer]="role === 'MEDECIN' && pickerTab === 'doctors'">{{ getInitials(p.nom) }}</div>
            <div style="flex:1;min-width:0">
              <strong>{{ (role === 'PATIENT' || pickerTab === 'doctors') ? ('Dr. ' + p.nom.replace('Dr. ', '')) : p.nom }}</strong>
              <span>{{ p.specialite || p.telephone || 'Disponible' }}</span>
            </div>
            <span class="m-pill" [ngClass]="pickerTab === 'doctors' ? 'm-pill-teal' : 'm-pill-blue'">Discuter</span>
          </button>
        </div>
      </div>
    </div>

    <!-- REPORT MODAL -->
    <div class="m-sheet-backdrop" *ngIf="showReport" (click)="showReport = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>Signaler la conversation</h3>
        <p style="font-size:13px;color:var(--sh-text-muted)">Les messages seront transmis à l'administrateur pour modération.</p>
        <select class="m-select" [(ngModel)]="reportReason" style="margin-bottom:10px">
          <option value="Comportement inapproprié">Comportement inapproprié</option>
          <option value="Spam ou sollicitation">Spam ou sollicitation</option>
          <option value="Autre problème clinique">Autre problème clinique</option>
        </select>
        <textarea class="m-textarea" [(ngModel)]="reportDetails" placeholder="Précisez la situation..."></textarea>
        <div style="display:flex;gap:10px;margin-top:12px">
          <button type="button" class="m-btn m-btn-outline" style="flex:1" (click)="showReport = false">Annuler</button>
          <button type="button" class="m-btn m-btn-danger" style="flex:1" (click)="submitReport()">Envoyer</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .mm-wrap{display:flex;flex-direction:column;gap:12px}
    .mm-new-pill{position:relative;z-index:1;display:inline-flex;align-items:center;gap:5px;padding:8px 13px;border-radius:999px;border:none;background:#0F62FE;color:#FFFFFF;font-size:12.5px;font-weight:800;cursor:pointer;box-shadow:0 6px 14px -4px rgba(15,98,254,.4)}
    .mm-filter-bar{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
    .mm-filter-bar::-webkit-scrollbar{display:none}
    .mm-fchip{border:1px solid #E2E8F0;background:#FFFFFF;color:#475569;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}
    .mm-fchip.active{background:#0F62FE;border-color:#0F62FE;color:#FFFFFF}
    .mm-fchip.teal.active{background:#0D9488;border-color:#0D9488;color:#FFFFFF}
    .mm-colleagues-banner{
      display:flex;align-items:center;gap:11px;padding:12px 14px;border-radius:16px;
      background:linear-gradient(135deg,#F0FDFA,#EDF5FF);border:1px solid #99F6E4;
      color:#0F172A;cursor:pointer;
    }
    .mm-cb-ic{width:38px;height:38px;border-radius:12px;background:#0D9488;color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mm-cb-txt{flex:1;min-width:0}
    .mm-cb-txt strong{display:block;font-size:13px;font-weight:800;color:#0F172A}
    .mm-cb-txt span{display:block;font-size:11.5px;color:#0F766E}
    .mm-search{display:flex;align-items:center;gap:9px;padding:0 15px;background:#fff;border:1px solid #E2E8F0;border-radius:14px;height:46px;color:var(--sh-text-muted);box-shadow:var(--sh-shadow-sm)}
    .mm-search input{border:none;outline:none;flex:1;font-size:14px;background:transparent}
    .mm-skel-list,.mm-list{display:flex;flex-direction:column;gap:10px}
    .mm-empty{padding:32px 20px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:8px}
    .mm-empty h4{margin:0;color:var(--sh-text)}
    .mm-conv-card{padding:13px 14px;display:flex;align-items:center;gap:12px;cursor:pointer}
    .mm-av{width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0F62FE,#0284C7);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mm-av.peer{background:linear-gradient(135deg,#0D9488,#059669)}
    .mm-av.sm{width:38px;height:38px;border-radius:12px;font-size:13px}
    .mm-conv-mid{flex:1;min-width:0}
    .mm-conv-top{display:flex;justify-content:space-between;gap:8px}
    .mm-time{font-size:11px;color:var(--sh-text-muted)}
    .mm-conv-sub{display:flex;align-items:center;gap:6px;margin-top:1px;font-size:11.5px;font-weight:700;color:var(--sh-primary)}
    .mm-role-tag{padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:#EDF5FF;color:#0043CE}
    .mm-role-tag.peer{background:#CCFBF1;color:#0F766E}
    .mm-conv-prev{font-size:12.5px;color:var(--sh-text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
    .mm-unread{min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#0F62FE;color:#fff;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}
    .mm-thread{display:flex;flex-direction:column;height:calc(100vh - 196px);min-height:460px;background:#fff;border:1px solid #E2E8F0;border-radius:22px;overflow:hidden;box-shadow:var(--sh-shadow-md)}
    .mm-thread-head{display:flex;align-items:center;gap:10px;padding:12px;border-bottom:1px solid var(--sh-border);background:#FFFFFF;color:var(--sh-text)}
    .mm-back{width:36px;height:36px;border-radius:11px;border:1px solid #E2E8F0;background:#F8FAFC;color:var(--sh-text);display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-th-info{flex:1;min-width:0}
    .mm-th-info strong{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-th-info span{font-size:11px;color:var(--sh-primary);font-weight:700}
    .mm-th-actions{display:flex;gap:6px}
    .mm-icon-btn{width:36px;height:36px;border-radius:11px;border:1px solid #E2E8F0;background:#F8FAFC;color:var(--sh-text);display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-icon-btn.primary{border:none;background:#0F62FE;color:#fff}
    .mm-icon-btn.warn{color:var(--sh-rose)}
    .mm-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:9px;background:#F8FAFC}
    .mm-msg-row{display:flex;justify-content:flex-start}
    .mm-msg-row.mine{justify-content:flex-end}
    .mm-msg-row.call-row{justify-content:center}
    .mm-call-bubble{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;background:#EDF5FF;color:#0043CE;font-size:11.5px;font-weight:700}
    .mm-bubble{max-width:78%;padding:10px 14px;border-radius:16px 16px 16px 4px;background:#fff;border:1px solid #E2E8F0;font-size:13.5px}
    .mm-msg-row.mine .mm-bubble{background:#0F62FE;border-color:#0F62FE;border-radius:16px 16px 4px 16px;color:#fff}
    .mm-att-btn{margin-top:6px;display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:9px;border:1px solid rgba(148,163,184,.4);background:rgba(255,255,255,.15);color:inherit;font-size:12px;cursor:pointer}
    .mm-msg-meta{font-size:10px;opacity:.72;margin-top:4px;text-align:right}
    .mm-composer{display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid var(--sh-border);background:#fff}
    .mm-composer .mm-icon-btn{background:#F8FAFC;color:var(--sh-text)}
    .mm-composer input[type=text]{flex:1;border:1px solid #E2E8F0;border-radius:13px;padding:10px 14px;font-size:14px;outline:none;background:#F8FAFC}
    .mm-send-btn{width:42px;height:42px;border-radius:13px;border:none;background:#0F62FE;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-att-preview{padding:7px 12px;background:#EFF6FF;font-size:12px;display:flex;justify-content:space-between}
    .mm-pick-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:13px;background:#F1F5F9;border:1px solid #E2E8F0;margin-bottom:10px}
    .mm-pick-seg button{border:none;border-radius:9px;padding:9px;background:transparent;font-family:inherit;font-size:12.5px;font-weight:700;color:#64748B;cursor:pointer}
    .mm-pick-seg button.active{background:#FFFFFF;color:#0F172A;box-shadow:0 2px 6px rgba(15,23,42,.08)}
    .mm-picker-list{display:flex;flex-direction:column;gap:8px;margin-top:6px;max-height:50vh;overflow-y:auto}
    .mm-pick-row{display:flex;align-items:center;gap:12px;padding:11px;border-radius:15px;border:1px solid #E2E8F0;background:#FFFFFF;text-align:left;cursor:pointer;width:100%}
    .mm-pick-row strong{display:block;font-size:13.5px;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-pick-row span{font-size:11.5px;color:var(--sh-text-muted)}
  `]
})
export class MobileMessagingComponent implements OnInit, OnChanges, OnDestroy {
  @Input() role: 'PATIENT' | 'MEDECIN' = 'PATIENT';
  @Input() userId = '';
  @Input() preselectPartnerId: string | null = null;
  @Output() preselectHandled = new EventEmitter<void>();
  @Output() unreadTotalChange = new EventEmitter<number>();

  conversations: any[] = [];
  partners: any[] = [];
  doctorPartners: any[] = [];
  activeConv: any = null;
  messages: any[] = [];
  search = '';
  inboxFilter: 'all' | 'patients' | 'doctors' = 'all';
  pickerTab: 'patients' | 'doctors' = 'patients';
  pickerSearch = '';
  pickerSpec = '';
  draftText = '';
  loading = true;
  sending = false;
  uploading = false;
  pendingAttachment: any = null;
  showPicker = false;
  showReport = false;
  reportReason = 'Comportement inapproprié';
  reportDetails = '';
  toast = '';

  private subs: Subscription[] = [];

  constructor(
    private rt: MessagingRealtimeService,
    private callService: VideoCallService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAll();
    this.subs.push(
      this.rt.inboxEvents$.subscribe(ev => {
        if (ev.event === 'INBOX_UPDATE') this.loadConversations();
      }),
      this.rt.threadEvents$.subscribe(ev => {
        if (ev.event === 'NEW_MESSAGE' && ev.message && this.activeConv?.id === ev.message.conversationId) {
          if (!this.messages.some(m => m.id === ev.message.id)) {
            this.messages = [...this.messages, ev.message];
            this.cdr.detectChanges();
          }
        }
      })
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['preselectPartnerId'] && this.preselectPartnerId && this.userId) {
      this.openByPartnerId(this.preselectPartnerId);
    }
  }

  loadAll(): void {
    this.loadConversations();
    if (this.role === 'PATIENT') {
      this.rt.getAvailableDoctors().subscribe({ next: d => { this.partners = d || []; this.cdr.detectChanges(); }, error: () => {} });
    } else {
      this.rt.getAvailablePatients().subscribe({ next: d => { this.partners = d || []; this.cdr.detectChanges(); }, error: () => {} });
      this.rt.getAvailableDoctors().subscribe({
        next: docs => {
          this.doctorPartners = (docs || []).filter(doc => doc.id !== this.userId);
          this.cdr.detectChanges();
        },
        error: () => {}
      });
    }
    if (this.preselectPartnerId) this.openByPartnerId(this.preselectPartnerId);
  }

  loadConversations(): void {
    this.rt.listConversations().subscribe({
      next: list => {
        this.conversations = list || [];
        this.loading = false;
        const total = this.conversations.reduce((acc, c) => acc + this.getUnread(c), 0);
        this.unreadTotalChange.emit(total);
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });
  }

  get patientConvCount(): number {
    return this.conversations.filter(c => !this.isPeerMedecin(c)).length;
  }

  get peerConvCount(): number {
    return this.conversations.filter(c => this.isPeerMedecin(c)).length;
  }

  get filteredConversations(): any[] {
    let list = this.conversations;
    if (this.role === 'MEDECIN') {
      if (this.inboxFilter === 'patients') list = list.filter(c => !this.isPeerMedecin(c));
      else if (this.inboxFilter === 'doctors') list = list.filter(c => this.isPeerMedecin(c));
    }
    const q = this.search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(c =>
      this.getPartnerName(c).toLowerCase().includes(q) ||
      this.getPartnerSpecialty(c).toLowerCase().includes(q)
    );
  }

  get doctorSpecialties(): string[] {
    const src = this.role === 'PATIENT' ? this.partners : this.doctorPartners;
    return Array.from(new Set(src.map(d => d.specialite).filter(Boolean))).sort();
  }

  get filteredPickerList(): any[] {
    const showingDoctors = this.role === 'PATIENT' || this.pickerTab === 'doctors';
    const src = this.role === 'PATIENT'
      ? this.partners
      : (this.pickerTab === 'doctors' ? this.doctorPartners : this.partners);
    const q = this.pickerSearch.trim().toLowerCase();
    return src.filter(u => {
      const okQ = !q || (u.nom || '').toLowerCase().includes(q) || (u.specialite || '').toLowerCase().includes(q);
      const okSpec = !showingDoctors || !this.pickerSpec || u.specialite === this.pickerSpec;
      return okQ && okSpec;
    });
  }

  openPickerModal(mode: 'default' | 'doctors'): void {
    this.pickerSearch = '';
    this.pickerSpec = '';
    this.pickerTab = mode === 'doctors' ? 'doctors' : 'patients';
    this.showPicker = true;
  }

  openByPartnerId(partnerId: string): void {
    this.rt.openConversationWithPartner(partnerId).subscribe({
      next: conv => {
        this.preselectHandled.emit();
        this.selectConversation(conv);
        this.loadConversations();
      },
      error: err => {
        this.preselectHandled.emit();
        this.flash(err?.error?.message || 'Impossible d’ouvrir cette conversation (synchronisez Render si besoin).');
      }
    });
  }

  openPartner(p: any): void {
    this.showPicker = false;
    this.openByPartnerId(p.id);
  }

  selectConversation(c: any): void {
    this.activeConv = c;
    this.rt.watchConversation(c.id);
    this.rt.getMessages(c.id).subscribe({
      next: msgs => {
        this.messages = msgs || [];
        if (this.userId === c.patientId) c.unreadForPatient = 0;
        else c.unreadForMedecin = 0;
        const total = this.conversations.reduce((acc, item) => acc + this.getUnread(item), 0);
        this.unreadTotalChange.emit(total);
        this.cdr.detectChanges();
      }
    });
  }

  backToList(): void {
    this.activeConv = null;
    this.rt.watchConversation(null);
    this.loadConversations();
  }

  onFileSelected(ev: any): void {
    const f: File | undefined = ev.target?.files?.[0];
    if (!f || !this.activeConv) return;
    this.uploading = true;
    this.rt.uploadAttachment(this.activeConv.id, f).subscribe({
      next: att => { this.uploading = false; this.pendingAttachment = att; this.cdr.detectChanges(); },
      error: () => { this.uploading = false; this.flash('Impossible de joindre ce fichier.'); }
    });
  }

  send(): void {
    if (!this.activeConv || this.sending) return;
    const txt = this.draftText.trim();
    if (!txt && !this.pendingAttachment) return;
    this.sending = true;
    this.rt.sendMessage(this.activeConv.id, txt, this.pendingAttachment?.id).subscribe({
      next: msg => {
        this.sending = false;
        this.draftText = '';
        this.pendingAttachment = null;
        if (!this.messages.some(m => m.id === msg.id)) this.messages = [...this.messages, msg];
        this.cdr.detectChanges();
      },
      error: () => { this.sending = false; this.flash('Erreur lors de l’envoi.'); }
    });
  }

  openAttachment(m: any): void {
    this.rt.fetchAttachmentBlob(m.attachmentId).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      }
    });
  }

  startCall(mode: 'AUDIO' | 'VIDEO'): void {
    if (!this.activeConv) return;
    const partnerIsSlot2 = this.userId === this.activeConv.patientId;
    const partnerId = partnerIsSlot2 ? this.activeConv.medecinId : this.activeConv.patientId;
    const isDoctorPartner = this.isPeerMedecin(this.activeConv) || partnerIsSlot2;
    this.callService.startCallWithPartner({
      partnerId,
      partnerNom: this.getPartnerName(this.activeConv),
      partnerRole: isDoctorPartner ? 'MEDECIN' : 'PATIENT',
      partnerSpecialite: this.getPartnerSpecialty(this.activeConv),
      conversationId: this.activeConv.id
    }, mode);
  }

  submitReport(): void {
    if (!this.activeConv) return;
    this.rt.reportConversation(this.activeConv.id, this.reportReason, this.reportDetails).subscribe({
      next: () => { this.showReport = false; this.reportDetails = ''; this.flash('Signalement transmis à l’administrateur.'); },
      error: () => this.flash('Erreur lors du signalement.')
    });
  }

  isPeerMedecin(c: any): boolean {
    return c?.conversationType === 'PEER_MEDECIN';
  }

  getPartnerName(c: any): string {
    if (!c) return '';
    const partnerIsSlot2 = this.userId === c.patientId;
    return partnerIsSlot2 ? (c.medecinNom || 'Médecin') : (c.patientNom || (this.isPeerMedecin(c) ? 'Médecin' : 'Patient'));
  }

  getPartnerSpecialty(c: any): string {
    if (!c) return '';
    const partnerIsSlot2 = this.userId === c.patientId;
    if (this.isPeerMedecin(c)) {
      return (partnerIsSlot2 ? c.medecinSpecialite : c.patientSpecialite) || 'Médecine Générale';
    }
    return this.role === 'PATIENT' ? (c.medecinSpecialite || 'Médecine Générale') : '';
  }

  getPartnerLabel(c: any): string {
    const raw = this.getPartnerName(c).replace(/^Dr\.\s*/i, '').trim();
    return (this.role === 'PATIENT' || this.isPeerMedecin(c)) ? `Dr. ${raw}` : raw;
  }

  getUnread(c: any): number {
    if (!c) return 0;
    return this.userId === c.patientId ? (c.unreadForPatient || 0) : (c.unreadForMedecin || 0);
  }

  getInitials(nom: string): string {
    return (nom || 'U').replace(/^Dr\.\s*/i, '').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  formatTime(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3500);
  }

  ngOnDestroy(): void {
    this.rt.watchConversation(null);
    this.subs.forEach(s => s.unsubscribe());
  }
}
