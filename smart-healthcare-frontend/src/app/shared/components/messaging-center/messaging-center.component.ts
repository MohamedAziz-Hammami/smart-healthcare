import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ChangeDetectorRef,
  ViewChild,
  ElementRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { IconComponent } from '../icon/icon.component';
import { MessagingRealtimeService } from '../../services/messaging-realtime.service';
import { VideoCallService } from '../../services/video-call.service';

@Component({
  selector: 'app-messaging-center',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './messaging-center.component.html',
  styleUrls: ['./messaging-center.component.css']
})
export class MessagingCenterComponent implements OnInit, OnChanges, OnDestroy {
  @Input() role: 'PATIENT' | 'MEDECIN' = 'PATIENT';
  @Input() userId: string = '';
  @Input() userName: string = '';
  @Input() preselectPartnerId: string | null = null;
  @Output() preselectHandled = new EventEmitter<void>();
  @Output() unreadTotalChange = new EventEmitter<number>();

  @ViewChild('messagesViewport') messagesViewport!: ElementRef<HTMLDivElement>;

  leftTab: 'conversations' | 'directory' = 'conversations';
  directoryAudience: 'patients' | 'doctors' = 'patients';
  searchQuery: string = '';
  selectedSpecialty: string = '';

  conversations: any[] = [];
  directoryUsers: any[] = [];
  doctorDirectory: any[] = [];
  selectedConversation: any = null;
  messages: any[] = [];

  loadingConversations = true;
  loadingMessages = false;
  sending = false;
  uploading = false;
  wsConnected = false;

  draftText: string = '';
  pendingAttachment: { id: string; name: string; type: 'IMAGE' | 'PDF'; mimeType: string; size: number } | null = null;
  errorBanner: string = '';
  infoBanner: string = '';

  // Authenticated attachment Blob URL cache
  private rawBlobUrls = new Map<string, string>();
  private safeImageUrls = new Map<string, SafeUrl>();
  private loadingAttachments = new Set<string>();
  lightboxImageUrl: SafeUrl | null = null;
  lightboxTitle: string = '';

  // Respect-Report Modal state
  showReportModal = false;
  reportReasons = [
    'Manque de respect / Propos agressifs',
    'Harcèlement ou menaces',
    'Contenu ou document inapproprié',
    'Violation de la charte médicale'
  ];
  selectedReportReason: string = 'Manque de respect / Propos agressifs';
  reportDetails: string = '';
  reporting = false;

  // Mobile toggle: true shows thread on narrow viewports
  mobileThreadOpen = false;

  private subs = new Subscription();

