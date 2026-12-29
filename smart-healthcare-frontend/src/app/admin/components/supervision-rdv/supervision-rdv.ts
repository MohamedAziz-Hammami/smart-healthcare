import { Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import Chart from 'chart.js/auto';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-supervision-rdv',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './supervision-rdv.html',
  styleUrl: './supervision-rdv.css'
})
export class SupervisionRdvComponent implements OnInit, AfterViewInit, OnDestroy {
  @Output() rdvSelected = new EventEmitter<any>();

  rdvList: any[] = [];
  filteredRdv: any[] = [];
  filterRange: string = 'year';

  currentYear = new Date().getFullYear();
  customYear: number | string = new Date().getFullYear();
  customMonth: number | string = '';
  customDay: number | string = '';
  yearsList = [2024, 2025, 2026, 2027, 2028];
  monthsList = [
    { val: 0, lbl: 'Janvier' }, { val: 1, lbl: 'Février' }, { val: 2, lbl: 'Mars' },
    { val: 3, lbl: 'Avril' }, { val: 4, lbl: 'Mai' }, { val: 5, lbl: 'Juin' },
    { val: 6, lbl: 'Juillet' }, { val: 7, lbl: 'Août' }, { val: 8, lbl: 'Septembre' },
    { val: 9, lbl: 'Octobre' }, { val: 10, lbl: 'Novembre' }, { val: 11, lbl: 'Décembre' }
  ];
  daysList = Array.from({ length: 31 }, (_, i) => i + 1);

  loading = false;

  totalRdv = 0;
  totalMonth = 0;
  totalConfirmed = 0;
  totalPending = 0;
  totalCancelled = 0;
  lastUpdate = '—';
  peakMonthText = 'Aucun';

