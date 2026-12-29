import { Component, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class SidebarComponent implements OnChanges {
  @Output() sectionChange = new EventEmitter<string>();
  @Output() closeDrawer = new EventEmitter<void>();
  @Input() currentSection: string = 'accueil';
  @Input() unreadCount: number = 0;
  @Input() unreadChatCount: number = 0;
  @Input() isOpen: boolean = false;

  activeSection: string = 'accueil';

  menuItems = [
    { id: 'accueil',     icon: 'home',           label: 'Accueil' },
    { id: 'rdv',         icon: 'calendar',       label: 'Rendez-vous' },
    { id: 'messagerie',  icon: 'message-square', label: 'Messagerie' },
    { id: 'ordonnances', icon: 'pill',           label: 'Mes Ordonnances' },
    { id: 'pilulier',    icon: 'calendar-check', label: 'Pilulier & Rappels' },
    { id: 'passport',    icon: 'shield-check',   label: 'Passeport Santé' },
    { id: 'historique',  icon: 'clipboard-list', label: 'Historique Médical' },
    { id: 'diagnostic',  icon: 'brain-circuit',  label: 'Assistant Diagnostic IA' },
    { id: 'copilot',     icon: 'activity',       label: 'Carte Corporelle IA' }
  ];

  settingsItems = [
    { id: 'profile',       icon: 'user',    label: 'Mon Profil' },
    { id: 'notifications', icon: 'bell',    label: 'Notifications' },
    { id: 'logout',        icon: 'log-out', label: 'Déconnexion' }
  ];

  ngOnChanges(changes: SimpleChanges) {
    if (changes['currentSection']) {
      this.activeSection = this.currentSection;
    }
  }

  selectSection(sectionId: string) {
    this.activeSection = sectionId;
    this.sectionChange.emit(sectionId);
    this.closeDrawer.emit();
  }
}
