import { Component, OnInit, OnDestroy, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MessagingRealtimeService } from '../../../shared/services/messaging-realtime.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-moderation-signalements',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './moderation-signalements.component.html',
  styleUrls: ['./moderation-signalements.component.css']
})
export class ModerationSignalementsComponent implements OnInit, OnDestroy {
  @Output() pendingCountChange = new EventEmitter<number>();

  reports: any[] = [];
  selectedReport: any = null;
  statusFilter: 'ALL' | 'EN_ATTENTE' | 'BANNI' | 'REJETE' = 'ALL';
  loading = true;

  adminNoteInput = '';
  actionLoading = false;
  confirmBanReport: any = null;
  toast: { type: 'success' | 'error'; message: string } | null = null;

  private rawBlobUrls = new Map<string, string>();
  private safeImageUrls = new Map<string, SafeUrl>();
  private loadingAttachments = new Set<string>();
  private subs = new Subscription();

  constructor(
    private http: HttpClient,
    private sanitizer: DomSanitizer,
    private messagingRealtime: MessagingRealtimeService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.messagingRealtime.ensureConnected(undefined, true);
    this.subs.add(
      this.messagingRealtime.adminReportEvents$.subscribe(() => {
        this.loadReports(false);
      })
    );
    this.loadReports(true);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.rawBlobUrls.forEach(u => {
      try { URL.revokeObjectURL(u); } catch {}
    });
  }

  loadReports(autoSelect = false): void {
    this.loading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/admin/reports`).subscribe({
      next: list => {
        this.reports = list || [];
        this.loading = false;
        this.emitPending();
        if (this.selectedReport) {
          const fresh = this.reports.find(r => r.id === this.selectedReport.id);
          if (fresh) this.selectedReport = fresh;
        } else if (autoSelect && this.reports.length > 0) {
          this.selectReport(this.reports[0]);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private emitPending(): void {
    const cnt = this.reports.filter(r => r.status === 'EN_ATTENTE').length;
    this.pendingCountChange.emit(cnt);
  }

  selectReport(rep: any): void {
    this.selectedReport = rep;
    this.adminNoteInput = rep?.adminNote || '';
    for (const msg of rep?.capturedMessages || []) {
      if (msg.attachmentId && msg.attachmentType === 'IMAGE') {
        this.ensureAttachmentLoaded(msg.attachmentId);
      }
    }
    this.cdr.detectChanges();
  }

  get filteredReports(): any[] {
    if (this.statusFilter === 'ALL') return this.reports;
    return this.reports.filter(r => r.status === this.statusFilter);
  }

  get pendingCount(): number {
    return this.reports.filter(r => r.status === 'EN_ATTENTE').length;
  }

  get bannedReportsCount(): number {
    return this.reports.filter(r => r.status === 'BANNI').length;
  }

  askBan(rep: any): void {
    this.confirmBanReport = rep;
  }

  confirmBan(): void {
    const rep = this.confirmBanReport;
    if (!rep || this.actionLoading) return;
    this.actionLoading = true;

    this.http.post<any>(
      `${environment.apiUrl}/api/admin/reports/${rep.id}/ban`,
      { adminNote: this.adminNoteInput || rep.reason }
    ).subscribe({
      next: updated => {
        this.confirmBanReport = null;
        this.actionLoading = false;
        this.reports = this.reports.map(r => (r.id === updated.id ? updated : r));
        if (this.selectedReport?.id === updated.id) this.selectedReport = updated;
        this.emitPending();
        this.showToast('success', `Compte de ${updated.reportedUserNom} banni avec succès.`);
        this.cdr.detectChanges();
      },
      error: err => {
        this.confirmBanReport = null;
        this.actionLoading = false;
        this.showToast('error', err?.error?.message || 'Erreur lors du bannissement.');
        this.cdr.detectChanges();
      }
    });
  }

  dismissReport(rep: any): void {
    if (!rep || this.actionLoading) return;
    this.actionLoading = true;
    this.http.post<any>(
      `${environment.apiUrl}/api/admin/reports/${rep.id}/dismiss`,
      { adminNote: this.adminNoteInput || 'Classé sans suite après vérification.' }
    ).subscribe({
      next: updated => {
        this.actionLoading = false;
        this.reports = this.reports.map(r => (r.id === updated.id ? updated : r));
        if (this.selectedReport?.id === updated.id) this.selectedReport = updated;
        this.emitPending();
        this.showToast('success', 'Signalement classé sans suite.');
        this.cdr.detectChanges();
      },
      error: () => {
        this.actionLoading = false;
        this.showToast('error', 'Erreur lors de l\'action.');
        this.cdr.detectChanges();
      }
    });
  }

  unbanAccount(rep: any): void {
    if (!rep?.reportedUserId || this.actionLoading) return;
    this.actionLoading = true;
    this.http.put<any>(`${environment.apiUrl}/api/admin/users/${rep.reportedUserId}/unban`, {}).subscribe({
      next: () => {
        this.actionLoading = false;
        this.loadReports(false);
        this.showToast('success', `Le compte de ${rep.reportedUserNom} a été réactivé.`);
      },
      error: () => {
        this.actionLoading = false;
        this.showToast('error', 'Impossible de réactiver ce compte.');
      }
    });
  }

  private ensureAttachmentLoaded(attachmentId: string): void {
    if (this.rawBlobUrls.has(attachmentId) || this.loadingAttachments.has(attachmentId)) return;
    this.loadingAttachments.add(attachmentId);
    this.messagingRealtime.fetchAttachmentBlob(attachmentId).subscribe({
      next: blob => {
        const raw = URL.createObjectURL(blob);
        this.rawBlobUrls.set(attachmentId, raw);
        this.safeImageUrls.set(attachmentId, this.sanitizer.bypassSecurityTrustUrl(raw));
        this.loadingAttachments.delete(attachmentId);
        this.cdr.detectChanges();
      },
      error: () => this.loadingAttachments.delete(attachmentId)
    });
  }

  getSafeImage(attachmentId: string): SafeUrl | null {
    if (!attachmentId) return null;
    if (!this.safeImageUrls.has(attachmentId)) {
      this.ensureAttachmentLoaded(attachmentId);
      return null;
    }
    return this.safeImageUrls.get(attachmentId) || null;
  }

  openAttachment(msg: any): void {
    if (!msg?.attachmentId) return;
    const cached = this.rawBlobUrls.get(msg.attachmentId);
    if (cached) {
      window.open(cached, '_blank', 'noopener');
      return;
    }
    this.messagingRealtime.fetchAttachmentBlob(msg.attachmentId).subscribe({
      next: blob => {
        const raw = URL.createObjectURL(blob);
        this.rawBlobUrls.set(msg.attachmentId, raw);
        this.safeImageUrls.set(msg.attachmentId, this.sanitizer.bypassSecurityTrustUrl(raw));
        window.open(raw, '_blank', 'noopener');
      }
    });
  }

  formatDateTime(iso: string): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.toast = { type, message };
    setTimeout(() => {
      this.toast = null;
      this.cdr.detectChanges();
    }, 4500);
  }
}
