import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { forkJoin } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import jsPDF from 'jspdf';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

Chart.register(...registerables);

@Component({
  selector: 'app-rapports-statistiques',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './rapports-statistiques.html',
  styleUrl: './rapports-statistiques.css'
})
export class RapportsStatistiquesComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() stats: any = {};
  @ViewChild('activityCanvas') activityCanvas!: ElementRef<HTMLCanvasElement>;

  medecins: any[] = [];
  specialtyStats: any[] = [];
  allRdvs: any[] = [];
  lastUpdateText: string = '';
  reportsGenerated = 0;
  hasActivityData = false;
  confirmationRate = '0%';
  topSpecialtyName = '—';
  topSpecialtyCount = 0;
  peakMonthLabel = '—';
  peakMonthCount = 0;

  totalMedecins = 0;
  totalPatients = 0;

  filterMode: 'all' | 'year' | 'month' = 'all';
  selectedYear: number = new Date().getFullYear();
  selectedMonth: number = new Date().getMonth() + 1;
  availableYears: number[] = [];
  isLoading = true;

  downloading: string | null = null;
  toast: { type: 'success' | 'error' | 'info'; message: string } | null = null;
  private activityChart: Chart | null = null;

  constructor(private http: HttpClient, private titleService: Title, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.titleService.setTitle('Centre de Rapports');
    if (typeof localStorage !== 'undefined') {
      this.reportsGenerated = parseInt(localStorage.getItem('shReportsGenerated') || '0', 10);
    }
    this.lastUpdateText = this.buildLastUpdateText();
    this.isLoading = true;

    forkJoin({
      stats: this.http.get<any>(`${environment.apiUrl}/api/admin/stats`),
      rdvs: this.http.get<any[]>(`${environment.apiUrl}/api/admin/rdv`)
    }).subscribe({
      next: (data) => {
        this.stats = data.stats || {};
        this.totalMedecins = this.stats.totalMedecins || 0;
        this.totalPatients = this.stats.totalPatients || 0;
        this.allRdvs = data.rdvs || [];

        this.computeInsights();
        this.lastUpdateText = this.buildLastUpdateText();
        this.buildAvailableYears();
        this.isLoading = false;
        this.cdr.detectChanges();
        setTimeout(() => this.buildActivityChart(), 0);

        this.loadCentreData();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngAfterViewInit() {}

  ngOnDestroy() {
    this.activityChart?.destroy();
  }

  showToast(type: 'success' | 'error' | 'info', message: string) {
    this.toast = { type, message };
    setTimeout(() => {
      if (this.toast?.message === message) {
        this.toast = null;
      }
    }, 3800);
  }

  loadCentreData() {
    this.http.get<any[]>(`${environment.apiUrl}/api/admin/medecins`).subscribe(med => this.medecins = med || []);
    this.http.get<any[]>(`${environment.apiUrl}/api/admin/stats/by-specialite`).subscribe(sp => this.specialtyStats = sp || []);
  }

  get filteredRdvs(): any[] {
    if (this.filterMode === 'all') return this.allRdvs;
    return this.allRdvs.filter(r => {
      const d = this.extractRdvDate(r);
      if (!d) return false;
      const [y, m] = d.split('-').map(Number);
      if (this.filterMode === 'year') return y === Number(this.selectedYear);
      if (this.filterMode === 'month') return y === Number(this.selectedYear) && m === Number(this.selectedMonth);
      return true;
    });
  }

  buildAvailableYears(): void {
    const years = new Set<number>();
    this.allRdvs.forEach(r => {
      const d = this.extractRdvDate(r);
      if (d) years.add(parseInt(d.split('-')[0], 10));
    });
    if (years.size === 0) years.add(new Date().getFullYear());
    this.availableYears = Array.from(years).sort((a, b) => b - a);
  }

  onFilterChange(): void {
    this.buildAvailableYears();
    this.computeInsights();
    if (this.activityChart) {
      this.activityChart.destroy();
      this.activityChart = null;
    }
    this.cdr.detectChanges();
    this.buildActivityChart();
  }

  getPeriodLabel(): string {
    if (this.filterMode === 'all') return 'Toutes les périodes';
    if (this.filterMode === 'year') return `Année ${this.selectedYear}`;
    const months = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    return `${months[Number(this.selectedMonth) - 1]} ${this.selectedYear}`;
  }

  private buildLastUpdateText(): string {
    const now = new Date();
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const day = String(now.getDate()).padStart(2, '0');
    const month = months[now.getMonth()];
    const year = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `Mis à jour le ${day} ${month} ${year} à ${hh}:${mm}`;
  }

  getMetricValue(key: string): number {
    if (!this.stats) return 0;
    const value = this.stats[key];
    return typeof value === 'number' ? value : 0;
  }

  incrementReportCount(): void {
    if (typeof localStorage === 'undefined') {
      this.reportsGenerated += 1;
      return;
    }
    const current = parseInt(localStorage.getItem('shReportsGenerated') || '0', 10);
    localStorage.setItem('shReportsGenerated', String(current + 1));
    this.reportsGenerated = current + 1;
  }

  generateDashboardPDF(): void {
    if (!this.areReportDataReady() || !this.stats || this.stats.totalRdv === undefined) {
      this.showToast('info', 'Données en cours de chargement. Veuillez réessayer dans un instant.');
      return;
    }

    this.incrementReportCount();

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 18;

    doc.setFillColor(21, 101, 192);
    doc.rect(0, 0, pageW, 38, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Smart Healthcare', margin, 16);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Système de Gestion des Rendez-vous Médicaux', margin, 24);

    doc.setFontSize(9);
    doc.text('DOCUMENT OFFICIEL', pageW - margin, 16, { align: 'right' });
    doc.text('CONFIDENTIEL — USAGE INTERNE', pageW - margin, 22, { align: 'right' });

    doc.setTextColor(23, 43, 77);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Tableau de Bord Synthèse', margin, 52);

    doc.setDrawColor(0, 166, 166);
    doc.setLineWidth(0.8);
    doc.line(margin, 56, pageW - margin, 56);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    const now = new Date();
    doc.text(`Généré le ${now.toLocaleDateString('fr-FR')} à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, margin, 63);
    doc.text('Administrateur: Console Administration  |  Plateforme: Smart Healthcare', margin, 69);
    doc.text('Données anonymisées — Conformité RGPD 2016/679', margin, 75);

    let y = 90;

    doc.setFillColor(232, 241, 252);
    doc.roundedRect(margin, y - 6, pageW - margin * 2, 8, 2, 2, 'F');
    doc.setTextColor(21, 101, 192);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('INDICATEURS CLÉS DE LA PLATEFORME', margin + 4, y);
    y += 12;

    const kpis = [
      ['Utilisateurs totaux', String(this.stats.totalUsers ?? 0)],
      ['Patients actifs', String(this.stats.totalPatients ?? 0)],
      ['Médecins actifs', String(this.stats.totalMedecins ?? 0)],
      ['Total Rendez-vous', String(this.stats.totalRdv ?? 0)],
      ['RDV Confirmés', String(this.stats.confirmedRdv ?? 0)],
      ['RDV Annulés', String(this.stats.cancelledRdv ?? 0)],
      ['En Attente', String(this.stats.pendingRdv ?? 0)],
      ["RDV Aujourd'hui", String(this.stats.rdvToday ?? 0)]
    ];

    const colW = (pageW - margin * 2) / 2 - 4;
    kpis.forEach((kpi, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = margin + col * (colW + 8);
      const ky = y + row * 18;

      doc.setFillColor(245, 248, 252);
      doc.roundedRect(x, ky - 5, colW, 14, 2, 2, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, ky - 5, colW, 14, 2, 2, 'S');

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(kpi[0].toUpperCase(), x + 4, ky + 1);

      doc.setTextColor(23, 43, 77);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(kpi[1], x + 4, ky + 9);
    });
    y += Math.ceil(kpis.length / 2) * 18 + 14;

    doc.setFillColor(232, 241, 252);
    doc.roundedRect(margin, y - 6, pageW - margin * 2, 8, 2, 2, 'F');
    doc.setTextColor(21, 101, 192);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('RÉPARTITION PAR SPÉCIALITÉ', margin + 4, y);
    y += 12;

    const total = this.stats.totalRdv || 1;
    this.specialtyStats.forEach((s, i) => {
      const pct = Math.round((s.count / total) * 100);
      doc.setTextColor(23, 43, 77);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`${s.specialite}`, margin + 2, y);
      doc.text(`${s.count} RDV`, margin + 80, y);
      doc.text(`${pct}%`, margin + 110, y);

      doc.setFillColor(226, 232, 240);
      doc.rect(margin + 120, y - 3.5, 50, 4, 'F');
      doc.setFillColor(0, 166, 166);
      doc.rect(margin + 120, y - 3.5, (50 * pct) / 100, 4, 'F');

      y += 9;
      if (y > 265 && i < this.specialtyStats.length - 1) {
        doc.addPage();
        y = 20;
      }
    });

    doc.setFillColor(21, 101, 192);
    doc.rect(0, 282, pageW, 15, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('Smart Healthcare — Document confidentiel — Usage interne uniquement', margin, 291);
    doc.text(`Page 1  |  ${now.toLocaleDateString('fr-FR')}`, pageW - margin, 291, { align: 'right' });

    doc.save(`tableau-de-bord-${now.toLocaleDateString('fr-FR').replace(/\//g, '-')}.pdf`);
    this.showToast('success', 'Rapport de synthèse téléchargé.');
  }

  generateMedecinsPDF(): void {
    if (!this.medecins || this.medecins.length === 0) {
      this.showToast('info', 'Données médecins en cours de chargement.');
      return;
    }

    this.incrementReportCount();

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 15;
    const now = new Date();

    const addHeader = (pageNum: number) => {
      doc.setFillColor(21, 101, 192);
      doc.rect(0, 0, pageW, 32, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('Smart Healthcare — Rapport des Médecins', margin, 14);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Généré le ${now.toLocaleDateString('fr-FR')} à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}  |  Page ${pageNum}`, margin, 24);
      doc.text(`Total: ${this.medecins.length} médecins`, pageW - margin, 24, { align: 'right' });
    };

    addHeader(1);

    let y = 44;
    doc.setFillColor(232, 241, 252);
    doc.roundedRect(margin, y, pageW - margin * 2, 18, 3, 3, 'F');
    doc.setTextColor(21, 101, 192);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`${this.medecins.length} médecins enregistrés sur la plateforme`, margin + 5, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.text('Liste complète des professionnels de santé actifs — Données administratives uniquement', margin + 5, y + 14);
    y += 26;

    doc.setFillColor(23, 43, 77);
    doc.rect(margin, y, pageW - margin * 2, 9, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    const colX = [margin + 2, margin + 45, margin + 85, margin + 115, margin + 140, margin + 165];
    const headers = ['NOM COMPLET', 'SPÉCIALITÉ', 'STATUT', 'TÉLÉPHONE', 'CABINET', 'EXP.'];
    headers.forEach((h, i) => doc.text(h, colX[i], y + 6));
    y += 11;

    let pageNum = 1;
    this.medecins.forEach((m, idx) => {
      if (y > 272) {
        doc.addPage();
        pageNum++;
        addHeader(pageNum);
        y = 44;
        doc.setFillColor(23, 43, 77);
        doc.rect(margin, y, pageW - margin * 2, 9, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        headers.forEach((h, i) => doc.text(h, colX[i], y + 6));
        y += 11;
      }

      if (idx % 2 === 0) {
        doc.setFillColor(245, 248, 252);
        doc.rect(margin, y - 1, pageW - margin * 2, 10, 'F');
      }

      doc.setTextColor(23, 43, 77);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      const nom = (m.nom || m.prenom ? `Dr. ${m.prenom || ''} ${m.nom || ''}`.trim() : 'N/A');
      doc.text(nom.substring(0, 22), colX[0], y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text((m.specialite || 'N/A').substring(0, 18), colX[1], y + 6);

      const statut = m.statut || (m.active ? 'ACTIF' : 'INACTIF');
      const isActif = statut === 'ACTIF' || m.statut === 'ACTIF';
      doc.setTextColor(isActif ? 15 : 220, isActif ? 157 : 38, isActif ? 88 : 38);
      doc.setFont('helvetica', 'bold');
      doc.text(statut, colX[2], y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(23, 43, 77);
      doc.text((m.telephone || m.phone || 'N/A').substring(0, 14), colX[3], y + 6);

      doc.setTextColor(100, 116, 139);
      doc.text((m.adresse_cabinet || m.adresseCabinet || m.cabinet || 'Non spécifié').substring(0, 15), colX[4], y + 6);

      const exp = m.annees_experience || m.anneesExperience || m.experience ? `${m.annees_experience || m.anneesExperience || m.experience} ans` : '-';
      doc.text(exp, colX[5], y + 6);

      y += 10;
    });

    doc.setFillColor(21, 101, 192);
    doc.rect(0, 282, pageW, 15, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.text('Smart Healthcare — Rapport des Médecins — Document confidentiel', margin, 291);
    doc.text(now.toLocaleDateString('fr-FR'), pageW - margin, 291, { align: 'right' });

    doc.save(`rapport-medecins-${now.toLocaleDateString('fr-FR').replace(/\//g, '-')}.pdf`);
    this.showToast('success', 'Rapport des médecins téléchargé.');
  }

  generateRdvPDF(): void {
    this.incrementReportCount();

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 18;
    const now = new Date();

    const total = this.filteredRdvs.length || this.stats.totalRdv || 0;
    const confirmed = this.filteredRdvs.filter(r => r.statut === 'CONFIRME').length || this.stats.confirmedRdv || 0;
    const cancelled = this.filteredRdvs.filter(r => r.statut === 'ANNULE').length || this.stats.cancelledRdv || 0;
    const pending = this.filteredRdvs.filter(r => r.statut === 'EN_ATTENTE').length || this.stats.pendingRdv || 0;

    doc.setFillColor(0, 166, 166);
    doc.rect(0, 0, pageW, 38, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Smart Healthcare', margin, 16);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Rapport des Rendez-vous', margin, 24);

    doc.setFontSize(9);
    doc.text('DOCUMENT OFFICIEL', pageW - margin, 16, { align: 'right' });
    doc.text('CONFIDENTIEL — USAGE INTERNE', pageW - margin, 22, { align: 'right' });

    doc.setTextColor(23, 43, 77);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Statistiques Globales des Rendez-vous', margin, 52);

    doc.setDrawColor(0, 166, 166);
    doc.setLineWidth(0.8);
    doc.line(margin, 56, pageW - margin, 56);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Généré le ${now.toLocaleDateString('fr-FR')} à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, margin, 63);
    doc.text('Données anonymisées — Conformité RGPD 2016/679', margin, 69);

    let y = 84;
    doc.setFillColor(230, 247, 247);
    doc.roundedRect(margin, y - 6, pageW - margin * 2, 8, 2, 2, 'F');
    doc.setTextColor(0, 133, 133);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('RÉPARTITION PAR STATUT', margin + 4, y);
    y += 12;

    const kpis = [
      ['Total Rendez-vous', String(total)],
      ['RDV Confirmés', String(confirmed)],
      ['RDV Annulés', String(cancelled)],
      ['En Attente', String(pending)]
    ];

    const colW = (pageW - margin * 2) / 2 - 4;
    kpis.forEach((kpi, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = margin + col * (colW + 8);
      const ky = y + row * 18;

      doc.setFillColor(245, 248, 252);
      doc.roundedRect(x, ky - 5, colW, 14, 2, 2, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, ky - 5, colW, 14, 2, 2, 'S');

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(kpi[0].toUpperCase(), x + 4, ky + 1);

      doc.setTextColor(23, 43, 77);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(kpi[1], x + 4, ky + 9);
    });

    y += Math.ceil(kpis.length / 2) * 18 + 14;

    doc.setFillColor(230, 247, 247);
    doc.roundedRect(margin, y - 6, pageW - margin * 2, 8, 2, 2, 'F');
    doc.setTextColor(0, 133, 133);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('DÉTAILS PAR SPÉCIALITÉ (DONNÉES AGRÉGÉES)', margin + 4, y);
    y += 12;

    if (this.specialtyStats.length === 0) {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text('Aucune donnée de spécialité disponible.', margin + 4, y);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(9);
      doc.text('Spécialité', margin, y);
      doc.text('Volume de RDVs', margin + 60, y);
      doc.text('Pourcentage', margin + 110, y);
      y += 6;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(margin, y - 4, pageW - margin, y - 4);
      y += 4;

      doc.setFont('helvetica', 'normal');
      this.specialtyStats.forEach((s) => {
        doc.setTextColor(23, 43, 77);
        doc.text(String(s.specialite), margin, y);

        const pct = Math.round((s.count / Math.max(total, 1)) * 100);
        doc.setTextColor(21, 101, 192);
        doc.text(String(s.count) + ' consultations', margin + 60, y);

        doc.setTextColor(100, 116, 139);
        doc.text(String(pct) + '% du volume', margin + 110, y);

        y += 8;
      });
    }

    doc.setFillColor(0, 166, 166);
    doc.rect(0, 282, pageW, 15, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('Smart Healthcare — Rapport Anonymisé', margin, 291);
    doc.text(`Page 1 | ${now.toLocaleDateString('fr-FR')}`, pageW - margin, 291, { align: 'right' });

    doc.save(`rapport-rdv-${now.toLocaleDateString('fr-FR').replace(/\//g, '-')}.pdf`);
    this.showToast('success', 'Rapport des rendez-vous téléchargé.');
  }

  generateMonthlyPDF(): void {
    if (!this.areReportDataReady()) {
      this.showToast('info', 'Données en cours de chargement. Veuillez patienter puis réessayer.');
      return;
    }

    this.incrementReportCount();

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 15;
    const now = new Date();
    const monthsFr = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    const monthsShort = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
      'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const currentMonth = monthsFr[now.getMonth()];
    const currentYear = now.getFullYear();

    doc.setFillColor(15, 157, 88);
    doc.rect(0, 0, pageW, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Smart Healthcare — Rapport Mensuel', margin, 14);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`${currentMonth} ${currentYear}  |  Généré le ${now.toLocaleDateString('fr-FR')}`, margin, 24);

    let y = 44;

    const thisMonthPrefix = `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthCount = this.filteredRdvs.filter((r) =>
      this.extractRdvDate(r)?.startsWith(thisMonthPrefix)).length || this.stats.rdvThisMonth || 0;

    doc.setFillColor(236, 253, 245);
    doc.roundedRect(margin, y, pageW - margin * 2, 28, 3, 3, 'F');
    doc.setDrawColor(167, 243, 208);
    doc.setLineWidth(0.5);
    doc.roundedRect(margin, y, pageW - margin * 2, 28, 3, 3, 'S');

    doc.setTextColor(15, 157, 88);
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.text(String(thisMonthCount), margin + 12, y + 18);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`rendez-vous en ${currentMonth} ${currentYear}`, margin + 28, y + 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Médecins actifs: ${this.stats.totalMedecins ?? 0}  |  Total plateforme: ${this.stats.totalRdv ?? 0} RDV`, margin + 28, y + 21);
    y += 38;

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(23, 43, 77);
    doc.text('Évolution de l\'activité (Toutes les périodes)', margin, y);
    y += 10;

    doc.setFillColor(23, 43, 77);
    doc.rect(margin, y, pageW - margin * 2, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('PÉRIODE', margin + 4, y + 7);
    doc.text('TOTAL RDV', margin + 55, y + 7);
    doc.text('CONFIRMÉS', margin + 95, y + 7);
    doc.text('ANNULÉS', margin + 130, y + 7);
    doc.text('ÉVOLUTION', margin + 165, y + 7);
    y += 12;

    const monthMap = new Map<string, number>();
    this.filteredRdvs.forEach((r) => {
      const rdvDate = this.extractRdvDate(r);
      if (!rdvDate || rdvDate.length < 7) return;
      const ym = rdvDate.slice(0, 7);
      monthMap.set(ym, (monthMap.get(ym) || 0) + 1);
    });

    const sortedMonths = Array.from(monthMap.keys()).sort();
    let prevCount = 0;

    if (sortedMonths.length === 0) {
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'italic');
      doc.text('Aucune donnée disponible.', margin + 4, y + 6);
    }

    sortedMonths.forEach((prefix, i) => {
      const [yr, mo] = prefix.split('-');
      const label = `${monthsShort[Number(mo) - 1]} ${yr}`;

      const monthRdvs = this.filteredRdvs.filter((r) => this.extractRdvDate(r)?.startsWith(prefix));
      const cnt = monthRdvs.length;
      const conf = monthRdvs.filter((r) => r.statut === 'CONFIRME').length;
      const ann = monthRdvs.filter((r) => r.statut === 'ANNULE').length;

      if (i % 2 === 0) {
        doc.setFillColor(245, 248, 252);
        doc.rect(margin, y - 1, pageW - margin * 2, 11, 'F');
      }

      doc.setTextColor(23, 43, 77);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(label, margin + 4, y + 7);

      doc.setFont('helvetica', 'normal');
      doc.text(String(cnt), margin + 65, y + 7, { align: 'right' });
      doc.setTextColor(15, 157, 88);
      doc.text(String(conf), margin + 105, y + 7, { align: 'right' });
      doc.setTextColor(220, 38, 38);
      doc.text(String(ann), margin + 140, y + 7, { align: 'right' });

      if (prevCount > 0) {
        const diff = cnt - prevCount;
        const pct = Math.round((diff / prevCount) * 100);
        doc.setTextColor(diff >= 0 ? 15 : 220, diff >= 0 ? 157 : 38, diff >= 0 ? 88 : 38);
        doc.setFont('helvetica', 'bold');
        doc.text(`${diff >= 0 ? '+' : ''}${pct}%`, margin + 185, y + 7, { align: 'right' });
      } else {
        doc.setTextColor(100, 116, 139);
        doc.text('—', margin + 185, y + 7, { align: 'right' });
      }

      prevCount = cnt;
      y += 11;

      if (y > 260 && i < sortedMonths.length - 1) {
        doc.addPage();
        y = 20;
      }
    });

    doc.setFillColor(15, 157, 88);
    doc.rect(0, 282, pageW, 15, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.text(`Smart Healthcare — Rapport Mensuel ${currentMonth} ${currentYear}`, margin, 291);
    doc.text(now.toLocaleDateString('fr-FR'), pageW - margin, 291, { align: 'right' });

    doc.save(`rapport-mensuel-${currentMonth}-${currentYear}.pdf`);
    this.showToast('success', 'Rapport mensuel téléchargé.');
  }

  buildActivityChart(): void {
    if (typeof document === 'undefined') return;
    setTimeout(() => {
      const canvasEl = this.activityCanvas?.nativeElement;
      if (!canvasEl) return;

      if (this.filteredRdvs.length === 0) {
        this.hasActivityData = false;
        return;
      }

      const monthMap = new Map<string, { total: number; confirmes: number; annules: number }>();
      this.filteredRdvs.forEach((r) => {
        const rdvDate = this.extractRdvDate(r);
        if (!rdvDate || rdvDate.length < 7) return;
        const ym = rdvDate.slice(0, 7);
        if (!monthMap.has(ym)) {
          monthMap.set(ym, { total: 0, confirmes: 0, annules: 0 });
        }
        const data = monthMap.get(ym)!;
        data.total++;
        if (r.statut === 'CONFIRME') data.confirmes++;
        if (r.statut === 'ANNULE') data.annules++;
      });

      if (monthMap.size === 0) {
        this.hasActivityData = false;
        return;
      }

      this.hasActivityData = true;
      this.cdr.detectChanges();
      const sortedMonths = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

      const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
      const labels = sortedMonths.map(([ym]) => {
        const [year, month] = ym.split('-');
        return `${monthNames[Number(month) - 1]} ${year}`;
      });

      const dataTotal = sortedMonths.map(([, data]) => data.total);
      const dataConf = sortedMonths.map(([, data]) => data.confirmes);
      const dataAnn = sortedMonths.map(([, data]) => data.annules);

      this.activityChart?.destroy();
      const ctx = canvasEl.getContext('2d');
      if (!ctx) return;

      this.activityChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Total RDV',
              data: dataTotal,
              backgroundColor: 'rgba(21, 101, 192, 0.85)',
              borderColor: '#1565C0',
              borderWidth: 1,
              borderRadius: 5
            },
            {
              label: 'Confirmés',
              data: dataConf,
              backgroundColor: 'rgba(15, 157, 88, 0.82)',
              borderColor: '#0F9D58',
              borderWidth: 1,
              borderRadius: 5
            },
            {
              label: 'Annulés',
              data: dataAnn,
              backgroundColor: 'rgba(220, 38, 38, 0.78)',
              borderColor: '#DC2626',
              borderWidth: 1,
              borderRadius: 5
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              beginAtZero: true,
              min: 0,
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
            legend: {
              display: true,
              position: 'bottom',
              labels: {
                color: '#475569',
                usePointStyle: true,
                pointStyle: 'circle',
                padding: 16
              }
            },
            tooltip: {
              backgroundColor: '#172B4D',
              titleColor: '#FFFFFF',
              bodyColor: '#E2E8F0',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x} RDV`
              }
            }
          }
        }
      });
      this.cdr.detectChanges();
    }, 60);
  }

  private areReportDataReady(): boolean {
    const hasStats = !!this.stats && this.stats.totalRdv !== undefined;
    const hasMedecins = this.medecins.length > 0;
    const hasSpecialties = this.specialtyStats.length > 0;
    const hasRdvs = this.filteredRdvs.length > 0;
    return hasStats && hasMedecins && hasSpecialties && hasRdvs;
  }

  private extractRdvDate(rdv: any): string {
    const rawDate = rdv?.date || rdv?.dateRdv || rdv?.createdAt;
    if (!rawDate) return '';

    if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      return rawDate.split('T')[0];
    }

    try {
      if (typeof rawDate === 'string' && rawDate.includes('/')) {
        const parts = rawDate.split('/');
        if (parts.length === 3 && parts[2].length === 4) {
          return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }

      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      }
    } catch {}
    return String(rawDate);
  }

  private computeInsights(): void {
    const totalRdv = this.filteredRdvs.length || Number(this.stats?.totalRdv ?? 0);
    const confirmedRdv = this.filteredRdvs.length > 0
      ? this.filteredRdvs.filter(r => r.statut === 'CONFIRME').length
      : Number(this.stats?.rdvConfirmes ?? 0);

    const rate = totalRdv > 0 ? Math.round((confirmedRdv / totalRdv) * 100) : 0;

    this.confirmationRate = `${rate}%`;
    this.stats.totalRdv = totalRdv;
    this.stats.confirmedRdv = confirmedRdv;
    this.stats.cancelledRdv = this.filteredRdvs.length > 0
      ? this.filteredRdvs.filter(r => r.statut === 'ANNULE').length
      : Number(this.stats?.rdvAnnules ?? 0);
    this.stats.pendingRdv = this.filteredRdvs.length > 0
      ? this.filteredRdvs.filter(r => r.statut === 'EN_ATTENTE').length
      : Number(this.stats?.rdvEnAttente ?? 0);

    const topSpecialty = [...this.specialtyStats]
      .sort((a, b) => Number(b?.count ?? 0) - Number(a?.count ?? 0))[0];
    this.topSpecialtyName = topSpecialty?.specialite || '—';
    this.topSpecialtyCount = Number(topSpecialty?.count ?? 0);

    const monthMap = new Map<string, number>();
    this.filteredRdvs.forEach((r) => {
      const rdvDate = this.extractRdvDate(r);
      if (!rdvDate || rdvDate.length < 7) return;
      const ym = rdvDate.slice(0, 7);
      monthMap.set(ym, (monthMap.get(ym) || 0) + 1);
    });

    if (monthMap.size === 0) {
      this.peakMonthLabel = '—';
      this.peakMonthCount = 0;
      this.hasActivityData = false;
      return;
    }

    const topMonth = [...monthMap.entries()].sort((a, b) => b[1] - a[1])[0];
    this.peakMonthCount = topMonth[1];
    this.peakMonthLabel = this.formatYearMonth(topMonth[0]);
    this.hasActivityData = true;
  }

  private formatYearMonth(yearMonth: string): string {
    const [year, month] = yearMonth.split('-');
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const monthIdx = Number(month) - 1;
    if (monthIdx < 0 || monthIdx > 11) return yearMonth;
    return `${months[monthIdx]} ${year}`;
  }
}