  constructor(
    private messaging: MessagingRealtimeService,
    private videoCall: VideoCallService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.wsConnected = this.messaging.connected;
    this.messaging.ensureConnected(this.userId, false);

    this.subs.add(
      this.messaging.connectionState$.subscribe(ok => {
        this.wsConnected = ok;
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.messaging.threadEvents$.subscribe(ev => {
        if (!this.selectedConversation) return;
        if (ev.event === 'NEW_MESSAGE' && ev.message?.conversationId === this.selectedConversation.id) {
          const exists = this.messages.some(m => m.id === ev.message.id);
          if (!exists) {
            this.messages = [...this.messages, ev.message];
            this.preloadAttachments(this.messages);
            if (ev.message.recipientId === this.userId) {
              // Mark newly received active thread message read on backend
              this.messaging.getMessages(this.selectedConversation.id).subscribe({ next: () => {} });
            }
            this.scrollToBottomSoon();
          }
          if (ev.conversation) {
            this.mergeConversation(ev.conversation);
          }
          this.cdr.detectChanges();
        } else if (ev.event === 'MESSAGES_READ' && ev.conversationId === this.selectedConversation.id) {
          this.messages = this.messages.map(m =>
            m.senderId === this.userId ? { ...m, read: true } : m
          );
          this.cdr.detectChanges();
        }
      })
    );

    this.subs.add(
      this.messaging.inboxEvents$.subscribe(ev => {
        if (ev.event === 'INBOX_UPDATE') {
          this.loadConversations(false);
        }
      })
    );

    this.loadDirectory();
    this.loadConversations(true);

    if (this.preselectPartnerId) {
      this.openConversationWith(this.preselectPartnerId);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['preselectPartnerId'] && this.preselectPartnerId && !changes['preselectPartnerId'].firstChange) {
      this.openConversationWith(this.preselectPartnerId);
    }
  }

  ngOnDestroy(): void {
    this.messaging.watchConversation(null);
    this.subs.unsubscribe();
    this.rawBlobUrls.forEach(url => {
      try { URL.revokeObjectURL(url); } catch {}
    });
    this.rawBlobUrls.clear();
    this.safeImageUrls.clear();
  }

  loadDirectory(): void {
    if (this.role === 'PATIENT') {
      this.messaging.getAvailableDoctors().subscribe({
        next: list => {
          this.directoryUsers = list || [];
          this.cdr.detectChanges();
        },
        error: () => {}
      });
      return;
    }

    this.messaging.getAvailablePatients().subscribe({
      next: list => {
        this.directoryUsers = list || [];
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.messaging.getAvailableDoctors().subscribe({
      next: docs => {
        this.doctorDirectory = (docs || []).filter(d => d.id !== this.userId);
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  loadConversations(autoSelect = false): void {
    this.messaging.listConversations().subscribe({
      next: list => {
        this.conversations = list || [];
        this.loadingConversations = false;
        this.emitUnreadTotal();
        if (autoSelect && !this.selectedConversation && !this.preselectPartnerId && this.conversations.length > 0) {
          this.selectConversation(this.conversations[0], false);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadingConversations = false;
        this.cdr.detectChanges();
      }
    });
  }

  private emitUnreadTotal(): void {
    const total = this.conversations.reduce((acc, c) => acc + this.getUnreadForMe(c), 0);
    this.unreadTotalChange.emit(total);
  }

  private mergeConversation(conv: any): void {
    const idx = this.conversations.findIndex(c => c.id === conv.id);
    if (idx >= 0) {
      const updated = [...this.conversations];
      updated[idx] = { ...updated[idx], ...conv };
      updated.sort((a, b) => String(b.lastMessageAt || '').localeCompare(String(a.lastMessageAt || '')));
      this.conversations = updated;
    } else {
      this.conversations = [conv, ...this.conversations];
    }
    this.emitUnreadTotal();
  }

  openConversationWith(partnerId: string): void {
    if (!partnerId) return;

    this.messaging.openConversationWithPartner(partnerId).subscribe({
      next: conv => {
        this.mergeConversation(conv);
        this.leftTab = 'conversations';
        this.selectConversation(conv, true);
        this.preselectHandled.emit();
        this.cdr.detectChanges();
      },
      error: err => {
        this.errorBanner = err?.error?.message || 'Impossible d\'ouvrir cette conversation.';
        this.preselectHandled.emit();
        this.cdr.detectChanges();
      }
    });
  }

  selectConversation(conv: any, openMobile = true): void {
    if (!conv) return;
    this.selectedConversation = conv;
    if (openMobile) this.mobileThreadOpen = true;
    this.errorBanner = '';
    this.loadingMessages = true;

    this.messaging.watchConversation(conv.id);
    this.messaging.getMessages(conv.id).subscribe({
      next: msgs => {
        this.messages = msgs || [];
        this.loadingMessages = false;
        this.preloadAttachments(this.messages);
        if (this.userId === conv.patientId) conv.unreadForPatient = 0;
        else conv.unreadForMedecin = 0;
        this.emitUnreadTotal();
        this.scrollToBottomSoon();
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadingMessages = false;
        this.cdr.detectChanges();
      }
    });
  }

  onFileSelected(event: Event, expectedKind: 'IMAGE' | 'PDF'): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !this.selectedConversation) return;
    input.value = '';

    if (expectedKind === 'PDF' && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      this.errorBanner = 'Veuillez sélectionner un document PDF valide.';
      return;
    }
    if (expectedKind === 'IMAGE' && !file.type.startsWith('image/')) {
      this.errorBanner = 'Veuillez sélectionner une image valide (PNG, JPG, WEBP).';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.errorBanner = 'Taille maximale autorisée : 10 Mo par fichier.';
      return;
    }

    this.uploading = true;
    this.errorBanner = '';
    this.messaging.uploadAttachment(this.selectedConversation.id, file).subscribe({
      next: res => {
        this.pendingAttachment = res;
        this.uploading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.uploading = false;
        this.errorBanner = err?.error?.message || 'Échec du téléversement du fichier.';
        this.cdr.detectChanges();
      }
    });
  }

  clearPendingAttachment(): void {
    this.pendingAttachment = null;
  }

  onKeyDownComposer(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      this.send();
    }
  }

  send(): void {
    if (!this.selectedConversation || this.sending || this.uploading) return;
    const text = this.draftText.trim();
    const attId = this.pendingAttachment?.id || null;
    if (!text && !attId) return;

    this.sending = true;
    this.errorBanner = '';

    this.messaging.sendMessage(this.selectedConversation.id, text, attId).subscribe({
      next: saved => {
        this.draftText = '';
        this.pendingAttachment = null;
        this.sending = false;
        if (!this.messages.some(m => m.id === saved.id)) {
          this.messages = [...this.messages, saved];
          this.preloadAttachments([saved]);
          this.scrollToBottomSoon();
        }
        this.loadConversations(false);
        this.cdr.detectChanges();
      },
      error: err => {
        this.sending = false;
        this.errorBanner = err?.error?.message || 'Impossible d\'envoyer le message.';
        this.cdr.detectChanges();
      }
    });
  }

  private preloadAttachments(msgs: any[]): void {
    for (const m of msgs) {
      if (m.attachmentId && m.attachmentType === 'IMAGE') {
        this.ensureAttachmentLoaded(m.attachmentId);
      }
    }
  }

  private ensureAttachmentLoaded(attachmentId: string): void {
    if (this.rawBlobUrls.has(attachmentId) || this.loadingAttachments.has(attachmentId)) return;
    this.loadingAttachments.add(attachmentId);
    this.messaging.fetchAttachmentBlob(attachmentId).subscribe({
      next: blob => {
        const rawUrl = URL.createObjectURL(blob);
        this.rawBlobUrls.set(attachmentId, rawUrl);
        this.safeImageUrls.set(attachmentId, this.sanitizer.bypassSecurityTrustUrl(rawUrl));
        this.loadingAttachments.delete(attachmentId);
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadingAttachments.delete(attachmentId);
      }
    });
  }

  getSafeImageUrl(attachmentId: string): SafeUrl | null {
    if (!attachmentId) return null;
    if (!this.safeImageUrls.has(attachmentId)) {
      this.ensureAttachmentLoaded(attachmentId);
      return null;
    }
    return this.safeImageUrls.get(attachmentId) || null;
  }

  openImageLightbox(msg: any): void {
    const safe = this.getSafeImageUrl(msg.attachmentId);
    if (safe) {
      this.lightboxImageUrl = safe;
      this.lightboxTitle = msg.attachmentName || 'Image médicale';
    }
  }

  openOrDownloadAttachment(msg: any, downloadOnly = false): void {
    if (!msg?.attachmentId) return;
    const cached = this.rawBlobUrls.get(msg.attachmentId);
    if (cached) {
      this.triggerBlobAction(cached, msg.attachmentName || 'document', downloadOnly);
      return;
    }
    this.messaging.fetchAttachmentBlob(msg.attachmentId).subscribe({
      next: blob => {
        const rawUrl = URL.createObjectURL(blob);
        this.rawBlobUrls.set(msg.attachmentId, rawUrl);
        this.safeImageUrls.set(msg.attachmentId, this.sanitizer.bypassSecurityTrustUrl(rawUrl));
        this.triggerBlobAction(rawUrl, msg.attachmentName || 'document', downloadOnly);
        this.cdr.detectChanges();
      }
    });
  }

  private triggerBlobAction(url: string, filename: string, downloadOnly: boolean): void {
    if (downloadOnly) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
    } else {
      window.open(url, '_blank', 'noopener');
    }
  }

  // ── Video / Audio Call Launch ──
  startCall(mode: 'VIDEO' | 'AUDIO'): void {
    const conv = this.selectedConversation;
    if (!conv) return;
    const isPeer = this.isPeerMedecin(conv);
    const partnerIsSlot2 = this.userId === conv.patientId;
    const partnerId = partnerIsSlot2 ? conv.medecinId : conv.patientId;
    const partnerNom = partnerIsSlot2 ? conv.medecinNom : conv.patientNom;
    const partnerRole = isPeer || partnerIsSlot2 ? 'MEDECIN' : 'PATIENT';
    const partnerSpecialite = isPeer
      ? ((partnerIsSlot2 ? conv.medecinSpecialite : conv.patientSpecialite) || 'Médecin confrère')
      : (partnerIsSlot2 ? (conv.medecinSpecialite || '') : '');
    this.videoCall.startCallWithPartner({
      conversationId: conv.id,
      partnerId,
      partnerNom,
      partnerRole,
      partnerSpecialite
    }, mode);
  }

  // ── Report Disrespect Flow ──
  openReportModal(): void {
    if (!this.selectedConversation) return;
    this.selectedReportReason = this.reportReasons[0];
    this.reportDetails = '';
    this.showReportModal = true;
  }

  submitReport(): void {
    if (!this.selectedConversation || this.reporting) return;
    this.reporting = true;
    this.errorBanner = '';

    this.messaging
      .reportConversation(this.selectedConversation.id, this.selectedReportReason, this.reportDetails)
      .subscribe({
        next: res => {
          this.reporting = false;
          this.showReportModal = false;
          this.infoBanner = res?.message || 'Signalement envoyé à l\'administration avec capture de la conversation.';
          this.cdr.detectChanges();
          setTimeout(() => {
            this.infoBanner = '';
            this.cdr.detectChanges();
          }, 6000);
        },
        error: err => {
          this.reporting = false;
          this.errorBanner = err?.error?.message || 'Erreur lors de l\'envoi du signalement.';
          this.cdr.detectChanges();
        }
      });
  }

  // ── Helpers ──
  get totalUnread(): number {
    return this.conversations.reduce((acc, c) => acc + this.getUnreadForMe(c), 0);
  }

  isPeerMedecin(conv: any): boolean {
    return conv?.conversationType === 'PEER_MEDECIN';
  }

  getUnreadForMe(conv: any): number {
    if (!conv) return 0;
    return this.userId === conv.patientId ? (conv.unreadForPatient || 0) : (conv.unreadForMedecin || 0);
  }

  getPartnerName(conv: any): string {
    if (!conv) return '';
    const partnerIsSlot2 = this.userId === conv.patientId;
    const raw = (partnerIsSlot2 ? conv.medecinNom : conv.patientNom) || (this.role === 'PATIENT' || this.isPeerMedecin(conv) ? 'Médecin' : 'Patient');
    const clean = raw.replace(/^Dr\.\s*/i, '').trim();
    return (this.role === 'PATIENT' || this.isPeerMedecin(conv)) ? `Dr. ${clean}` : clean;
  }

  getPartnerSubtitle(conv: any): string {
    if (!conv) return '';
    if (this.isPeerMedecin(conv)) {
      const partnerIsSlot2 = this.userId === conv.patientId;
      const spec = partnerIsSlot2 ? conv.medecinSpecialite : conv.patientSpecialite;
      return `Confrère · ${spec || 'Médecine Générale'}`;
    }
    return this.role === 'PATIENT'
      ? (conv.medecinSpecialite || 'Médecine Générale')
      : 'Patient SmartHealthcare';
  }

  getInitials(name: string): string {
    const clean = (name || 'U').replace(/^Dr\.\s*/i, '').trim();
    const parts = clean.split(/\s+/);
    return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('') || 'U';
  }

  get filteredConversations(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.conversations;
    return this.conversations.filter(c =>
      this.getPartnerName(c).toLowerCase().includes(q) ||
      this.getPartnerSubtitle(c).toLowerCase().includes(q)
    );
  }

  get activeDirectorySource(): any[] {
    if (this.role === 'MEDECIN' && this.directoryAudience === 'doctors') {
      return this.doctorDirectory;
    }
    return this.directoryUsers;
  }

  get availableSpecialties(): string[] {
    const set = new Set<string>();
    const src = this.role === 'MEDECIN' ? this.doctorDirectory : this.directoryUsers;
    for (const u of src) {
      if (u.specialite) set.add(u.specialite);
    }
    return Array.from(set).sort();
  }

  get filteredDirectory(): any[] {
    const q = this.searchQuery.trim().toLowerCase();
    const showingDoctors = this.role === 'PATIENT' || this.directoryAudience === 'doctors';
    return this.activeDirectorySource.filter(u => {
      const matchName = !q ||
        (u.nom || '').toLowerCase().includes(q) ||
        (u.specialite || '').toLowerCase().includes(q);
      const matchSpec = !showingDoctors || !this.selectedSpecialty || u.specialite === this.selectedSpecialty;
      return matchName && matchSpec;
    });
  }

  formatTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  formatListDate(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const today = new Date();
    if (d.toDateString() === today.toDateString()) {
      return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  }

  formatSize(bytes: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }

  private scrollToBottomSoon(): void {
    setTimeout(() => {
      const el = this.messagesViewport?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 60);
  }
}
