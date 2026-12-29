import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Subscription } from 'rxjs';
import { MessagingRealtimeService, InboxEvent } from './messaging-realtime.service';

export type CallStatus = 'IDLE' | 'OUTGOING' | 'INCOMING' | 'CONNECTING' | 'ACTIVE';
export type CallMode = 'VIDEO' | 'AUDIO';

export interface CallSessionState {
  status: CallStatus;
  callId: string | null;
  conversationId: string | null;
  mode: CallMode;
  direction: 'OUTGOING' | 'INCOMING';
  peerId: string;
  peerNom: string;
  peerRole: string;
  peerSpecialite: string;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  remoteMicEnabled: boolean;
  remoteCamEnabled: boolean;
  remoteScreenSharing: boolean;
  minimized: boolean;
  durationSeconds: number;
  statusNote: string;
  mediaWarning: string | null;
  endToast: { text: string; type: 'info' | 'warn' } | null;
}

const INITIAL_STATE: CallSessionState = {
  status: 'IDLE',
  callId: null,
  conversationId: null,
  mode: 'VIDEO',
  direction: 'OUTGOING',
  peerId: '',
  peerNom: '',
  peerRole: '',
  peerSpecialite: '',
  micEnabled: true,
  camEnabled: true,
  screenSharing: false,
  remoteMicEnabled: true,
  remoteCamEnabled: true,
  remoteScreenSharing: false,
  minimized: false,
  durationSeconds: 0,
  statusNote: '',
  mediaWarning: null,
  endToast: null
};

@Injectable({ providedIn: 'root' })
export class VideoCallService implements OnDestroy {
  readonly callState$ = new BehaviorSubject<CallSessionState>({ ...INITIAL_STATE });
  readonly localStream$ = new BehaviorSubject<MediaStream | null>(null);
  readonly remoteStream$ = new BehaviorSubject<MediaStream | null>(null);

  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionReady = false;

  private ringTimer: any = null;
  private timeoutTimer: any = null;
  private durationTimer: any = null;
  private toastTimer: any = null;
  private audioCtx: AudioContext | null = null;
  private inboxSub: Subscription | null = null;

  private localUserId = '';
  private localRole = '';

  constructor(private messaging: MessagingRealtimeService) {
    this.inboxSub = this.messaging.inboxEvents$.subscribe(ev => {
      if (ev.event === 'CALL_SIGNAL') {
        this.handleSignal(ev);
      } else if (ev.event === 'ACCOUNT_BANNED') {
        this.forceReset();
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this.handleBeforeUnload);
    }
  }

  initSessionContext(userId: string, role: string): void {
    this.localUserId = userId || '';
    this.localRole = role || '';
  }

  get current(): CallSessionState {
    return this.callState$.value;
  }

  private patch(partial: Partial<CallSessionState>): void {
    this.callState$.next({ ...this.callState$.value, ...partial });
  }

  private showEndToast(text: string, type: 'info' | 'warn' = 'info'): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.patch({ endToast: { text, type } });
    this.toastTimer = setTimeout(() => {
      this.patch({ endToast: null });
    }, 4500);
  }

  /**
   * Starts an outgoing call directly with a known conversation, or resolves/opens
   * the conversation first when triggered from a doctor card or patient dossier.
   */
  startCallWithPartner(partner: {
    partnerId: string;
    partnerNom: string;
    partnerRole?: string;
    partnerSpecialite?: string;
    conversationId?: string;
  }, mode: CallMode = 'VIDEO'): void {
    if (this.current.status !== 'IDLE') {
      this.showEndToast('Un appel est déjà en cours.', 'warn');
      return;
    }

    if (partner.conversationId) {
      this.launchOutgoingCall({
        conversationId: partner.conversationId,
        peerId: partner.partnerId,
        peerNom: partner.partnerNom,
        peerRole: partner.partnerRole || (this.localRole === 'PATIENT' ? 'MEDECIN' : 'PATIENT'),
        peerSpecialite: partner.partnerSpecialite || ''
      }, mode);
      return;
    }

    const patientId = this.localRole === 'PATIENT' ? this.localUserId : partner.partnerId;
    const medecinId = this.localRole === 'PATIENT' ? partner.partnerId : this.localUserId;
    if (!patientId || !medecinId) return;

    this.messaging.openConversation(patientId, medecinId).subscribe({
      next: conv => {
        this.launchOutgoingCall({
          conversationId: conv.id,
          peerId: partner.partnerId,
          peerNom: partner.partnerNom || (this.localRole === 'PATIENT' ? conv.medecinNom : conv.patientNom),
          peerRole: partner.partnerRole || (this.localRole === 'PATIENT' ? 'MEDECIN' : 'PATIENT'),
          peerSpecialite: partner.partnerSpecialite || conv.medecinSpecialite || ''
        }, mode);
      },
      error: err => {
        this.showEndToast(err?.error?.message || 'Impossible d\'initier cet appel.', 'warn');
      }
    });
  }

