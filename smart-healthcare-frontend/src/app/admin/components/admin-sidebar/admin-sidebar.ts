import { Component, Output, EventEmitter, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css'
})
export class AdminSidebarComponent implements OnChanges {
  @Output() sectionChange = new EventEmitter<string>();
  @Output() closeDrawer = new EventEmitter<void>();
  @Input() currentSection: string = 'dashboard';
  @Input() pendingMedecinsCount: number = 0;
  @Input() pendingReportsCount: number = 0;
  @Input() unreadCount: number = 0;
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