  donutChart: any;
  lineChart: any;
  specialtiesData: { name: string; count: number; percent: number; color: string }[] = [];

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.updateLastUpdate();
    this.loadRdv();
  }

  ngAfterViewInit() {
    this.initCharts();
  }

  ngOnDestroy() {
    this.donutChart?.destroy();
    this.lineChart?.destroy();
  }

  updateLastUpdate() {
    const d = new Date();
    this.lastUpdate = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  loadRdv() {
    this.loading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/admin/rendezvous`).subscribe({
      next: (data) => {
        this.rdvList = this.normalizeRdv(data || []);
        this.applyFilters();
        this.loading = false;
        this.updateLastUpdate();
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadRdvFromMedecins();
      }
    });
  }

  loadRdvFromMedecins() {
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: (medecins) => {
        const ids = (medecins || []).map(m => m.id || m._id).filter(Boolean).slice(0, 30);
        if (ids.length === 0) {
          this.rdvList = [];
          this.loading = false;
          this.applyFilters();
          this.cdr.detectChanges();
          return;
        }
        let pending = ids.length;
        const all: any[] = [];
        ids.forEach(medecinId => {
          this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${medecinId}`).subscribe({
            next: (rdvs) => {
              const medecin = (medecins || []).find(m => (m.id || m._id) === medecinId);
              (rdvs || []).forEach((r: any) => {
                all.push({
                  ...r,
                  medecinNom: medecin?.nom,
                  specialite: r.specialite || medecin?.specialite
                });
              });
              pending--;
              if (pending <= 0) {
                const seen = new Set<string>();
                this.rdvList = this.normalizeRdv(all).filter(r => {
                  const key = `${r.id || r.dateRdv || r.date}-${r.medecinId || r.medecin?.id}-${r.patientId || r.patient?.id}`;
                  if (seen.has(key)) return false;
                  seen.add(key);
                  return true;
                });
                this.loading = false;
                this.updateLastUpdate();
                this.applyFilters();
                this.cdr.detectChanges();
              }
            },
            error: () => {
              pending--;
              if (pending <= 0) {
                this.rdvList = this.normalizeRdv(all);
                this.loading = false;
                this.updateLastUpdate();
                this.applyFilters();
                this.cdr.detectChanges();
              }
            }
          });
        });
      },
      error: () => {
        this.rdvList = [];
        this.filteredRdv = [];
        this.loading = false;
        this.updateLastUpdate();
        this.applyFilters();
        this.cdr.detectChanges();
      }
    });
  }

  normalizeRdv(arr: any[]): any[] {
    return arr.map(r => ({
      ...r,
      patientNom: r.patientNom || r.patient?.nom,
      medecinNom: r.medecinNom || (r.medecin?.nom ? 'Dr. ' + r.medecin.nom : null),
      specialite: r.specialite || r.medecin?.specialite || 'Non spécifié'
    }));
  }

  setFilterRange(range: string) {
    this.filterRange = range;
    this.applyFilters();
  }

  applyFilters() {
    let list = [...this.rdvList];
    const now = new Date();

    list = list.filter(r => {
      const d = new Date(r.dateRdv || r.date || r.createdAt);
      if (!d || isNaN(d.getTime())) return true;

      if (this.filterRange === 'year') {
        return d.getFullYear() === now.getFullYear();
      }
      if (this.filterRange === 'month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (this.filterRange === 'week') {
        const diff = Math.abs(now.getTime() - d.getTime());
        return diff <= 7 * 24 * 60 * 60 * 1000;
      }
      if (this.filterRange === 'today') {
        return d.toDateString() === now.toDateString();
      }
      if (this.filterRange === 'custom') {
        if (this.customYear !== '' && d.getFullYear() !== Number(this.customYear)) return false;
        if (this.customMonth !== '' && d.getMonth() !== Number(this.customMonth)) return false;
        if (this.customDay !== '' && d.getDate() !== Number(this.customDay)) return false;
        return true;
      }
      return true;
    });

    this.filteredRdv = list;
    this.updateStats();

    setTimeout(() => {
      this.updateCharts();
    }, 50);

    this.cdr.detectChanges();
  }

  updateStats() {
    this.totalRdv = this.filteredRdv.length;
    this.totalConfirmed = 0;
    this.totalPending = 0;
    this.totalCancelled = 0;
    this.totalMonth = 0;

    const counts: { [key: string]: number } = {};
    const displayNames: { [key: string]: string } = {};
    const now = new Date();

    this.filteredRdv.forEach(r => {
      const s = (r.statut || '').toUpperCase();
      if (s === 'CONFIRME') this.totalConfirmed++;
      else if (s === 'EN_ATTENTE') this.totalPending++;
      else if (s === 'ANNULE') this.totalCancelled++;

      const d = new Date(r.dateRdv || r.date || r.createdAt);
      if (d && !isNaN(d.getTime()) && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        this.totalMonth++;
      }

      const rawSpec = (r.specialite || r.medecin?.specialite || 'Médecine Générale').trim();
      const key = rawSpec.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!displayNames[key] || (rawSpec !== rawSpec.toLowerCase() && displayNames[key] === displayNames[key].toLowerCase())) {
        displayNames[key] = rawSpec.charAt(0).toUpperCase() + rawSpec.slice(1);
      }
      counts[key] = (counts[key] || 0) + 1;
    });

    const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);

    this.specialtiesData = sorted.map((key) => {
      const count = counts[key];
      const name = displayNames[key];
      return {
        name,
        count,
        percent: this.totalRdv > 0 ? Math.round((count / this.totalRdv) * 100) : 0,
        color: this.getSpecColor(name)
      };
    }).slice(0, 7);
  }

  initCharts() {
    if (typeof document === 'undefined') return;
    const donutCtx = document.getElementById('specialtyDonutChart') as HTMLCanvasElement;
    if (donutCtx) {
      this.donutChart?.destroy();
      this.donutChart = new Chart(donutCtx, {
        type: 'doughnut',
        data: {
          labels: [],
          datasets: [{
            data: [],
            backgroundColor: [],
            borderWidth: 3,
            borderColor: '#FFFFFF',
            hoverOffset: 8,
            hoverBorderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          layout: { padding: 8 },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: true,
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

    const lineCtx = document.getElementById('evolutionLineChart') as HTMLCanvasElement;
    if (lineCtx) {
      this.lineChart?.destroy();
      this.lineChart = new Chart(lineCtx, {
        type: 'line',
        data: {
          labels: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'],
          datasets: [{
            label: 'Rendez-vous',
            data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            borderColor: '#1565C0',
            backgroundColor: 'rgba(21, 101, 192, 0.10)',
            borderWidth: 2.5,
            tension: 0.36,
            fill: true,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: '#1565C0',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: '#EEF2F7' },
              ticks: { color: '#64748B', precision: 0 },
              border: { display: false }
            },
            x: {
              grid: { display: false },
              ticks: { color: '#64748B' },
              border: { display: false }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: true,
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

    setTimeout(() => {
      this.updateCharts();
    }, 200);
  }

  updateCharts() {
    if (this.donutChart) {
      this.donutChart.data.labels = this.specialtiesData.map(s => s.name);
      this.donutChart.data.datasets[0].data = this.specialtiesData.map(s => s.count);
      this.donutChart.data.datasets[0].backgroundColor = this.specialtiesData.map(s => s.color);
      this.donutChart.update();
    }

    if (this.lineChart) {
      const monthlyData = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      const nowYear = new Date().getFullYear();
      this.filteredRdv.forEach(r => {
        const d = new Date(r.dateRdv || r.date || r.createdAt);
        if (d && !isNaN(d.getTime()) && d.getFullYear() === nowYear) {
          monthlyData[d.getMonth()] += 1;
        }
      });

      this.lineChart.data.datasets[0].data = monthlyData;
      this.lineChart.update();

      const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
      let maxVal = 0;
      let maxIdx = -1;
      monthlyData.forEach((val, idx) => {
        if (val > maxVal) { maxVal = val; maxIdx = idx; }
      });
      if (maxIdx >= 0) {
        this.peakMonthText = `${months[maxIdx]} ${nowYear} (${maxVal} RDV)`;
      } else {
        this.peakMonthText = 'Aucun';
      }
      this.cdr.detectChanges();
    }
  }

  getSpecColor(specialite: string): string {
    if (!specialite) return '#1565C0';
    const s = specialite.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (s.includes('cardio')) return '#DC2626';
    if (s.includes('dent')) return '#0284C7';
    if (s.includes('derm')) return '#D97706';
    if (s.includes('pediatr') || s.includes('pediat')) return '#EAB308';
    if (s.includes('general') || s.includes('interne')) return '#0F9D58';
    if (s.includes('gynec')) return '#DB2777';
    if (s.includes('neuro')) return '#7C3AED';
    if (s.includes('ophtalm')) return '#00A6A6';
    if (s.includes('orthop')) return '#0891B2';
    if (s.includes('psychi')) return '#64748B';
    if (s.includes('orl')) return '#F59E0B';
    if (s.includes('urol')) return '#2563EB';
    if (s.includes('endocrin')) return '#10B981';
    if (s.includes('rhumato')) return '#4F46E5';
    if (s.includes('gastro')) return '#EA580C';
    if (s.includes('pneumo')) return '#0EA5E9';
    if (s.includes('oncol')) return '#BE123C';
    if (s.includes('radio')) return '#475569';
    if (s.includes('anest')) return '#4338CA';
    if (s.includes('chirur')) return '#0F766E';
    if (s.includes('nephro')) return '#C2410C';
    if (s.includes('hemato')) return '#B91C1C';
    return '#1565C0';
  }
}