  private async launchOutgoingCall(info: {
    conversationId: string;
    peerId: string;
    peerNom: string;
    peerRole: string;
    peerSpecialite: string;
  }, mode: CallMode): Promise<void> {
    const callId = this.generateCallId();
    this.patch({
      status: 'OUTGOING',
      callId,
      conversationId: info.conversationId,
      mode,
      direction: 'OUTGOING',
      peerId: info.peerId,
      peerNom: info.peerNom,
      peerRole: info.peerRole,
      peerSpecialite: info.peerSpecialite,
      micEnabled: true,
      camEnabled: mode === 'VIDEO',
      screenSharing: false,
      remoteMicEnabled: true,
      remoteCamEnabled: mode === 'VIDEO',
      remoteScreenSharing: false,
      minimized: false,
      durationSeconds: 0,
      statusNote: 'Appel en cours...',
      mediaWarning: null
    });

    await this.acquireLocalMedia(mode);

    if (this.current.callId !== callId || this.current.status === 'IDLE') return;

    this.messaging.sendCallSignal({
      signalType: 'CALL_INVITE',
      conversationId: info.conversationId,
      callId,
      callMode: mode,
      micEnabled: this.current.micEnabled,
      camEnabled: this.current.camEnabled
    });

    this.startRingSound('OUTGOING');
    this.timeoutTimer = setTimeout(() => {
      if (this.current.callId === callId && this.current.status === 'OUTGOING') {
        this.messaging.sendCallSignal({
          signalType: 'CALL_CANCEL',
          conversationId: info.conversationId,
          callId,
          callMode: mode,
          reason: 'NO_ANSWER'
        });
        this.messaging.logCallEvent(info.conversationId, mode, 'MISSED', 0).subscribe({ error: () => {} });
        this.teardownCall();
        this.showEndToast('Aucune réponse de ' + this.formatDisplayName(info.peerNom, info.peerRole) + '.', 'warn');
      }
    }, 45000);
  }

  async acceptIncomingCall(overrideMode?: CallMode): Promise<void> {
    const st = this.current;
    if (st.status !== 'INCOMING' || !st.callId || !st.conversationId) return;

    this.stopSounds();
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }

    const effectiveMode = overrideMode || st.mode;
    const callId = st.callId;
    const convId = st.conversationId;

    this.patch({
      status: 'CONNECTING',
      mode: effectiveMode,
      camEnabled: effectiveMode === 'VIDEO',
      statusNote: 'Connexion vidéo sécurisée...'
    });

    await this.acquireLocalMedia(effectiveMode);
    if (this.current.callId !== callId || this.current.status === 'IDLE') return;

    this.createPeerConnection(convId, callId, effectiveMode);

