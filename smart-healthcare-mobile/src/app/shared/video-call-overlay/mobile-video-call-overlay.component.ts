import { Component, ElementRef, EventEmitter, OnDestroy, OnInit, Output, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { CallSessionState, VideoCallService } from '../../core/video-call.service';
import { IconComponent } from '../icon.component';

@Component({
  selector: 'app-mobile-video-call-overlay',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="m-toast m-toast-info" *ngIf="state.endToast && state.status === 'IDLE'">
      <app-icon [name]="state.endToast.type === 'warn' ? 'alert-circle' : 'phone'" [size]="17"></app-icon>
      <span>{{ state.endToast.text }}</span>
    </div>

    <!-- INCOMING FULLSCREEN MESSENGER RING -->
    <div class="mvc-incoming" *ngIf="state.status === 'INCOMING' && !state.minimized">
      <div class="mvc-top-pill">
        <app-icon [name]="state.mode === 'VIDEO' ? 'video' : 'phone'" [size]="15"></app-icon>
        <span>{{ state.mode === 'VIDEO' ? 'Appel vidéo sécurisé entrant' : 'Appel audio sécurisé entrant' }}</span>
      </div>

      <div class="mvc-center">
        <div class="mvc-ring-wrap">
          <div class="mvc-ring r1"></div>
          <div class="mvc-ring r2"></div>
          <div class="mvc-avatar">{{ getInitials(state.peerNom) }}</div>
        </div>
        <h2>{{ callService.formatDisplayName(state.peerNom, state.peerRole) }}</h2>
        <p *ngIf="state.peerSpecialite">{{ state.peerSpecialite }}</p>
        <span class="mvc-sub">{{ state.statusNote }}</span>
      </div>

      <div class="mvc-in-actions">
        <button type="button" class="mvc-circle mvc-decline" (click)="callService.declineIncomingCall()" aria-label="Refuser">
          <app-icon name="phone-off" [size]="24"></app-icon>
          <span>Refuser</span>
        </button>
        <button type="button" class="mvc-circle mvc-audio" *ngIf="state.mode === 'VIDEO'" (click)="callService.acceptIncomingCall('AUDIO')">
          <app-icon name="phone" [size]="22"></app-icon>
          <span>Audio</span>
        </button>
        <button type="button" class="mvc-circle mvc-accept" (click)="callService.acceptIncomingCall()">
          <app-icon [name]="state.mode === 'VIDEO' ? 'video' : 'phone'" [size]="24"></app-icon>
          <span>Répondre</span>
        </button>
      </div>
    </div>

    <!-- OUTGOING / CONNECTING / ACTIVE FULLSCREEN CALL -->
    <div class="mvc-stage" *ngIf="(state.status === 'OUTGOING' || state.status === 'CONNECTING' || state.status === 'ACTIVE') && !state.minimized">
      <video #remoteVideo class="mvc-remote-video" [class.hidden]="!hasRemoteVideo" autoplay playsinline></video>

      <div class="mvc-audio-backdrop" *ngIf="!hasRemoteVideo">
        <div class="mvc-stage-avatar">{{ getInitials(state.peerNom) }}</div>
        <h3>{{ callService.formatDisplayName(state.peerNom, state.peerRole) }}</h3>
        <p>{{ state.status === 'ACTIVE' ? callService.formatTimer(state.durationSeconds) : state.statusNote }}</p>
        <span class="mvc-warn" *ngIf="state.mediaWarning">{{ state.mediaWarning }}</span>
      </div>

      <div class="mvc-stage-top">
        <div>
          <strong>{{ callService.formatDisplayName(state.peerNom, state.peerRole) }}</strong>
          <span>{{ state.status === 'ACTIVE' ? callService.formatTimer(state.durationSeconds) : state.statusNote }}</span>
        </div>
        <button type="button" class="mvc-min-btn" (click)="callService.setMinimized(true)" aria-label="Réduire">
          <app-icon name="chevron-right" [size]="18"></app-icon>
        </button>
      </div>

      <div class="mvc-pip" *ngIf="state.mode === 'VIDEO' && state.camEnabled">
        <video #localVideo autoplay muted playsinline></video>
      </div>

      <div class="mvc-dock">
        <button type="button" class="mvc-ctrl" [class.off]="!state.micEnabled" (click)="callService.toggleMic()">
          <app-icon [name]="state.micEnabled ? 'mic' : 'mic-off'" [size]="20"></app-icon>
        </button>
        <button type="button" class="mvc-ctrl" [class.off]="!state.camEnabled" (click)="callService.toggleCamera()">
          <app-icon [name]="state.camEnabled ? 'video' : 'video-off'" [size]="20"></app-icon>
        </button>
        <button type="button" class="mvc-ctrl" *ngIf="state.mode === 'VIDEO' && state.camEnabled" (click)="callService.flipCamera()">
          <app-icon name="refresh" [size]="20"></app-icon>
        </button>
        <button type="button" class="mvc-ctrl" (click)="openChat()">
          <app-icon name="message-square" [size]="20"></app-icon>
        </button>
        <button type="button" class="mvc-ctrl mvc-hangup" (click)="callService.hangUp()">
          <app-icon name="phone-off" [size]="22"></app-icon>
        </button>
      </div>
    </div>

    <!-- MINIMIZED BUBBLE -->
    <button type="button" class="mvc-pill" *ngIf="state.status !== 'IDLE' && state.minimized" (click)="callService.setMinimized(false)">
      <span class="mvc-dot"></span>
      <span>{{ callService.formatDisplayName(state.peerNom, state.peerRole) }}</span>
      <strong>{{ state.status === 'ACTIVE' ? callService.formatTimer(state.durationSeconds) : 'Appel' }}</strong>
    </button>
  `,
  styles: [`
    .mvc-incoming,.mvc-stage{position:fixed;inset:0;z-index:3500;background:radial-gradient(circle at top,#312E81 0%,#0F172A 72%);color:#fff;display:flex;flex-direction:column;justify-content:space-between;padding:calc(20px + env(safe-area-inset-top,0px)) 20px calc(30px + env(safe-area-inset-bottom,0px))}
    .mvc-top-pill{align-self:center;display:inline-flex;align-items:center;gap:8px;padding:8px 15px;border-radius:999px;background:rgba(79,70,229,.28);border:1px solid rgba(165,180,252,.35);color:#E0E7FF;font-size:12px;font-weight:800}
    .mvc-center{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
    .mvc-ring-wrap{position:relative;width:142px;height:142px;display:flex;align-items:center;justify-content:center;margin-bottom:12px}
    .mvc-ring{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(56,189,248,.5);animation:mvcPulse 2s infinite}
    .mvc-ring.r2{animation-delay:.9s}
    @keyframes mvcPulse{0%{transform:scale(.85);opacity:.9}100%{transform:scale(1.48);opacity:0}}
    .mvc-avatar,.mvc-stage-avatar{width:108px;height:108px;border-radius:50%;background:linear-gradient(135deg,#4F46E5,#0EA5E9);color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-size:35px;font-weight:800;border:3px solid rgba(255,255,255,.4);box-shadow:0 16px 36px rgba(79,70,229,.35)}
    .mvc-center h2{margin:0;font-size:24px;font-weight:800}
    .mvc-center p{margin:0;font-size:14px;color:#93C5FD}
    .mvc-sub{font-size:13px;color:rgba(255,255,255,.78)}
    .mvc-in-actions{display:flex;justify-content:center;gap:26px}
    .mvc-circle{border:none;background:transparent;color:#fff;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:12px;font-weight:700;cursor:pointer}
    .mvc-circle ::ng-deep svg{padding:17px;width:62px;height:62px;border-radius:50%}
    .mvc-decline ::ng-deep svg{background:#DC2626}
    .mvc-audio ::ng-deep svg{background:rgba(255,255,255,.18)}
    .mvc-accept ::ng-deep svg{background:#059669}
    .mvc-remote-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .mvc-remote-video.hidden{display:none}
    .mvc-audio-backdrop{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center}
    .mvc-audio-backdrop h3{margin:0;font-size:22px;font-weight:800}
    .mvc-audio-backdrop p{margin:0;color:#BAE6FD;font-size:14px;font-weight:600}
    .mvc-warn{padding:6px 12px;border-radius:999px;background:rgba(217,119,6,.25);color:#FDE68A;font-size:11.5px;max-width:300px}
    .mvc-stage-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;background:rgba(9,22,46,.45);backdrop-filter:blur(8px);padding:12px 14px;border-radius:16px}
    .mvc-stage-top strong{display:block;font-size:15px}
    .mvc-stage-top span{font-size:12px;color:#BAE6FD}
    .mvc-min-btn{width:38px;height:38px;border-radius:12px;border:none;background:rgba(255,255,255,.16);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mvc-pip{position:absolute;right:16px;bottom:106px;z-index:3;width:108px;height:152px;border-radius:16px;overflow:hidden;border:2px solid rgba(255,255,255,.5);background:#0F172A;box-shadow:0 12px 28px rgba(0,0,0,.4)}
    .mvc-pip video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
    .mvc-dock{position:relative;z-index:3;display:flex;justify-content:center;gap:14px;padding:12px 16px;border-radius:24px;background:rgba(15,23,42,.65);backdrop-filter:blur(12px)}
    .mvc-ctrl{width:50px;height:50px;border-radius:50%;border:none;background:rgba(255,255,255,.18);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mvc-ctrl.off{background:#F59E0B}
    .mvc-hangup{background:#DC2626}
    .mvc-pill{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:3400;border:none;padding:9px 16px;border-radius:999px;background:#0F172A;color:#fff;display:inline-flex;align-items:center;gap:10px;font-size:12.5px;box-shadow:0 10px 26px rgba(15,23,42,.3);cursor:pointer}
    .mvc-dot{width:8px;height:8px;border-radius:50%;background:#10B981}
  `]
})
export class MobileVideoCallOverlayComponent implements OnInit, OnDestroy {
  @Output() openMessagingThread = new EventEmitter<string>();

  @ViewChild('localVideo') set localVideoRef(el: ElementRef<HTMLVideoElement> | undefined) {
    this._localVideo = el;
    this.bindStreams();
  }
  @ViewChild('remoteVideo') set remoteVideoRef(el: ElementRef<HTMLVideoElement> | undefined) {
    this._remoteVideo = el;
    this.bindStreams();
  }

  private _localVideo?: ElementRef<HTMLVideoElement>;
  private _remoteVideo?: ElementRef<HTMLVideoElement>;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private subs: Subscription[] = [];

  state!: CallSessionState;
  hasRemoteVideo = false;

  constructor(public callService: VideoCallService, private cdr: ChangeDetectorRef) {
    this.state = this.callService.current;
  }

  ngOnInit(): void {
    this.subs.push(
      this.callService.callState$.subscribe(st => {
        this.state = st;
        this.cdr.detectChanges();
      }),
      this.callService.localStream$.subscribe(s => {
        this.localStream = s;
        this.bindStreams();
        this.cdr.detectChanges();
      }),
      this.callService.remoteStream$.subscribe(s => {
        this.remoteStream = s;
        this.hasRemoteVideo = Boolean(s && s.getVideoTracks().length > 0 && this.state.remoteCamEnabled);
        this.bindStreams();
        this.cdr.detectChanges();
      })
    );
  }

  private bindStreams(): void {
    if (this._localVideo?.nativeElement && this.localStream && this._localVideo.nativeElement.srcObject !== this.localStream) {
      this._localVideo.nativeElement.srcObject = this.localStream;
    }
    if (this._remoteVideo?.nativeElement && this.remoteStream && this._remoteVideo.nativeElement.srcObject !== this.remoteStream) {
      this._remoteVideo.nativeElement.srcObject = this.remoteStream;
    }
  }

  getInitials(nom: string): string {
    return (nom || 'U').replace(/^Dr\.\s*/i, '').split(' ').filter(Boolean).map(p => p[0]).join('').toUpperCase().slice(0, 2);
  }

  openChat(): void {
    if (this.state.peerId) {
      this.callService.setMinimized(true);
      this.openMessagingThread.emit(this.state.peerId);
    }
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }
}
