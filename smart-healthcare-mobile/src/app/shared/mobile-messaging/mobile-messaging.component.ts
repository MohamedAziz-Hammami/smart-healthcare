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
          <span class="m-subhero-eye">MESSAGERIE TEMPS RÉEL</span>
          <h2>Discussions &amp; Vidéo HD</h2>
          <p>{{ role === 'PATIENT' ? 'Échangez en direct avec vos praticiens' : 'Fils sécurisés et téléconsultations' }}</p>
        </div>
        <button type="button" class="mm-new-pill" (click)="showPicker = true">
          <app-icon name="plus" [size]="15"></app-icon>
          <span>Nouveau</span>
        </button>
      </div>

      <div class="mm-search">
        <app-icon name="search" [size]="16"></app-icon>
        <input type="text" [(ngModel)]="search" placeholder="Rechercher un contact..." />
      </div>

      <div *ngIf="loading" class="mm-skel-list">
        <div class="m-skeleton" style="height: 74px"></div>
        <div class="m-skeleton" style="height: 74px"></div>
      </div>

      <div *ngIf="!loading && filteredConversations.length === 0" class="m-card mm-empty">
        <app-icon name="message-square" [size]="30"></app-icon>
        <h4>Aucune conversation</h4>
        <p>Appuyez sur « Nouveau » pour démarrer une discussion sécurisée.</p>
      </div>

      <div class="mm-list" *ngIf="!loading && filteredConversations.length > 0">
        <div class="m-card mm-conv-card" *ngFor="let c of filteredConversations" (click)="selectConversation(c)">
          <div class="mm-av">{{ getInitials(getPartnerName(c)) }}</div>
          <div class="mm-conv-mid">
            <div class="mm-conv-top">
              <strong>{{ getPartnerLabel(c) }}</strong>
              <span class="mm-time">{{ formatTime(c.lastMessageAt) }}</span>
            </div>
            <div class="mm-conv-sub" *ngIf="role === 'PATIENT' && c.medecinSpecialite">{{ c.medecinSpecialite }}</div>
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
        <div class="mm-av sm">{{ getInitials(getPartnerName(activeConv)) }}</div>
        <div class="mm-th-info">
          <strong>{{ getPartnerLabel(activeConv) }}</strong>
          <span>{{ role === 'PATIENT' ? (activeConv.medecinSpecialite || 'Médecin') : 'Patient vérifié' }}</span>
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

    <!-- PARTNER PICKER BOTTOM SHEET -->
    <div class="m-sheet-backdrop" *ngIf="showPicker" (click)="showPicker = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>{{ role === 'PATIENT' ? 'Choisir un médecin' : 'Choisir un patient' }}</h3>
        <div class="mm-picker-list">
          <button type="button" class="mm-pick-row" *ngFor="let p of partners" (click)="openPartner(p)">
            <div class="mm-av sm">{{ getInitials(p.nom) }}</div>
            <div>
              <strong>{{ role === 'PATIENT' ? 'Dr. ' + p.nom : p.nom }}</strong>
              <span>{{ p.specialite || p.telephone || 'Disponible' }}</span>
            </div>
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
    .mm-wrap{display:flex;flex-direction:column;gap:13px}
    .mm-new-pill{position:relative;z-index:1;display:inline-flex;align-items:center;gap:5px;padding:8px 13px;border-radius:999px;border:none;background:linear-gradient(135deg,#00E5C0,#38BDF8);color:#050A14;font-size:12.5px;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(0,229,192,.3)}
    .mm-search{display:flex;align-items:center;gap:9px;padding:0 15px;background:#fff;border:1.5px solid rgba(15,23,42,.08);border-radius:16px;height:46px;color:var(--sh-text-muted);box-shadow:var(--sh-shadow-sm)}
    .mm-search input{border:none;outline:none;flex:1;font-size:14px;background:transparent}
    .mm-skel-list,.mm-list{display:flex;flex-direction:column;gap:10px}
    .mm-empty{padding:36px 20px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:8px}
    .mm-empty h4{margin:0;color:var(--sh-text)}
    .mm-conv-card{padding:13px 14px;display:flex;align-items:center;gap:12px;cursor:pointer}
    .mm-av{width:48px;height:48px;border-radius:16px;background:linear-gradient(135deg,#060B16,#1D4ED8);color:#00E5C0;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .mm-av.sm{width:38px;height:38px;border-radius:12px;font-size:13px}
    .mm-conv-mid{flex:1;min-width:0}
    .mm-conv-top{display:flex;justify-content:space-between;gap:8px}
    .mm-time{font-size:11px;color:var(--sh-text-muted)}
    .mm-conv-sub{font-size:11.5px;font-weight:700;color:var(--sh-primary)}
    .mm-conv-prev{font-size:12.5px;color:var(--sh-text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-unread{min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#00B89C;color:#050A14;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}
    .mm-thread{display:flex;flex-direction:column;height:calc(100vh - 196px);min-height:460px;background:#fff;border:1px solid rgba(15,23,42,.08);border-radius:26px;overflow:hidden;box-shadow:var(--sh-shadow-md)}
    .mm-thread-head{display:flex;align-items:center;gap:10px;padding:12px;border-bottom:1px solid rgba(255,255,255,.08);background:#070D19;color:#fff}
    .mm-back{width:36px;height:36px;border-radius:11px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-th-info{flex:1;min-width:0}
    .mm-th-info strong{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-th-info span{font-size:11px;color:#5EEAD4}
    .mm-th-actions{display:flex;gap:6px}
    .mm-icon-btn{width:36px;height:36px;border-radius:11px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.1);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-icon-btn.primary{background:linear-gradient(135deg,#00E5C0,#38BDF8);border-color:transparent;color:#050A14}
    .mm-icon-btn.warn{color:#FDA4AF}
    .mm-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:9px;background:#EEF2F7}
    .mm-msg-row{display:flex;justify-content:flex-start}
    .mm-msg-row.mine{justify-content:flex-end}
    .mm-msg-row.call-row{justify-content:center}
    .mm-call-bubble{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;background:#070D19;color:#5EEAD4;font-size:11.5px;font-weight:700}
    .mm-bubble{max-width:78%;padding:11px 14px;border-radius:18px 18px 18px 6px;background:#fff;border:1px solid rgba(15,23,42,.06);font-size:13.5px;box-shadow:0 4px 12px rgba(15,23,42,.05)}
    .mm-msg-row.mine .mm-bubble{background:linear-gradient(135deg,#0B1324,#1D4ED8);border-color:transparent;border-radius:18px 18px 6px 18px;color:#fff}
    .mm-att-btn{margin-top:6px;display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:9px;border:1px solid rgba(148,163,184,.4);background:rgba(255,255,255,.15);color:inherit;font-size:12px;cursor:pointer}
    .mm-msg-meta{font-size:10px;opacity:.72;margin-top:4px;text-align:right}
    .mm-composer{display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid var(--sh-border);background:#fff}
    .mm-composer .mm-icon-btn{background:#F8FAFC;color:var(--sh-text);border-color:var(--sh-border)}
    .mm-composer input[type=text]{flex:1;border:1.5px solid var(--sh-border);border-radius:14px;padding:9px 13px;font-size:14px;outline:none;background:#F8FAFC}
    .mm-send-btn{width:42px;height:42px;border-radius:13px;border:none;background:linear-gradient(135deg,#00B89C,#2563EB);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mm-att-preview{padding:7px 12px;background:#EFF6FF;font-size:12px;display:flex;justify-content:space-between}
    .mm-picker-list{display:flex;flex-direction:column;gap:8px;margin-top:10px;max-height:55vh;overflow-y:auto}
    .mm-pick-row{display:flex;align-items:center;gap:12px;padding:11px;border-radius:16px;border:1px solid var(--sh-border);background:#F8FAFC;text-align:left;cursor:pointer}
    .mm-pick-row strong{display:block;font-size:14px}
    .mm-pick-row span{font-size:12px;color:var(--sh-text-muted)}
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
  activeConv: any = null;
  messages: any[] = [];
  search = '';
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
    const obs = this.role === 'PATIENT' ? this.rt.getAvailableDoctors() : this.rt.getAvailablePatients();
    obs.subscribe({ next: d => { this.partners = d || []; this.cdr.detectChanges(); }, error: () => {} });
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

  get filteredConversations(): any[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.conversations;
    return this.conversations.filter(c => this.getPartnerName(c).toLowerCase().includes(q));
  }

  openByPartnerId(partnerId: string): void {
    const pId = this.role === 'PATIENT' ? this.userId : partnerId;
    const mId = this.role === 'PATIENT' ? partnerId : this.userId;
    this.rt.openConversation(pId, mId).subscribe({
      next: conv => {
        this.preselectHandled.emit();
        this.selectConversation(conv);
        this.loadConversations();
      },
      error: () => this.preselectHandled.emit()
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
        if (this.role === 'PATIENT') c.unreadForPatient = 0;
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
    const partnerId = this.role === 'PATIENT' ? this.activeConv.medecinId : this.activeConv.patientId;
    this.callService.startCallWithPartner({
      partnerId,
      partnerNom: this.getPartnerName(this.activeConv),
      partnerRole: this.role === 'PATIENT' ? 'MEDECIN' : 'PATIENT',
      partnerSpecialite: this.activeConv.medecinSpecialite || '',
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

  getPartnerName(c: any): string {
    return this.role === 'PATIENT' ? (c.medecinNom || 'Médecin') : (c.patientNom || 'Patient');
  }

  getPartnerLabel(c: any): string {
    const raw = this.getPartnerName(c).replace(/^Dr\.\s*/i, '').trim();
    return this.role === 'PATIENT' ? `Dr. ${raw}` : raw;
  }

  getUnread(c: any): number {
    return this.role === 'PATIENT' ? (c.unreadForPatient || 0) : (c.unreadForMedecin || 0);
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
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3200);
  }

  ngOnDestroy(): void {
    this.rt.watchConversation(null);
    this.subs.forEach(s => s.unsubscribe());
  }
}
