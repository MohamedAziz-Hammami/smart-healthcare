import {
  Component,
  OnInit,
  OnDestroy,
  Output,
  EventEmitter,
  ViewChild,
  ElementRef,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { IconComponent } from '../icon/icon.component';
import { VideoCallService, CallSessionState } from '../../services/video-call.service';

@Component({
  selector: 'app-video-call-overlay',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './video-call-overlay.component.html',
  styleUrls: ['./video-call-overlay.component.css']
})
export class VideoCallOverlayComponent implements OnInit, OnDestroy {
  @Output() openMessagingThread = new EventEmitter<string>();

  state!: CallSessionState;
  localStream: MediaStream | null = null;
  remoteStream: MediaStream | null = null;

  private localVideoEl: HTMLVideoElement | null = null;
  private remoteVideoEl: HTMLVideoElement | null = null;
  private subs = new Subscription();

  @ViewChild('localVideo') set localVideoRef(ref: ElementRef<HTMLVideoElement> | undefined) {
    this.localVideoEl = ref?.nativeElement || null;
    this.bindStreams();
  }

  @ViewChild('remoteVideo') set remoteVideoRef(ref: ElementRef<HTMLVideoElement> | undefined) {
    this.remoteVideoEl = ref?.nativeElement || null;
    this.bindStreams();
  }

  constructor(
    public callService: VideoCallService,
    private cdr: ChangeDetectorRef
  ) {
    this.state = this.callService.current;
  }

  ngOnInit(): void {
    this.subs.add(
      this.callService.callState$.subscribe(st => {
        this.state = st;
        this.cdr.detectChanges();
        setTimeout(() => this.bindStreams(), 0);
      })
    );

    this.subs.add(
      this.callService.localStream$.subscribe(s => {
        this.localStream = s;
        this.bindStreams();
        this.cdr.detectChanges();
      })
    );

    this.subs.add(
      this.callService.remoteStream$.subscribe(s => {
        this.remoteStream = s;
        this.bindStreams();
        this.cdr.detectChanges();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  private bindStreams(): void {
    if (this.localVideoEl) {
      if (this.localVideoEl.srcObject !== this.localStream) {
        this.localVideoEl.srcObject = this.localStream;
      }
      if (this.localStream) {
        this.localVideoEl.muted = true;
        this.localVideoEl.play().catch(() => {});
      }
    }

    if (this.remoteVideoEl) {
      if (this.remoteVideoEl.srcObject !== this.remoteStream) {
        this.remoteVideoEl.srcObject = this.remoteStream;
      }
      if (this.remoteStream) {
        this.remoteVideoEl.play().catch(() => {});
      }
    }
  }

  get hasRemoteVideo(): boolean {
    if (!this.remoteStream) return false;
    const tracks = this.remoteStream.getVideoTracks();
    return tracks.length > 0 && this.state.remoteCamEnabled;
  }

  get hasLocalVideo(): boolean {
    if (!this.localStream) return false;
    const tracks = this.localStream.getVideoTracks();
    return tracks.length > 0 && tracks.some(t => t.enabled) && (this.state.camEnabled || this.state.screenSharing);
  }

  get peerDisplayName(): string {
    return this.callService.formatDisplayName(this.state.peerNom, this.state.peerRole);
  }

  get peerSubtitle(): string {
    if (this.state.peerRole === 'MEDECIN') {
      return this.state.peerSpecialite || 'Médecin SmartHealthcare';
    }
    return 'Patient SmartHealthcare';
  }

  get peerInitials(): string {
    const clean = (this.state.peerNom || 'U').replace(/^Dr\.\s*/i, '').trim();
    const parts = clean.split(/\s+/);
    return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('') || 'U';
  }

  get formattedTimer(): string {
    return this.callService.formatTimer(this.state.durationSeconds);
  }

  goToChatWhileCalling(): void {
    this.callService.setMinimized(true);
    if (this.state.peerId) {
      this.openMessagingThread.emit(this.state.peerId);
    }
  }
}
