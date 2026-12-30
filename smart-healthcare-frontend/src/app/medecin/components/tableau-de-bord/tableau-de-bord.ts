import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-tableau-de-bord',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './tableau-de-bord.html',
  styleUrl: './tableau-de-bord.css'
})
export class TableauDeBordComponent implements OnInit {
  @Output() navigateTo = new EventEmitter<string>();

  medecinId: string = '';
  medecinNom: string = '';
  medecinSpecialite: string = '';
  allRdvs: any[] = [];
  todayRdvs: any[] = [];
  pendingCount: number = 0;
  confirmedCount: number = 0;
  totalPatients: number = 0;
  todayLabel: string = '';

  // Analytics & Charts state
  allPrescriptions: any[] = [];
  deliveredReceivedCount: number = 0;
  chartRange: 'months' | 'days' = 'months';
  hoveredPointIdx: number = -1;
  hoveredSegmentKey: string | null = null;

  trendPoints: Array<{
    label: string;
    totalRdv: number;
    confirmed: number;
    rxCount: number;
    x: number;
    yRdv: number;
    yRx: number;
  }> = [];
  rdvLinePath: string = '';
  rdvAreaPath: string = '';
  rxLinePath: string = '';
  trendMax: number = 10;
  trendPeakLabel: string = '—';
  trendPeakCount: number = 0;

  donutSegments: Array<{
    key: string;
    label: string;
    count: number;
    pct: number;
    color: string;
    dashArray: string;
    dashOffset: number;
  }> = [];
  readonly donutCircumference = 2 * Math.PI * 56;

  weekdayBars: Array<{ label: string; count: number; pct: number; heightPct: number; isPeak: boolean }> = [];
  peakWeekdayLabel: string = '—';

