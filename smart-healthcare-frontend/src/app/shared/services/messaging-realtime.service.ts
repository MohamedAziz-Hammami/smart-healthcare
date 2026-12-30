import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ChatThreadEvent {
  event: 'NEW_MESSAGE' | 'MESSAGES_READ';
  conversationId?: string;
  message?: any;
  conversation?: any;
  readerId?: string;
}

export interface InboxEvent {
  event: 'INBOX_UPDATE' | 'ACCOUNT_BANNED' | 'CALL_SIGNAL' | 'MEDICATION_REMINDER' | 'RENEWAL_REQUEST' | 'DOSSIER_LIVRE';
  conversationId?: string;
  senderNom?: string;
  fromMedecinNom?: string;
  dossierId?: string;
  preview?: string;
  reason?: string;
  titre?: string;
  message?: string;
  slot?: string;
  prescriptionId?: string;
  emailId?: string;
  subject?: string;
  deliveryStatus?: string;
  renewalId?: string;
  patientNom?: string;
  signalType?: string;
  callId?: string;
  callMode?: 'VIDEO' | 'AUDIO';
  fromUserId?: string;
  fromNom?: string;
  fromRole?: string;
  fromSpecialite?: string;
  targetUserId?: string;
  sdp?: any;
  candidate?: any;
  micEnabled?: boolean;
  camEnabled?: boolean;
  screenSharing?: boolean;
}

@Injectable({ providedIn: 'root' })
export class MessagingRealtimeService implements OnDestroy {
  private client: Client | null = null;
  private connectedToken: string | null = null;

  private activeInboxSub: StompSubscription | null = null;
  private activeThreadSub: StompSubscription | null = null;
  private activeAdminSub: StompSubscription | null = null;

  private subscribedUserId: string | null = null;
  private subscribedConvId: string | null = null;
  private subscribeAdmin = false;

  readonly inboxEvents$ = new Subject<InboxEvent>();
  readonly threadEvents$ = new Subject<ChatThreadEvent>();
  readonly adminReportEvents$ = new Subject<any>();
  readonly connectionState$ = new Subject<boolean>();

  private isConnected = false;

  constructor(private http: HttpClient) {}

  get connected(): boolean {
    return this.isConnected;
  }

  private getWsUrl(): string {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'localhost';
    const proto =
      typeof window !== 'undefined' && window.location?.protocol === 'https:'
        ? 'wss'
        : 'ws';
    return `${proto}://${host}:8081/ws`;
  }

  ensureConnected(userId?: string, isAdmin = false): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    const rawUser = localStorage.getItem('user');
    const token = localStorage.getItem('token') || (rawUser ? JSON.parse(rawUser)?.token : null);
    if (!token) return;

    if (userId) this.subscribedUserId = userId;
    if (isAdmin) this.subscribeAdmin = true;

    if (this.client && this.connectedToken === token) {
      if (this.isConnected) {
        this.resubscribeChannels();
      }
      return;
    }

    this.disconnect();
    this.connectedToken = token;

    this.client = new Client({
      brokerURL: this.getWsUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`
      },
      reconnectDelay: 3500,
      heartbeatIncoming: 15000,
      heartbeatOutgoing: 15000,
      onConnect: () => {
        this.isConnected = true;
        this.connectionState$.next(true);
        this.resubscribeChannels();
      },
      onDisconnect: () => {
        this.isConnected = false;
        this.connectionState$.next(false);
      },
      onWebSocketClose: () => {
        this.isConnected = false;
        this.connectionState$.next(false);
      }
    });

    this.client.activate();
  }

  watchConversation(conversationId: string | null): void {
    this.subscribedConvId = conversationId;
    if (this.activeThreadSub) {
      this.activeThreadSub.unsubscribe();
      this.activeThreadSub = null;
    }
    if (conversationId && this.client && this.isConnected) {
      this.activeThreadSub = this.client.subscribe(
        `/topic/chat.${conversationId}`,
        (frame: IMessage) => {
          try {
            const payload = JSON.parse(frame.body);
            this.threadEvents$.next(payload);
          } catch {}
        }
      );
    }
  }

  private resubscribeChannels(): void {
    if (!this.client || !this.isConnected) return;

    if (this.activeInboxSub) {
      this.activeInboxSub.unsubscribe();
      this.activeInboxSub = null;
    }
    if (this.subscribedUserId) {
      this.activeInboxSub = this.client.subscribe(
        `/topic/user.${this.subscribedUserId}.inbox`,
        (frame: IMessage) => {
          try {
            const payload = JSON.parse(frame.body);
            this.inboxEvents$.next(payload);
          } catch {}
        }
      );
    }

    if (this.activeAdminSub) {
      this.activeAdminSub.unsubscribe();
      this.activeAdminSub = null;
    }
    if (this.subscribeAdmin) {
      this.activeAdminSub = this.client.subscribe(
        '/topic/admin.reports',
        (frame: IMessage) => {
          try {
            this.adminReportEvents$.next(JSON.parse(frame.body));
          } catch {}
        }
      );
    }

    if (this.subscribedConvId) {
      this.watchConversation(this.subscribedConvId);
    }
  }

  disconnect(): void {
    this.isConnected = false;
    this.activeInboxSub = null;
    this.activeThreadSub = null;
    this.activeAdminSub = null;
    this.connectedToken = null;
    if (this.client) {
      try {
        this.client.deactivate();
      } catch {}
      this.client = null;
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  // ── REST API Helpers ──
  getAvailableDoctors(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/api/chat/doctors`);
  }

  getAvailablePatients(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/api/chat/patients`);
  }

  listConversations(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/api/chat/conversations`);
  }

  openConversation(patientId: string, medecinId: string): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/api/chat/conversations/open`, {
      patientId,
      medecinId
    });
  }

  openConversationWithPartner(partnerId: string): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/api/chat/conversations/open`, {
      partnerId
    });
  }

  getMessages(conversationId: string): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/api/chat/conversations/${conversationId}/messages`);
  }

  uploadAttachment(conversationId: string, file: File): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<any>(
      `${environment.apiUrl}/api/chat/conversations/${conversationId}/attachments`,
      fd
    );
  }

  sendMessage(conversationId: string, content: string, attachmentId?: string | null): Observable<any> {
    return this.http.post<any>(
      `${environment.apiUrl}/api/chat/conversations/${conversationId}/messages`,
      { content, attachmentId: attachmentId || null }
    );
  }

  fetchAttachmentBlob(attachmentId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl}/api/chat/attachments/${attachmentId}`, {
      responseType: 'blob'
    });
  }

  reportConversation(conversationId: string, reason: string, details: string): Observable<any> {
    return this.http.post<any>(
      `${environment.apiUrl}/api/chat/conversations/${conversationId}/report`,
      { reason, details }
    );
  }

  sendCallSignal(payload: Record<string, any>): void {
    if (this.client && this.isConnected) {
      try {
        this.client.publish({
          destination: '/app/call.signal',
          body: JSON.stringify(payload)
        });
        return;
      } catch {}
    }
    this.http.post(`${environment.apiUrl}/api/chat/calls/signal`, payload).subscribe({ error: () => {} });
  }

  logCallEvent(
    conversationId: string,
    callMode: 'VIDEO' | 'AUDIO',
    callStatus: 'COMPLETED' | 'MISSED' | 'DECLINED' | 'CANCELLED',
    durationSeconds = 0
  ): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/api/chat/calls/log`, {
      conversationId,
      callMode,
      callStatus,
      durationSeconds
    });
  }
}
