import {
  Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges,
  AfterViewInit, SimpleChanges, ViewChild, ElementRef, ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import { IconComponent } from '../../../shared/components/icon/icon.component';

Chart.register(...registerables);

@Component({
  selector: 'app-admin-accueil',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './admin-accueil.html',
  styleUrl: './admin-accueil.css'
})
export class AdminAccueilComponent implements OnInit, OnDestroy, AfterViewInit, OnChanges {
  @Input() stats: any;
  @Input() rdvBySpecialite: any[] = [];
  @Input() topMedecins: any[] = [];
  @Input() recentActivity: any[] = [];
  @Input() pendingDoctors: any[] = [];
  @Output() navigateTo = new EventEmitter<string>();

  @ViewChild('rdvStatusCanvas') rdvStatusCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('specBarCanvas') specBarCanvas?: ElementRef<HTMLCanvasElement>;

  lastRefresh: Date = new Date();
  private refreshInterval: any;
  private statusChart: Chart | null = null;
  private specChart: Chart | null = null;

  constructor(private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.refreshInterval = setInterval(() => {
      this.lastRefresh = new Date();
      this.cdr.detectChanges();
    }, 60000);
  }

  ngAfterViewInit() {
    setTimeout(() => this.renderCharts(), 60);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['stats'] || changes['rdvBySpecialite']) {
      setTimeout(() => this.renderCharts(), 60);
    }
  }

  ngOnDestroy() {
    if (this.refreshInterval) clearInterval(this.refreshInterval);
    this.statusChart?.destroy();
    this.specChart?.destroy();
  }

  private renderCharts() {
    if (typeof document === 'undefined') return;
    this.renderStatusChart();
    this.renderSpecChart();
  }

  private renderStatusChart() {
    const canvas = this.rdvStatusCanvas?.nativeElement;
    if (!canvas) return;
    const total = Number(this.stats?.totalRdv ?? 0);
    const confirmed = Number(this.stats?.rdvConfirmes ?? 0);
    const pending = Number(this.stats?.rdvEnAttente ?? 0);
    const others = Math.max(0, total - confirmed - pending);

    if (total === 0) {
      this.statusChart?.destroy();
      this.statusChart = null;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.statusChart?.destroy();
    this.statusChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Confirmés', 'En attente', 'Autres / Annulés'],
        datasets: [{
          data: [confirmed, pending, others],
          backgroundColor: ['#0F9D58', '#D97706', '#CBD5E1'],
          borderColor: '#FFFFFF',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#172B4D',
            titleColor: '#FFFFFF',
            bodyColor: '#E2E8F0',
            padding: 10,
            cornerRadius: 8
          }
        }
      }
    });
  }

  private renderSpecChart() {
    const canvas = this.specBarCanvas?.nativeElement;
    if (!canvas || !(this.rdvBySpecialite || []).length) {
      this.specChart?.destroy();
      this.specChart = null;
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const topSpecs = [...this.rdvBySpecialite]
      .sort((a, b) => Number(b.count ?? 0) - Number(a.count ?? 0))
      .slice(0, 6);

    const palette = ['#1565C0', '#00A6A6', '#0284C7', '#0F9D58', '#D97706', '#6366F1'];

    this.specChart?.destroy();
    this.specChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: topSpecs.map(s => s.specialite),
        datasets: [{
          label: 'Rendez-vous',
          data: topSpecs.map(s => Number(s.count ?? 0)),
          backgroundColor: topSpecs.map((_, i) => palette[i % palette.length]),
          borderRadius: 6,
          barThickness: 18
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: '#EEF2F7' },
            ticks: { color: '#64748B', font: { size: 11 }, precision: 0 },
            border: { display: false }
          },
          y: {
            grid: { display: false },
            ticks: { color: '#172B4D', font: { size: 12, weight: 600 } },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#172B4D',
            titleColor: '#FFFFFF',
            bodyColor: '#E2E8F0',
            padding: 10,
            cornerRadius: 8
          }
        }
      }
    });
  }

  get confirmRate(): number {
    const total = Number(this.stats?.totalRdv ?? 0);
    if (!total) return 0;
    return Math.round((Number(this.stats?.rdvConfirmes ?? 0) / total) * 100);
  }

  get otherRdvCount(): number {
    const total = Number(this.stats?.totalRdv ?? 0);
    const confirmed = Number(this.stats?.rdvConfirmes ?? 0);
    const pending = Number(this.stats?.rdvEnAttente ?? 0);
    return Math.max(0, total - confirmed - pending);
  }

  goTo(section: string) {
    this.navigateTo.emit(section);
  }

  getInitials(nom: string): string {
    return (nom || 'U').split(' ').filter(Boolean).map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'PATIENT': return 'hc-badge-teal';
      case 'MEDECIN': return 'hc-badge-info';
      case 'ADMIN': return 'hc-badge-warning';
      default: return '';
    }
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'ACTIF': return 'hc-badge-success';
      case 'EN_ATTENTE': return 'hc-badge-warning';
      case 'INACTIF': return 'hc-badge-error';
      default: return '';
    }
  }

  getRoleIcon(role: string): string {
    switch (role) {
      case 'PATIENT': return 'user';
      case 'MEDECIN': return 'stethoscope';
      case 'ADMIN': return 'shield-check';
      default: return 'user';
    }
  }

  getStatutIcon(statut: string): string {
    switch (statut) {
      case 'ACTIF': return 'check-circle';
      case 'EN_ATTENTE': return 'clock';
      case 'INACTIF': return 'x-circle';
      default: return 'info';
    }
  }
}
