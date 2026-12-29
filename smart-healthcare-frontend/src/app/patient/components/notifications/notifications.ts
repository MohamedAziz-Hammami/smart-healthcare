import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { stripEmojis } from '../../../shared/utils/text-utils';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css'
})
export class NotificationsComponent implements OnInit {
  notifications: any[] = [];
  userId: string = '';

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      this.userId = user.userId || user.id || user._id || '';
    }
    this.loadNotifications();
  }

  loadNotifications() {
    if (!this.userId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/notifications/user/${this.userId}`)
      .subscribe(data => {
        this.notifications = (data ?? []).map(n => ({
          ...n,
          titre: stripEmojis(n.titre),
          message: stripEmojis(n.message)
        }));
        this.cdr.detectChanges();
      });
  }

  get unreadCount(): number {
    return this.notifications.filter(n => !n.lu).length;
  }

  markAsRead(id: string) {
    this.http.put(`${environment.apiUrl}/api/notifications/${id}/lire`, {})
      .subscribe(() => this.loadNotifications());
  }

  markAllAsRead() {
    this.http.put(`${environment.apiUrl}/api/notifications/user/${this.userId}/lire-tout`, {})
      .subscribe(() => this.loadNotifications());
  }

  getTypeIcon(type: string): string {
    switch (type) {
      case 'BIENVENUE': return 'sparkles';
      case 'RDV_EN_ATTENTE': return 'calendar-clock';
      case 'RDV_CONFIRME': return 'calendar-check';
      case 'RDV_ANNULE': return 'calendar-x';
      default: return 'bell';
    }
  }

  formatDate(date: string): string {
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }
}