    this.messaging.sendCallSignal({
      signalType: 'CALL_ACCEPT',
      conversationId: convId,
      callId,
      callMode: effectiveMode,
      micEnabled: this.current.micEnabled,
      camEnabled: this.current.camEnabled
    });
  }

  declineIncomingCall(): void {
    const st = this.current;
    if (st.status !== 'INCOMING' || !st.callId || !st.conversationId) return;

    this.messaging.sendCallSignal({
      signalType: 'CALL_REJECT',
      conversationId: st.conversationId,
      callId: st.callId,
      callMode: st.mode
    });
    this.messaging.logCallEvent(st.conversationId, st.mode, 'DECLINED', 0).subscribe({ error: () => {} });
    this.teardownCall();
  }

  hangUp(): void {
    const st = this.current;
    if (st.status === 'IDLE' || !st.callId || !st.conversationId) {
      this.teardownCall();
      return;
    }

    const dur = st.durationSeconds;
    const convId = st.conversationId;
    const mode = st.mode;

    if (st.status === 'OUTGOING') {
      this.messaging.sendCallSignal({
        signalType: 'CALL_CANCEL',
        conversationId: convId,
        callId: st.callId,
        callMode: mode,
        reason: 'CANCELLED'
      });
      this.messaging.logCallEvent(convId, mode, 'CANCELLED', 0).subscribe({ error: () => {} });
      this.teardownCall();
      this.showEndToast('Appel annulé.', 'info');
      return;
    }

    if (st.status === 'INCOMING') {
      this.declineIncomingCall();
      return;
    }

    this.messaging.sendCallSignal({
      signalType: 'CALL_ENDED',
      conversationId: convId,
      callId: st.callId,
      callMode: mode
    });
    this.messaging.logCallEvent(convId, mode, 'COMPLETED', dur).subscribe({ error: () => {} });
    this.teardownCall();
    this.showEndToast(`Appel terminé · ${this.formatTimer(dur)}`, 'info');
  }

  toggleMic(): void {
    const next = !this.current.micEnabled;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(t => {
        t.enabled = next;
      });
    }
    this.patch({ micEnabled: next });
    this.sendMediaState();
  }

  async toggleCamera(): Promise<void> {
    const st = this.current;
    const next = !st.camEnabled;

    if (this.localStream) {
      const videoTracks = this.localStream.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach(t => {
          t.enabled = next;
        });
        this.patch({ camEnabled: next });
        this.sendMediaState();
        return;
      }
    }

    // If user joined without camera track initially and wants to enable video live
    if (next && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const camTrack = camStream.getVideoTracks()[0];
        if (camTrack) {
          if (!this.localStream) {
            this.localStream = new MediaStream();
          }
          this.localStream.addTrack(camTrack);
          this.localStream$.next(new MediaStream(this.localStream.getTracks()));

          if (this.peerConnection) {
            const sender = this.peerConnection.getSenders().find(s => s.track?.kind === 'video');
            if (sender) {
              await sender.replaceTrack(camTrack);
            } else {
              this.peerConnection.addTrack(camTrack, this.localStream);
              await this.renegotiateOffer();
            }
          }
          this.patch({ camEnabled: true, mediaWarning: null });
          this.sendMediaState();
        }
      } catch {
        this.patch({
          camEnabled: false,
          mediaWarning: 'Caméra introuvable ou bloquée par le navigateur.'
        });
      }
    } else {
      this.patch({ camEnabled: false });
      this.sendMediaState();
    }
  }

  async toggleScreenShare(): Promise<void> {
    const st = this.current;
    if (st.screenSharing) {
      await this.stopScreenShare();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      this.patch({ mediaWarning: 'Le partage d\'écran nécessite HTTPS ou localhost.' });
      return;
    }

    try {
      const ds = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const screenTrack = ds.getVideoTracks()[0];
      if (!screenTrack) return;

      this.screenStream = ds;
      screenTrack.onended = () => {
        this.stopScreenShare();
      };

      if (this.peerConnection) {
        const videoSender = this.peerConnection.getSenders().find(s => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(screenTrack);
        } else {
          this.peerConnection.addTrack(screenTrack, ds);
          await this.renegotiateOffer();
        }
      }

      const combined = new MediaStream([
        ...(this.localStream ? this.localStream.getAudioTracks() : []),
        screenTrack
      ]);
      this.localStream$.next(combined);
      this.patch({ screenSharing: true, camEnabled: true });
      this.sendMediaState();
    } catch {
      // User dismissed browser picker
    }
  }

  private async stopScreenShare(): Promise<void> {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach(t => t.stop());
      this.screenStream = null;
    }

    const camTrack = this.localStream?.getVideoTracks()?.[0] || null;
    if (this.peerConnection) {
      const videoSender = this.peerConnection.getSenders().find(s => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(camTrack);
      }
    }

    this.localStream$.next(this.localStream ? new MediaStream(this.localStream.getTracks()) : null);
    this.patch({
      screenSharing: false,
      camEnabled: Boolean(camTrack && camTrack.enabled)
    });
    this.sendMediaState();
  }

  setMinimized(minimized: boolean): void {
    this.patch({ minimized });
  }

  private sendMediaState(): void {
    const st = this.current;
    if (!st.callId || !st.conversationId) return;
    this.messaging.sendCallSignal({
      signalType: 'MEDIA_STATE',
      conversationId: st.conversationId,
      callId: st.callId,
      micEnabled: st.micEnabled,
      camEnabled: st.camEnabled,
      screenSharing: st.screenSharing
    });
  }

  // ── Incoming STOMP Signal Dispatcher ──
  private async handleSignal(ev: InboxEvent): Promise<void> {
    if (!ev.signalType || !ev.callId || !ev.conversationId) return;
    const st = this.current;

    switch (ev.signalType) {
      case 'CALL_INVITE': {
        if (st.status !== 'IDLE') {
          this.messaging.sendCallSignal({
            signalType: 'CALL_BUSY',
            conversationId: ev.conversationId,
            callId: ev.callId
          });
          return;
        }

        const callId = ev.callId;
        const mode: CallMode = ev.callMode === 'AUDIO' ? 'AUDIO' : 'VIDEO';
        this.patch({
          status: 'INCOMING',
          callId,
          conversationId: ev.conversationId,
          mode,
          direction: 'INCOMING',
          peerId: ev.fromUserId || '',
          peerNom: ev.fromNom || 'Utilisateur',
          peerRole: ev.fromRole || '',
          peerSpecialite: ev.fromSpecialite || '',
          micEnabled: true,
          camEnabled: mode === 'VIDEO',
          screenSharing: false,
          remoteMicEnabled: ev.micEnabled !== false,
          remoteCamEnabled: ev.camEnabled !== false,
          remoteScreenSharing: false,
          minimized: false,
          durationSeconds: 0,
          statusNote: mode === 'VIDEO' ? 'Appel vidéo entrant...' : 'Appel audio entrant...',
          mediaWarning: null
        });

        this.messaging.sendCallSignal({
          signalType: 'CALL_RINGING',
          conversationId: ev.conversationId,
          callId,
          callMode: mode
        });

        this.startRingSound('INCOMING');
        this.timeoutTimer = setTimeout(() => {
          if (this.current.callId === callId && this.current.status === 'INCOMING') {
            this.teardownCall();
            this.showEndToast('Appel manqué de ' + this.formatDisplayName(ev.fromNom || '', ev.fromRole || ''), 'warn');
          }
        }, 46000);
        break;
      }

      case 'CALL_RINGING': {
        if (st.callId === ev.callId && st.status === 'OUTGOING') {
          this.patch({ statusNote: 'Sonnerie chez le destinataire...' });
        }
        break;
      }

      case 'CALL_ACCEPT': {
        if (st.callId !== ev.callId || st.status !== 'OUTGOING') return;
        this.stopSounds();
        if (this.timeoutTimer) {
          clearTimeout(this.timeoutTimer);
          this.timeoutTimer = null;
        }
        this.patch({
          status: 'CONNECTING',
          statusNote: 'Établissement du flux vidéo...',
          remoteMicEnabled: ev.micEnabled !== false,
          remoteCamEnabled: ev.camEnabled !== false
        });
        this.createPeerConnection(ev.conversationId, ev.callId, st.mode);
        await this.createAndSendOffer(ev.conversationId, ev.callId, st.mode);
        break;
      }

      case 'WEBRTC_OFFER': {
        if (st.callId !== ev.callId || !ev.sdp) return;
        if (!this.peerConnection) {
          this.createPeerConnection(ev.conversationId, ev.callId, st.mode);
        }
        const pc = this.peerConnection!;
        await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
        this.remoteDescriptionReady = true;
        await this.flushPendingIce();

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.messaging.sendCallSignal({
          signalType: 'WEBRTC_ANSWER',
          conversationId: ev.conversationId,
          callId: ev.callId,
          sdp: answer
        });
        this.markCallActive();
        break;
      }

      case 'WEBRTC_ANSWER': {
        if (st.callId !== ev.callId || !ev.sdp || !this.peerConnection) return;
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(ev.sdp));
        this.remoteDescriptionReady = true;
        await this.flushPendingIce();
        this.markCallActive();
        break;
      }

      case 'WEBRTC_ICE': {
        if (st.callId !== ev.callId || !ev.candidate) return;
        if (this.peerConnection && this.remoteDescriptionReady) {
          try {
            await this.peerConnection.addIceCandidate(new RTCIceCandidate(ev.candidate));
          } catch {}
        } else {
          this.pendingIceCandidates.push(ev.candidate);
        }
        break;
      }

      case 'MEDIA_STATE': {
        if (st.callId !== ev.callId) return;
        this.patch({
          remoteMicEnabled: ev.micEnabled !== undefined ? ev.micEnabled : st.remoteMicEnabled,
          remoteCamEnabled: ev.camEnabled !== undefined ? ev.camEnabled : st.remoteCamEnabled,
          remoteScreenSharing: ev.screenSharing !== undefined ? ev.screenSharing : st.remoteScreenSharing
        });
        break;
      }

      case 'CALL_REJECT': {
        if (st.callId !== ev.callId) return;
        const name = this.formatDisplayName(st.peerNom, st.peerRole);
        this.teardownCall();
        this.showEndToast(`${name} a refusé l'appel.`, 'warn');
        break;
      }

      case 'CALL_BUSY': {
        if (st.callId !== ev.callId) return;
        const name = this.formatDisplayName(st.peerNom, st.peerRole);
        this.teardownCall();
        this.showEndToast(`${name} est déjà en communication.`, 'warn');
        break;
      }

      case 'CALL_CANCEL': {
        if (st.callId !== ev.callId) return;
        const name = this.formatDisplayName(st.peerNom, st.peerRole);
        this.teardownCall();
        this.showEndToast(`Appel manqué de ${name}.`, 'info');
        break;
      }

      case 'CALL_ENDED': {
        if (st.callId !== ev.callId) return;
        const dur = st.durationSeconds;
        this.teardownCall();
        this.showEndToast(`Fin de l'appel · ${this.formatTimer(dur)}`, 'info');
        break;
      }
    }
  }

  private async acquireLocalMedia(mode: CallMode): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.patch({
        micEnabled: false,
        camEnabled: false,
        mediaWarning: 'Caméra/micro indisponibles sur HTTP LAN (utilisez localhost ou HTTPS pour la capture locale).'
      });
      return;
    }

    const expectedCallId = this.current.callId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'VIDEO' ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false
      });
      if (this.current.status === 'IDLE' || this.current.callId !== expectedCallId) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      this.localStream = stream;
      this.localStream$.next(stream);
      this.patch({
        micEnabled: stream.getAudioTracks().length > 0,
        camEnabled: mode === 'VIDEO' && stream.getVideoTracks().length > 0
      });
    } catch {
      if (mode === 'VIDEO') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          this.localStream = audioOnly;
          this.localStream$.next(audioOnly);
          this.patch({
            micEnabled: true,
            camEnabled: false,
            mediaWarning: 'Caméra indisponible — bascule automatique en audio.'
          });
          return;
        } catch {}
      }
      this.patch({
        micEnabled: false,
        camEnabled: false,
        mediaWarning: 'Micro et caméra inaccessibles (mode réception uniquement).'
      });
    }
  }

  private createPeerConnection(conversationId: string, callId: string, mode: CallMode): void {
    if (this.peerConnection) {
      try { this.peerConnection.close(); } catch {}
    }
    this.pendingIceCandidates = [];
    this.remoteDescriptionReady = false;
    this.remoteStream = new MediaStream();
    this.remoteStream$.next(this.remoteStream);

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }
      ]
    });

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }

    // Ensure receive transceivers exist even if local device has no mic or cam
    if (!this.localStream || this.localStream.getAudioTracks().length === 0) {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    if (mode === 'VIDEO' && (!this.localStream || this.localStream.getVideoTracks().length === 0)) {
      pc.addTransceiver('video', { direction: 'recvonly' });
    }

    pc.ontrack = (event: RTCTrackEvent) => {
      if (!this.remoteStream) {
        this.remoteStream = new MediaStream();
      }
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach(t => {
          if (!this.remoteStream!.getTracks().some(existing => existing.id === t.id)) {
            this.remoteStream!.addTrack(t);
          }
        });
      } else if (event.track) {
        if (!this.remoteStream.getTracks().some(existing => existing.id === event.track.id)) {
          this.remoteStream.addTrack(event.track);
        }
      }
      this.remoteStream$.next(new MediaStream(this.remoteStream.getTracks()));
    };

    pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (event.candidate) {
        this.messaging.sendCallSignal({
          signalType: 'WEBRTC_ICE',
          conversationId,
          callId,
          candidate: event.candidate.toJSON()
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        this.markCallActive();
      } else if (pc.connectionState === 'failed') {
        this.patch({ statusNote: 'Reconnexion réseau en cours...' });
      }
    };

    this.peerConnection = pc;
  }

  private async createAndSendOffer(conversationId: string, callId: string, mode: CallMode): Promise<void> {
    if (!this.peerConnection) return;
    const offer = await this.peerConnection.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: mode === 'VIDEO'
    });
    await this.peerConnection.setLocalDescription(offer);
    this.messaging.sendCallSignal({
      signalType: 'WEBRTC_OFFER',
      conversationId,
      callId,
      callMode: mode,
      sdp: offer
    });
  }

  private async renegotiateOffer(): Promise<void> {
    const st = this.current;
    if (!this.peerConnection || !st.conversationId || !st.callId) return;
    await this.createAndSendOffer(st.conversationId, st.callId, st.mode);
  }

  private async flushPendingIce(): Promise<void> {
    if (!this.peerConnection) return;
    while (this.pendingIceCandidates.length > 0) {
      const cand = this.pendingIceCandidates.shift()!;
      try {
        await this.peerConnection.addIceCandidate(new RTCIceCandidate(cand));
      } catch {}
    }
  }

  private markCallActive(): void {
    if (this.current.status === 'ACTIVE') return;
    this.patch({
      status: 'ACTIVE',
      statusNote: 'Communication chiffrée active'
    });
    if (!this.durationTimer) {
      this.durationTimer = setInterval(() => {
        if (this.current.status === 'ACTIVE') {
          this.patch({ durationSeconds: this.current.durationSeconds + 1 });
        }
      }, 1000);
    }
  }

  // ── Web Audio Messenger Ringtone Generator ──
  private startRingSound(kind: 'INCOMING' | 'OUTGOING'): void {
    this.stopSounds();
    if (typeof window === 'undefined') return;

    const playCycle = () => {
      try {
        const AudioCtor = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtor) return;
        if (!this.audioCtx) {
          this.audioCtx = new AudioCtor();
        }
        if (this.audioCtx!.state === 'suspended') {
          this.audioCtx!.resume().catch(() => {});
        }
        const ctx = this.audioCtx!;
        const now = ctx.currentTime;

        if (kind === 'INCOMING') {
          // Harmonic 3-note Messenger chime
          const notes = [523.25, 659.25, 783.99];
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.13);
            gain.gain.setValueAtTime(0.0001, now + idx * 0.13);
            gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.13 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.38);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.13);
            osc.stop(now + idx * 0.13 + 0.4);
          });
        } else {
          // Soft clinical ringback tone
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.55);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.75);
        }
      } catch {}
    };

    playCycle();
    this.ringTimer = setInterval(playCycle, 2600);
  }

  private stopSounds(): void {
    if (this.ringTimer) {
      clearInterval(this.ringTimer);
      this.ringTimer = null;
    }
  }

  private teardownCall(): void {
    this.stopSounds();
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
    if (this.durationTimer) {
      clearInterval(this.durationTimer);
      this.durationTimer = null;
    }
    if (this.peerConnection) {
      try { this.peerConnection.close(); } catch {}
      this.peerConnection = null;
    }
    if (this.screenStream) {
      this.screenStream.getTracks().forEach(t => t.stop());
      this.screenStream = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
    }
    this.remoteStream = null;
    this.localStream$.next(null);
    this.remoteStream$.next(null);
    this.pendingIceCandidates = [];
    this.remoteDescriptionReady = false;

    const currentToast = this.callState$.value.endToast;
    this.callState$.next({ ...INITIAL_STATE, endToast: currentToast });
  }

  forceReset(): void {
    this.teardownCall();
  }

  formatTimer(totalSeconds: number): string {
    const mins = Math.floor((totalSeconds || 0) / 60);
    const secs = (totalSeconds || 0) % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  formatDisplayName(nom: string, role?: string): string {
    const clean = (nom || 'Contact').replace(/^Dr\.\s*/i, '').trim();
    return role === 'MEDECIN' ? `Dr. ${clean}` : clean;
  }

  private generateCallId(): string {
    return 'call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
  }

  private handleBeforeUnload = (): void => {
    const st = this.current;
    if (st.status !== 'IDLE' && st.callId && st.conversationId) {
      this.messaging.sendCallSignal({
        signalType: st.status === 'OUTGOING' ? 'CALL_CANCEL' : 'CALL_ENDED',
        conversationId: st.conversationId,
        callId: st.callId,
        callMode: st.mode
      });
    }
  };

  ngOnDestroy(): void {
    if (this.inboxSub) this.inboxSub.unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.handleBeforeUnload);
    }
    this.teardownCall();
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch {}
      this.audioCtx = null;
    }
  }
}
