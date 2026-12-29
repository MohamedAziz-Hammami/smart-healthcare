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
  facingMode: 'user' | 'environment';
  remoteMicEnabled: boolean;
  remoteCamEnabled: boolean;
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
  facingMode: 'user',
  remoteMicEnabled: true,
  remoteCamEnabled: true,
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
    this.toastTimer = setTimeout(() => this.patch({ endToast: null }), 4000);
  }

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
      error: err => this.showEndToast(err?.error?.message || "Impossible d'initier cet appel.", 'warn')
    });
  }

  private async launchOutgoingCall(info: {
    conversationId: string;
    peerId: string;
    peerNom: string;
    peerRole: string;
    peerSpecialite: string;
  }, mode: CallMode): Promise<void> {
    const callId = 'call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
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
      facingMode: 'user',
      remoteMicEnabled: true,
      remoteCamEnabled: mode === 'VIDEO',
      minimized: false,
      durationSeconds: 0,
      statusNote: 'Appel en cours...',
      mediaWarning: null
    });

    await this.acquireLocalMedia(mode, 'user');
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
        this.showEndToast('Aucune réponse de ' + this.formatDisplayName(info.peerNom, info.peerRole), 'warn');
      }
    }, 45000);
  }

  async acceptIncomingCall(overrideMode?: CallMode): Promise<void> {
    const st = this.current;
    if (st.status !== 'INCOMING' || !st.callId || !st.conversationId) return;
    this.stopSounds();
    if (this.timeoutTimer) { clearTimeout(this.timeoutTimer); this.timeoutTimer = null; }

    const effectiveMode = overrideMode || st.mode;
    const callId = st.callId;
    const convId = st.conversationId;

    this.patch({
      status: 'CONNECTING',
      mode: effectiveMode,
      camEnabled: effectiveMode === 'VIDEO',
      statusNote: 'Connexion vidéo chiffrée...'
    });

    await this.acquireLocalMedia(effectiveMode, st.facingMode);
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
    this.messaging.sendCallSignal({ signalType: 'CALL_REJECT', conversationId: st.conversationId, callId: st.callId, callMode: st.mode });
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
      this.messaging.sendCallSignal({ signalType: 'CALL_CANCEL', conversationId: convId, callId: st.callId, callMode: mode, reason: 'CANCELLED' });
      this.messaging.logCallEvent(convId, mode, 'CANCELLED', 0).subscribe({ error: () => {} });
      this.teardownCall();
      this.showEndToast('Appel annulé.', 'info');
      return;
    }
    if (st.status === 'INCOMING') {
      this.declineIncomingCall();
      return;
    }
    this.messaging.sendCallSignal({ signalType: 'CALL_ENDED', conversationId: convId, callId: st.callId, callMode: mode });
    this.messaging.logCallEvent(convId, mode, 'COMPLETED', dur).subscribe({ error: () => {} });
    this.teardownCall();
    this.showEndToast(`Appel terminé · ${this.formatTimer(dur)}`, 'info');
  }

  toggleMic(): void {
    const next = !this.current.micEnabled;
    this.localStream?.getAudioTracks().forEach(t => { t.enabled = next; });
    this.patch({ micEnabled: next });
    this.sendMediaState();
  }

  async toggleCamera(): Promise<void> {
    const st = this.current;
    const next = !st.camEnabled;
    if (this.localStream?.getVideoTracks().length) {
      this.localStream.getVideoTracks().forEach(t => { t.enabled = next; });
      this.patch({ camEnabled: next });
      this.sendMediaState();
      return;
    }
    if (next && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: st.facingMode } });
        const camTrack = camStream.getVideoTracks()[0];
        if (camTrack) {
          if (!this.localStream) this.localStream = new MediaStream();
          this.localStream.addTrack(camTrack);
          this.localStream$.next(new MediaStream(this.localStream.getTracks()));
          if (this.peerConnection) {
            const sender = this.peerConnection.getSenders().find(s => s.track?.kind === 'video');
            if (sender) await sender.replaceTrack(camTrack);
            else {
              this.peerConnection.addTrack(camTrack, this.localStream);
              await this.renegotiateOffer();
            }
          }
          this.patch({ camEnabled: true, mediaWarning: null });
          this.sendMediaState();
        }
      } catch {
        this.patch({ camEnabled: false, mediaWarning: 'Caméra indisponible.' });
      }
    }
  }

  async flipCamera(): Promise<void> {
    if (!this.current.camEnabled || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = this.current.facingMode === 'user' ? 'environment' : 'user';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextFacing } });
      const newTrack = s.getVideoTracks()[0];
      if (!newTrack) return;
      this.localStream?.getVideoTracks().forEach(t => {
        t.stop();
        this.localStream?.removeTrack(t);
      });
      if (!this.localStream) this.localStream = new MediaStream();
      this.localStream.addTrack(newTrack);
      this.localStream$.next(new MediaStream(this.localStream.getTracks()));
      if (this.peerConnection) {
        const sender = this.peerConnection.getSenders().find(s2 => s2.track?.kind === 'video');
        if (sender) await sender.replaceTrack(newTrack);
      }
      this.patch({ facingMode: nextFacing });
    } catch {}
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
      screenSharing: false
    });
  }

  private async handleSignal(ev: InboxEvent): Promise<void> {
    if (!ev.signalType || !ev.callId || !ev.conversationId) return;
    const st = this.current;

    switch (ev.signalType) {
      case 'CALL_INVITE': {
        if (st.status !== 'IDLE') {
          this.messaging.sendCallSignal({ signalType: 'CALL_BUSY', conversationId: ev.conversationId, callId: ev.callId });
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
          facingMode: 'user',
          remoteMicEnabled: ev.micEnabled !== false,
          remoteCamEnabled: ev.camEnabled !== false,
          minimized: false,
          durationSeconds: 0,
          statusNote: mode === 'VIDEO' ? 'Appel vidéo entrant...' : 'Appel audio entrant...',
          mediaWarning: null
        });
        this.messaging.sendCallSignal({ signalType: 'CALL_RINGING', conversationId: ev.conversationId, callId, callMode: mode });
        this.startRingSound('INCOMING');
        this.timeoutTimer = setTimeout(() => {
          if (this.current.callId === callId && this.current.status === 'INCOMING') {
            this.teardownCall();
            this.showEndToast('Appel manqué de ' + this.formatDisplayName(ev.fromNom || '', ev.fromRole || ''), 'warn');
          }
        }, 46000);
        break;
      }
      case 'CALL_RINGING':
        if (st.callId === ev.callId && st.status === 'OUTGOING') this.patch({ statusNote: 'Sonnerie en cours...' });
        break;
      case 'CALL_ACCEPT': {
        if (st.callId !== ev.callId || st.status !== 'OUTGOING') return;
        this.stopSounds();
        if (this.timeoutTimer) { clearTimeout(this.timeoutTimer); this.timeoutTimer = null; }
        this.patch({ status: 'CONNECTING', statusNote: 'Établissement du flux...' });
        this.createPeerConnection(ev.conversationId, ev.callId, st.mode);
        await this.createAndSendOffer(ev.conversationId, ev.callId, st.mode);
        break;
      }
      case 'WEBRTC_OFFER': {
        if (st.callId !== ev.callId || !ev.sdp) return;
        if (!this.peerConnection) this.createPeerConnection(ev.conversationId, ev.callId, st.mode);
        const pc = this.peerConnection!;
        await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
        this.remoteDescriptionReady = true;
        await this.flushPendingIce();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.messaging.sendCallSignal({ signalType: 'WEBRTC_ANSWER', conversationId: ev.conversationId, callId: ev.callId, sdp: answer });
        this.markCallActive();
        break;
      }
      case 'WEBRTC_ANSWER':
        if (st.callId !== ev.callId || !ev.sdp || !this.peerConnection) return;
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(ev.sdp));
        this.remoteDescriptionReady = true;
        await this.flushPendingIce();
        this.markCallActive();
        break;
      case 'WEBRTC_ICE':
        if (st.callId !== ev.callId || !ev.candidate) return;
        if (this.peerConnection && this.remoteDescriptionReady) {
          try { await this.peerConnection.addIceCandidate(new RTCIceCandidate(ev.candidate)); } catch {}
        } else {
          this.pendingIceCandidates.push(ev.candidate);
        }
        break;
      case 'MEDIA_STATE':
        if (st.callId === ev.callId) {
          this.patch({
            remoteMicEnabled: ev.micEnabled ?? st.remoteMicEnabled,
            remoteCamEnabled: ev.camEnabled ?? st.remoteCamEnabled
          });
        }
        break;
      case 'CALL_REJECT':
        if (st.callId === ev.callId) {
          const name = this.formatDisplayName(st.peerNom, st.peerRole);
          this.teardownCall();
          this.showEndToast(`${name} a refusé l'appel.`, 'warn');
        }
        break;
      case 'CALL_BUSY':
        if (st.callId === ev.callId) {
          const name = this.formatDisplayName(st.peerNom, st.peerRole);
          this.teardownCall();
          this.showEndToast(`${name} est déjà en appel.`, 'warn');
        }
        break;
      case 'CALL_CANCEL':
        if (st.callId === ev.callId) {
          const name = this.formatDisplayName(st.peerNom, st.peerRole);
          this.teardownCall();
          this.showEndToast(`Appel manqué de ${name}.`, 'info');
        }
        break;
      case 'CALL_ENDED':
        if (st.callId === ev.callId) {
          const dur = st.durationSeconds;
          this.teardownCall();
          this.showEndToast(`Fin de l'appel · ${this.formatTimer(dur)}`, 'info');
        }
        break;
    }
  }

  private async acquireLocalMedia(mode: CallMode, facing: 'user' | 'environment'): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.patch({ micEnabled: false, camEnabled: false, mediaWarning: 'Capture média non autorisée sur ce contexte.' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'VIDEO' ? { facingMode: facing } : false
      });
      this.localStream = stream;
      this.localStream$.next(stream);
      this.patch({
        micEnabled: stream.getAudioTracks().length > 0,
        camEnabled: mode === 'VIDEO' && stream.getVideoTracks().length > 0
      });
    } catch {
      try {
        const audio = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.localStream = audio;
        this.localStream$.next(audio);
        this.patch({ micEnabled: true, camEnabled: false, mediaWarning: 'Mode audio actif (caméra indisponible).' });
      } catch {
        this.patch({ micEnabled: false, camEnabled: false, mediaWarning: 'Micro/caméra inaccessibles.' });
      }
    }
  }

  private createPeerConnection(conversationId: string, callId: string, mode: CallMode): void {
    if (this.peerConnection) { try { this.peerConnection.close(); } catch {} }
    this.pendingIceCandidates = [];
    this.remoteDescriptionReady = false;
    this.remoteStream = new MediaStream();
    this.remoteStream$.next(this.remoteStream);

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
    });

    if (this.localStream) {
      this.localStream.getTracks().forEach(t => pc.addTrack(t, this.localStream!));
    }
    if (!this.localStream || !this.localStream.getAudioTracks().length) pc.addTransceiver('audio', { direction: 'recvonly' });
    if (mode === 'VIDEO' && (!this.localStream || !this.localStream.getVideoTracks().length)) pc.addTransceiver('video', { direction: 'recvonly' });

    pc.ontrack = (event: RTCTrackEvent) => {
      if (!this.remoteStream) this.remoteStream = new MediaStream();
      const tracks = event.streams?.[0]?.getTracks() || (event.track ? [event.track] : []);
      tracks.forEach(t => {
        if (!this.remoteStream!.getTracks().some(e => e.id === t.id)) this.remoteStream!.addTrack(t);
      });
      this.remoteStream$.next(new MediaStream(this.remoteStream.getTracks()));
    };

    pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (event.candidate) {
        this.messaging.sendCallSignal({ signalType: 'WEBRTC_ICE', conversationId, callId, candidate: event.candidate.toJSON() });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') this.markCallActive();
    };

    this.peerConnection = pc;
  }

  private async createAndSendOffer(conversationId: string, callId: string, mode: CallMode): Promise<void> {
    if (!this.peerConnection) return;
    const offer = await this.peerConnection.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: mode === 'VIDEO' });
    await this.peerConnection.setLocalDescription(offer);
    this.messaging.sendCallSignal({ signalType: 'WEBRTC_OFFER', conversationId, callId, callMode: mode, sdp: offer });
  }

  private async renegotiateOffer(): Promise<void> {
    const st = this.current;
    if (this.peerConnection && st.conversationId && st.callId) {
      await this.createAndSendOffer(st.conversationId, st.callId, st.mode);
    }
  }

  private async flushPendingIce(): Promise<void> {
    if (!this.peerConnection) return;
    while (this.pendingIceCandidates.length > 0) {
      const c = this.pendingIceCandidates.shift()!;
      try { await this.peerConnection.addIceCandidate(new RTCIceCandidate(c)); } catch {}
    }
  }

  private markCallActive(): void {
    if (this.current.status === 'ACTIVE') return;
    this.patch({ status: 'ACTIVE', statusNote: 'Appel sécurisé en cours' });
    if (!this.durationTimer) {
      this.durationTimer = setInterval(() => {
        if (this.current.status === 'ACTIVE') this.patch({ durationSeconds: this.current.durationSeconds + 1 });
      }, 1000);
    }
  }

  private startRingSound(kind: 'INCOMING' | 'OUTGOING'): void {
    this.stopSounds();
    if (typeof window === 'undefined') return;
    const playCycle = () => {
      try {
        const AudioCtor = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtor) return;
        if (!this.audioCtx) this.audioCtx = new AudioCtor();
        if (this.audioCtx!.state === 'suspended') this.audioCtx!.resume().catch(() => {});
        const ctx = this.audioCtx!;
        const t = ctx.currentTime;
        const notes = kind === 'INCOMING' ? [659.25, 880] : [440];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t + i * 0.22);
          gain.gain.setValueAtTime(0.001, t + i * 0.22);
          gain.gain.exponentialRampToValueAtTime(0.06, t + i * 0.22 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.22 + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t + i * 0.22);
          osc.stop(t + i * 0.22 + 0.22);
        });
      } catch {}
    };
    playCycle();
    this.ringTimer = setInterval(playCycle, kind === 'INCOMING' ? 2100 : 2500);
  }

  private stopSounds(): void {
    if (this.ringTimer) { clearInterval(this.ringTimer); this.ringTimer = null; }
  }

  private teardownCall(): void {
    this.stopSounds();
    if (this.timeoutTimer) { clearTimeout(this.timeoutTimer); this.timeoutTimer = null; }
    if (this.durationTimer) { clearInterval(this.durationTimer); this.durationTimer = null; }
    if (this.peerConnection) { try { this.peerConnection.close(); } catch {} this.peerConnection = null; }
    this.localStream?.getTracks().forEach(t => t.stop());
    this.localStream = null;
    this.remoteStream = null;
    this.localStream$.next(null);
    this.remoteStream$.next(null);
    this.pendingIceCandidates = [];
    this.remoteDescriptionReady = false;
    const prevToast = this.current.endToast;
    this.callState$.next({ ...INITIAL_STATE, endToast: prevToast });
  }

  forceReset(): void {
    this.teardownCall();
  }

  formatTimer(sec: number): string {
    const m = Math.floor((sec || 0) / 60);
    const s = (sec || 0) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  formatDisplayName(nom: string, role?: string): string {
    const clean = (nom || '').replace(/^Dr\.\s*/i, '').trim();
    return role === 'MEDECIN' ? `Dr. ${clean}` : (clean || 'Utilisateur');
  }

  ngOnDestroy(): void {
    this.teardownCall();
    this.inboxSub?.unsubscribe();
  }
}
