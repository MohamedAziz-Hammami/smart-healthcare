import { Component, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-medecin-sidebar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './medecin-sidebar.html',
  styleUrl: './medecin-sidebar.css'
})
export class MedecinSidebarComponent implements OnChanges {
  @Output() sectionChange = new EventEmitter<string>();
  @Output() closeDrawer = new EventEmitter<void>();
  @Input() currentSection: string = 'dashboard';
  @Input() unreadCount: number = 0;
  @Input() unreadChatCount: number = 0;
  @Input() pendingRdvCount: number = 0;
  @Input() pendingRequestCount: number = 0;
  @Input() deliveredUnreadCount: number = 0;
  @Input() isOpen: boolean = false;

  activeSection: string = 'dashboard';

  ngOnChanges(changes: SimpleChanges) {
    if (changes['currentSection']) {
      this.activeSection = this.currentSection;
    }
  }

  navigate(section: string) {
    this.activeSection = section;
    this.sectionChange.emit(section);
    this.closeDrawer.emit();
  }
}
