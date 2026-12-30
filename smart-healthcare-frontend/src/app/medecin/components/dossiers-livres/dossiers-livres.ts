import { Component, OnInit, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-dossiers-livres',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './dossiers-livres.html',
  styleUrl: './dossiers-livres.css'
})
export class DossiersLivresComponent implements OnInit {
  @Output() navigateTo = new EventEmitter<{ section: string; data?: any }>();
  @Output() unreadCountChange = new EventEmitter<number>();

  medecinId: string = '';
  tab: 'received' | 'sent' = 'received';
  searchTerm: string = '';
  loading: boolean = false;

  receivedList: any[] = [];
  sentList: any[] = [];
  selectedItem: any = null;
  lightboxImage: any = null;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        this.medecinId = u.userId || u.id || u._id || '';
      }
    }
    this.loadAll();
  }

  loadAll() {
    if (!this.medecinId) return;
    this.loading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/received/${this.medecinId}`).subscribe({
      next: (data) => {
        this.receivedList = data || [];
        const unread = this.receivedList.filter(d => !d.lu).length;
        this.unreadCountChange.emit(unread);
        if (this.tab === 'received' && !this.selectedItem && this.receivedList.length > 0) {
          this.selectItem(this.receivedList[0]);
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });

    this.http.get<any[]>(`${environment.apiUrl}/api/delivered-dossiers/sent/${this.medecinId}`).subscribe({
      next: (data) => {
        this.sentList = data || [];
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  switchTab(nextTab: 'received' | 'sent') {
    this.tab = nextTab;
    const list = this.filteredList();
    this.selectedItem = list.length ? list[0] : null;
  }

  currentList(): any[] {
    return this.tab === 'received' ? this.receivedList : this.sentList;
  }

  filteredList(): any[] {
    const q = this.searchTerm.trim().toLowerCase();
    const list = this.currentList();
    if (!q) return list;
    return list.filter(d =>
      (d.patientNom || '').toLowerCase().includes(q) ||
      (d.fromMedecinNom || '').toLowerCase().includes(q) ||
      (d.toMedecinNom || '').toLowerCase().includes(q) ||
      (d.motifTransfert || '').toLowerCase().includes(q)
    );
  }

  get unreadReceivedCount(): number {
    return this.receivedList.filter(d => !d.lu).length;
  }

  selectItem(item: any) {
    this.selectedItem = item;
    if (this.tab === 'received' && item && !item.lu && item.id) {
      item.lu = true;
      this.unreadCountChange.emit(this.unreadReceivedCount);
      this.http.put<any>(`${environment.apiUrl}/api/delivered-dossiers/${item.id}/read`, {}).subscribe({
        next: (updated) => {
          Object.assign(item, updated);
          this.unreadCountChange.emit(this.unreadReceivedCount);
          this.cdr.detectChanges();
        },
        error: () => {}
      });
    }
  }

  chatWithColleague(item: any) {
    const partnerId = this.tab === 'received' ? item.fromMedecinId : item.toMedecinId;
    if (!partnerId) return;
    this.navigateTo.emit({ section: 'messagerie', data: { partnerId } });
  }

  getScanUrl(url: string): string {
    if (!url) return '';
    return url.startsWith('http') ? url : `${environment.apiUrl}${url}`;
  }

  isPdfScan(img: any): boolean {
    return (img?.contentType || '').toLowerCase().includes('pdf');
  }

  formatDate(iso: string): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  urgencyLabel(u: string): string {
    if (u === 'URGENT') return 'Urgent';
    if (u === 'PRIORITAIRE') return 'Prioritaire';
    return 'Standard';
  }
}
