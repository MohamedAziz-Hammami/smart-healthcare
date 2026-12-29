import { Component, Input, Output, EventEmitter, OnInit, OnChanges, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { stripEmojis } from '../../../shared/utils/text-utils';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './header.html',
  styleUrl: './header.css'
})
export class HeaderComponent implements OnInit, OnChanges, OnDestroy {
  @Input() userName: string = '';
  @Input() userRole: string = 'Patient';
  @Input() unreadCount: number = 0;
  @Output() navigateTo = new EventEmitter<string>();
  @Output() allRead = new EventEmitter<void>();
  @Output() toggleSidebar = new EventEmitter<void>();

  showDropdown: boolean = false;
  notifications: any[] = [];
  userId: string = '';
  private intervalId: any;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user.role !== 'PATIENT') return;
      this.userId = user.userId || user.id || user._id || '';
    }
    this.loadNotifications();
    this.intervalId = setInterval(() => this.loadNotifications(), 30000);
  }

  ngOnChanges() {}

  ngOnDestroy() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  loadNotifications() {
    if (!this.userId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.userId}`)
      .subscribe({
        next: (data) => {
          this.notifications = (data ?? []).map(n => ({
            ...n,
            titre: stripEmojis(n.titre),
            message: stripEmojis(n.message)
          }));
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  toggleDropdown() {
    this.showDropdown = !this.showDropdown;
  }

  markAllAsRead() {
    if (!this.userId) return;
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.userId}/lire-tout`, {})
      .subscribe(() => {
        this.loadNotifications();
        this.showDropdown = false;
        this.allRead.emit();
      });
  }

  markAsRead(id: string) {
    this.http.put(`${environment.apiUrl}/api/notifications/${id}/lire`, {})
      .subscribe(() => this.loadNotifications());
  }

  onProfileClick() {
    this.showDropdown = false;
    this.navigateTo.emit('profile');
  }

  onNotifClick() {
    this.showDropdown = false;
    this.navigateTo.emit('notifications');
  }

  formatDate(date: string): string {
    const d = new Date(date);
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / 1000 / 60);
    if (diff < 1) return 'À l\'instant';
    if (diff < 60) return `Il y a ${diff} min`;
    if (diff < 1440) return `Il y a ${Math.floor(diff / 60)}h`;
    return `Il y a ${Math.floor(diff / 1440)} jour(s)`;
  }

  getTypeIcon(type: string): string {
    switch (type) {
      case 'BIENVENUE': return 'sparkles';
      case 'RDV_EN_ATTENTE': return 'calendar-clock';
      case 'RDV_CONFIRME': return 'calendar-check';
      case 'RDV_ANNULE': return 'calendar-x';
      case 'PRESCRIPTION': return 'pill';
      default: return 'bell';
    }
  }

  getInitials(): string {
    return this.userName?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'P';
  }
}