  showAbsenceModal: boolean = false;
  showAbsenceSuccess: boolean = false;
  absenceModalRdv: any = null;
  absenceModalData: { currentStrikes: number; historyCount: number; maxStrikes: number; banMonths: number } | null = null;
  absenceSuccessInfo: { patientName: string; absences: number; isBanned: boolean; banMonths: number } | null = null;

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        this.medecinId = user.userId || user.id || user._id || '';
        this.medecinNom = (user.nom || '').replace(/^Dr\.\s*/i, '').trim();
        this.medecinSpecialite = user.specialite || user.specialty || '';
      }
    }
    this.setTodayLabel();

    if (this.medecinId) {
      this.http.get<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}`)
        .subscribe({
          next: (medecin) => {
            this.medecinSpecialite = medecin.specialite || medecin.specialty || this.medecinSpecialite;
            this.cdr.detectChanges();
          },
          error: () => {
            this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
              next: (list) => {
                const found = (list || []).find(m => m.id === this.medecinId || m.userId === this.medecinId || m._id === this.medecinId);
                if (found) {
                  this.medecinSpecialite = found.specialite || found.specialty || this.medecinSpecialite;
                  this.cdr.detectChanges();
                }
              },
              error: () => {}
            });
          }
        });
    }

    this.loadStats();
  }

  goToValidation() {
    this.navigateTo.emit('rdv');
  }

  goToPlanning() {
    this.navigateTo.emit('planning');
  }

  setTodayLabel() {
    const now = new Date();
    const jours = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    this.todayLabel = `${jours[now.getDay()]} ${now.getDate()} ${mois[now.getMonth()]} ${now.getFullYear()}`;
  }

  loadStats() {
    if (!this.medecinId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${this.medecinId}`)
      .subscribe({
        next: (data) => {
          this.allRdvs = (data || []).filter(r => r.patientId !== this.medecinId);
          const today = new Date();
          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
          this.todayRdvs = this.allRdvs.filter(r => r.statut === 'CONFIRME' && r.date === todayStr);
          this.pendingCount = this.allRdvs.filter(r => r.statut === 'EN_ATTENTE').length;
          this.confirmedCount = this.allRdvs.filter(r => r.statut === 'CONFIRME').length;
          this.totalPatients = new Set(this.allRdvs.map(r => r.patientId)).size;
          this.recomputeAnalytics();
          this.cdr.detectChanges();
        },
        error: () => {}
      });

    this.http.get<any[]>(`${environment.apiUrl}/api/prescriptions/medecin/${this.medecinId}`)
      .subscribe({
        next: (list) => {
          this.allPrescriptions = (list || []).filter(p => p.type !== 'draft_suggestion');
          this.recomputeAnalytics();
          this.cdr.detectChanges();
        },
        error: () => {}
      });

    this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/received/${this.medecinId}`)
      .subscribe({
        next: (list) => {
          this.deliveredReceivedCount = (list || []).length;
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  setChartRange(mode: 'months' | 'days') {
    this.chartRange = mode;
    this.hoveredPointIdx = -1;
    this.buildTrendChart();
  }

  goToSection(section: string) {
    this.navigateTo.emit(section);
  }

  private recomputeAnalytics() {
    this.buildTrendChart();
    this.buildDonutChart();
    this.buildWeekdayBars();
  }

  private buildTrendChart() {
    const now = new Date();
    const moisShort = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const buckets: Array<{ key: string; label: string; totalRdv: number; confirmed: number; rxCount: number }> = [];

    if (this.chartRange === 'months') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        buckets.push({ key: ym, label: moisShort[d.getMonth()], totalRdv: 0, confirmed: 0, rxCount: 0 });
      }
      for (const r of this.allRdvs) {
        const ym = (r.date || '').slice(0, 7);
        const b = buckets.find(x => x.key === ym);
        if (b) {
          b.totalRdv++;
          if (r.statut === 'CONFIRME') b.confirmed++;
        }
      }
      for (const p of this.allPrescriptions) {
        const ym = (p.date || '').slice(0, 7);
        const b = buckets.find(x => x.key === ym);
        if (b) b.rxCount++;
      }
    } else {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        buckets.push({ key: ymd, label: `${d.getDate()} ${moisShort[d.getMonth()]}`, totalRdv: 0, confirmed: 0, rxCount: 0 });
      }
      for (const r of this.allRdvs) {
        const ymd = (r.date || '').slice(0, 10);
        const b = buckets.find(x => x.key === ymd);
        if (b) {
          b.totalRdv++;
          if (r.statut === 'CONFIRME') b.confirmed++;
        }
      }
      for (const p of this.allPrescriptions) {
        const ymd = (p.date || '').slice(0, 10);
        const b = buckets.find(x => x.key === ymd);
        if (b) b.rxCount++;
      }
    }

    const maxVal = Math.max(4, ...buckets.map(b => Math.max(b.totalRdv, b.rxCount)));
    this.trendMax = Math.ceil(maxVal * 1.15);

    const w = 560;
    const hTop = 20;
    const hBottom = 175;
    const padL = 36;
    const plotW = w - padL - 20;
    const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;

    this.trendPoints = buckets.map((b, i) => {
      const x = Math.round(padL + i * stepX);
      const yRdv = Math.round(hBottom - (b.totalRdv / this.trendMax) * (hBottom - hTop));
      const yRx = Math.round(hBottom - (b.rxCount / this.trendMax) * (hBottom - hTop));
      return { ...b, x, yRdv, yRx };
    });

    const peak = [...buckets].sort((a, b) => b.totalRdv - a.totalRdv)[0];
    this.trendPeakLabel = peak ? peak.label : '—';
    this.trendPeakCount = peak ? peak.totalRdv : 0;

    this.rdvLinePath = this.toSmoothPath(this.trendPoints.map(p => ({ x: p.x, y: p.yRdv })));
    this.rxLinePath = this.toSmoothPath(this.trendPoints.map(p => ({ x: p.x, y: p.yRx })));
    if (this.trendPoints.length > 0 && this.rdvLinePath) {
      const firstX = this.trendPoints[0].x;
      const lastX = this.trendPoints[this.trendPoints.length - 1].x;
      this.rdvAreaPath = `${this.rdvLinePath} L ${lastX} ${hBottom} L ${firstX} ${hBottom} Z`;
    } else {
      this.rdvAreaPath = '';
    }
  }

  private toSmoothPath(pts: Array<{ x: number; y: number }>): string {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }

  private buildDonutChart() {
    const total = this.allRdvs.length;
    const confirmed = this.allRdvs.filter(r => r.statut === 'CONFIRME').length;
    const pending = this.allRdvs.filter(r => r.statut === 'EN_ATTENTE').length;
    const cancelled = this.allRdvs.filter(r => r.statut === 'ANNULE').length;
    const absent = this.allRdvs.filter(r => r.statut === 'ABSENT').length;

    const raw = [
      { key: 'CONFIRME', label: 'Confirmés', count: confirmed, color: '#0F9D58' },
      { key: 'EN_ATTENTE', label: 'En attente', count: pending, color: '#F59E0B' },
      { key: 'ANNULE', label: 'Annulés', count: cancelled, color: '#EF4444' },
      { key: 'ABSENT', label: 'Absents', count: absent, color: '#64748B' }
    ];

    let accOffset = 0;
    this.donutSegments = raw.map(s => {
      const frac = total > 0 ? s.count / total : 0;
      const len = frac * this.donutCircumference;
      const seg = {
        ...s,
        pct: total > 0 ? Math.round(frac * 100) : 0,
        dashArray: `${len.toFixed(2)} ${this.donutCircumference.toFixed(2)}`,
        dashOffset: -accOffset
      };
      accOffset += len;
      return seg;
    });
  }

  private buildWeekdayBars() {
    const labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const r of this.allRdvs) {
      if (!r.date) continue;
      const d = new Date(r.date);
      if (isNaN(d.getTime())) continue;
      const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
      counts[idx]++;
    }
    const max = Math.max(1, ...counts);
    const maxVal = Math.max(...counts);
    this.weekdayBars = labels.map((label, i) => {
      const pct = Math.round((counts[i] / max) * 100);
      return {
        label,
        count: counts[i],
        pct,
        heightPct: counts[i] > 0 ? Math.max(12, pct) : 4,
        isPeak: maxVal > 0 && counts[i] === maxVal
      };
    });
    const peakItem = this.weekdayBars.find(b => b.isPeak);
    this.peakWeekdayLabel = peakItem ? `${peakItem.label} (${peakItem.count})` : '—';
  }

  getActiveDonutCenter(): { value: string; label: string } {
    if (this.hoveredSegmentKey) {
      const seg = this.donutSegments.find(s => s.key === this.hoveredSegmentKey);
      if (seg) return { value: `${seg.pct}%`, label: `${seg.label} (${seg.count})` };
    }
    return { value: this.getConfirmationRate(), label: 'Confirmés' };
  }

  getActiveRxRate(): number {
    if (!this.allPrescriptions.length) return 0;
    const active = this.allPrescriptions.filter(p => (p.status || 'ACTIVE') === 'ACTIVE').length;
    return Math.round((active / this.allPrescriptions.length) * 100);
  }

  getAttendanceRate(): number {
    const finished = this.confirmedCount + this.allRdvs.filter(r => r.statut === 'ABSENT').length;
    if (!finished) return 100;
    return Math.round((this.confirmedCount / finished) * 100);
  }

  getGreeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  }

  getUpcomingRdvs(): any[] {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return this.allRdvs
      .filter(r => r.statut === 'CONFIRME' && r.date > todayStr)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }

  getRecentActivity(): any[] {
    return [...this.allRdvs].sort((a, b) => {
      const da = (a.date || '') + (a.heure || '');
      const db = (b.date || '') + (b.heure || '');
      return db.localeCompare(da);
    });
  }

  getConfirmationRate(): string {
    if (this.allRdvs.length === 0) return '0%';
    return Math.round((this.confirmedCount / this.allRdvs.length) * 100) + '%';
  }

  getThisWeekCount(): number {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
    const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    const sunday = new Date(monday.getTime() + 6 * 86400000);
    const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`;
    return this.allRdvs.filter(r => r.date >= mondayStr && r.date <= sundayStr).length;
  }

  getCancelledCount(): number {
    return this.allRdvs.filter(r => r.statut === 'ANNULE').length;
  }

  formatHeure(heure: string): string {
    return heure || '--:--';
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const mois = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const d = new Date(dateStr);
    return `${d.getDate()} ${mois[d.getMonth()]}`;
  }

  formatDateFull(dateStr: string): string {
    if (!dateStr) return '';
    const jours = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const mois = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const d = new Date(dateStr);
    return `${jours[d.getDay()]} ${d.getDate()} ${mois[d.getMonth()]}`;
  }

  isToday(dateStr: string): boolean {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return dateStr === todayStr;
  }

  isFuture(dateStr: string): boolean {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return dateStr > todayStr;
  }

  signalerAbsence(rdv: any) {
    this.openAbsenceModal(rdv);
  }

  openAbsenceModal(rdv: any) {
    if (!rdv || !rdv.id) return;
    this.absenceModalRdv = rdv;
    this.http.get<any>(`${environment.apiUrl}/api/users/${rdv.patientId}`).subscribe({
      next: (patient) => {
        const currentStrikes = (patient.absencesNonJustifiees || 0) + 1;
        this.http.get<any>(`${environment.apiUrl}/api/system-config/global`).subscribe({
          next: (cfg) => {
            this.absenceModalData = {
              currentStrikes,
              historyCount: patient.absencesNonJustifiees || 0,
              maxStrikes: cfg.sanctionsAbsence || 3,
              banMonths: cfg.dureeBlocageAbsence || 6
            };
            this.showAbsenceModal = true;
            this.cdr.detectChanges();
          },
          error: () => {
            this.absenceModalData = {
              currentStrikes,
              historyCount: patient.absencesNonJustifiees || 0,
              maxStrikes: 3,
              banMonths: 6
            };
            this.showAbsenceModal = true;
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.absenceModalData = { currentStrikes: 1, historyCount: 0, maxStrikes: 3, banMonths: 6 };
        this.showAbsenceModal = true;
        this.cdr.detectChanges();
      }
    });
  }

  closeAbsenceModal() {
    this.showAbsenceModal = false;
    this.absenceModalRdv = null;
    this.absenceModalData = null;
    this.cdr.detectChanges();
  }

  confirmAbsence() {
    const rdv = this.absenceModalRdv;
    const data = this.absenceModalData;
    if (!rdv || !data) return;

    this.http.put(`${environment.apiUrl}/api/rendezvous/${rdv.id}/absent`, {}).subscribe({
      next: () => {
        rdv.statut = 'ABSENT';
        this.absenceSuccessInfo = {
          patientName: rdv.patientNom,
          absences: data.currentStrikes,
          isBanned: data.currentStrikes >= data.maxStrikes,
          banMonths: data.banMonths
        };
        this.loadStats();
        this.closeAbsenceModal();
        this.showAbsenceSuccess = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.closeAbsenceModal();
      }
    });
  }

  closeAbsenceSuccess() {
    this.showAbsenceSuccess = false;
    this.absenceSuccessInfo = null;
    this.cdr.detectChanges();
  }

  getSpecIcon(): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(this._getRawSvg(this.medecinSpecialite));
  }

  private _getRawSvg(specialite: string): string {
    if (!specialite) return this._svgDefault();
    const s = specialite.toLowerCase();

    if (s.includes('cardio')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
    }
    if (s.includes('dent')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C9 2 6 4 6 7c0 1.5.5 3 1 4.5C8 14 8 17 9 20c.4 1.2 1 2 1.8 2 .8 0 1.2-.8 1.5-2l.7-4 .7 4c.3 1.2.7 2 1.5 2 .8 0 1.4-.8 1.8-2 1-3 1-6 2-8.5.5-1.5 1-3 1-4.5 0-3-3-5-6-5z"/></svg>`;
    }
    if (s.includes('derm')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>`;
    }
    if (s.includes('péd') || s.includes('ped')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="6"/><circle cx="6.5" cy="7.5" r="2.5"/><circle cx="17.5" cy="7.5" r="2.5"/><circle cx="10" cy="12" r="0.8" fill="currentColor" stroke="none"/><circle cx="14" cy="12" r="0.8" fill="currentColor" stroke="none"/><path d="M10 15.5c.5.8 1 1.2 2 1.2s1.5-.4 2-1.2"/></svg>`;
    }
    if (s.includes('général') || s.includes('general') || s.includes('interne')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;
    }
    if (s.includes('gynéc') || s.includes('gynec')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M12 13v8M9 18h6"/></svg>`;
    }
    if (s.includes('neuro') || s.includes('psychi')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.46 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.14Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.46 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.14Z"/></svg>`;
    }
    if (s.includes('ophtalm')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    }
    if (s.includes('orthop')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z"/></svg>`;
    }
    if (s.includes('orl')) {
      return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M62 10 C74 16 82 30 82 48 C82 66 74 80 62 87 C56 91 50 90 47 86 C44 82 44 76 47 73"/><path d="M56 20 C65 26 70 38 70 50 C70 62 65 73 56 79"/><ellipse cx="44" cy="58" rx="6" ry="9" stroke-width="3.5" fill="currentColor" fill-opacity="0.15"/></svg>`;
    }
    if (s.includes('urol')) {
      return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 30 C10 35 9 43 10 51 C11 59 15 66 21 69 C25 71 29 69 30 65 C31 61 30 57 28 54 C27 51 27 47 28 44 C30 40 30 36 28 32 C25 27 18 26 14 30 Z" fill="currentColor" fill-opacity="0.15"/><path d="M30 50 Q38 50 40 62 L40 78"/><path d="M86 30 C90 35 91 43 90 51 C89 59 85 66 79 69 C75 71 71 69 70 65 C69 61 70 57 72 54 C73 51 73 47 72 44 C70 40 70 36 72 32 C75 27 82 26 86 30 Z" fill="currentColor" fill-opacity="0.15"/><path d="M70 50 Q62 50 60 62 L60 78"/></svg>`;
    }
    if (s.includes('endocrin')) {
      return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><line x1="50" y1="5" x2="50" y2="30"/><ellipse cx="28" cy="58" rx="18" ry="24" fill="currentColor" fill-opacity="0.15"/><ellipse cx="72" cy="58" rx="18" ry="24" fill="currentColor" fill-opacity="0.15"/></svg>`;
    }
    if (s.includes('rhumato')) {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><rect x="7" y="4" width="10" height="4" rx="1.5"/><rect x="6" y="10" width="12" height="4" rx="1.5"/><rect x="7" y="16" width="10" height="4" rx="1.5"/></svg>`;
    }
    if (s.includes('gastro')) {
      return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><line x1="78" y1="8" x2="63" y2="24"/><path d="M63 24 C55 16 39 15 29 28 C19 41 21 64 29 76 C33 82 39 84 41 82 C41 86 39 92 33 92 C27 92 25 86 27 80 C29 74 35 72 39 76 C43 80 49 82 57 76 C65 68 69 54 67 40" fill="currentColor" fill-opacity="0.15"/></svg>`;
    }
    if (s.includes('pneumo')) {
      return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M50 8 L50 32"/><path d="M50 32 L36 40 C26 45 18 54 18 66 C18 80 28 88 38 86 C44 85 46 80 46 72 L46 42"/><path d="M50 32 L64 40 C74 45 82 54 82 66 C82 80 72 88 62 86 C56 85 54 80 54 72 L54 42"/></svg>`;
    }

    return this._svgDefault();
  }

  private _svgDefault(): string {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;
  }
}
