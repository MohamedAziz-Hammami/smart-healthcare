import { Component, EventEmitter, Input, Output, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-gestion-utilisateurs',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './gestion-utilisateurs.html',
  styleUrl: './gestion-utilisateurs.css'
})
export class GestionUtilisateursComponent implements OnInit, OnChanges {
  @Input() users: any[] = [];
  @Output() viewProfile = new EventEmitter<any>();
  @Output() openEdit = new EventEmitter<any>();
  @Output() deleteUser = new EventEmitter<any>();
  @Output() toggleStatut = new EventEmitter<any>();

  searchUser: string = '';
  filterRole: string = 'MEDECIN';
  filterStatut: string = '';
  filterSpecialite: string = '';
  specSearch: string = '';
  specDropOpen: boolean = false;
  viewMode: 'table' | 'cards' = 'table';
  specialites: string[] = [];

  ngOnInit() {
    this.extractSpecialites();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['users']) {
      this.extractSpecialites();
    }
  }

  get filteredSpecialites(): string[] {
    if (!this.specSearch) return this.specialites;
    const term = this.specSearch.toLowerCase();
    return this.specialites.filter(s => s.toLowerCase().includes(term));
  }

  extractSpecialites() {
    const specs = new Set<string>();
    (this.users || []).forEach(u => {
      if (u.role === 'MEDECIN' && u.specialite) {
        specs.add(u.specialite);
      }
    });
    this.specialites = Array.from(specs).sort();
  }

  selectSpec(s: string) {
    this.filterSpecialite = s;
    this.specDropOpen = false;
    this.specSearch = '';
  }

  clearSpec() {
    this.filterSpecialite = '';
    this.specDropOpen = false;
    this.specSearch = '';
  }

  onSearchChange(val: string) {
    this.searchUser = val;
  }

  onRoleChange(val: string) {
    this.filterRole = val;
    this.filterSpecialite = '';
  }

  onStatutChange(val: string) {
    this.filterStatut = val;
  }

  get filteredUsers() {
    return (this.users || []).filter((user) => {
      const matchRole = this.filterRole ? user.role === this.filterRole : true;
      const matchStatut = this.filterStatut ? user.statut === this.filterStatut : true;
      const term = this.searchUser.toLowerCase();
      const matchSearch =
        !term ||
        (user.nom && user.nom.toLowerCase().includes(term)) ||
        (user.email && user.email.toLowerCase().includes(term));
      const matchSpec =
        this.filterRole === 'MEDECIN' && this.filterSpecialite
          ? user.specialite === this.filterSpecialite
          : true;
      return matchRole && matchStatut && matchSearch && matchSpec;
    });
  }

  get usersCount() {
    return this.filteredUsers.length;
  }

  getInitials(nom: string): string {
    if (!nom) return '?';
    const parts = nom.trim().split(' ').filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  getRoleIcon(role: string): string {
    switch (role) {
      case 'ADMIN': return 'shield-check';
      case 'MEDECIN': return 'stethoscope';
      case 'PATIENT': return 'user';
      default: return 'user';
    }
  }

  getStatutIcon(statut: string): string {
    switch (statut) {
      case 'ACTIF': return 'check-circle';
      case 'INACTIF': return 'x-circle';
      case 'EN_ATTENTE': return 'clock';
      default: return 'info';
    }
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'ADMIN': return 'hc-badge-warning';
      case 'MEDECIN': return 'hc-badge-info';
      case 'PATIENT': return 'hc-badge-teal';
      default: return '';
    }
  }

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'ACTIF': return 'hc-badge-success';
      case 'INACTIF': return 'hc-badge-error';
      case 'EN_ATTENTE': return 'hc-badge-warning';
      default: return '';
    }
  }

  getAvatarColor(user: any): string {
    if (user.role === 'ADMIN') return 'linear-gradient(135deg, #172B4D, #1565C0)';
    if (user.role === 'PATIENT') return 'linear-gradient(135deg, #00A6A6, #0F766E)';
    if (user.role === 'MEDECIN') {
      if (!user.specialite) return 'linear-gradient(135deg, #1565C0, #00A6A6)';
      const s = user.specialite.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (s.includes('cardio')) return 'linear-gradient(135deg, #DC2626, #991B1B)';
      if (s.includes('dent')) return 'linear-gradient(135deg, #0284C7, #1E40AF)';
      if (s.includes('derm')) return 'linear-gradient(135deg, #EA580C, #C2410C)';
      if (s.includes('ped')) return 'linear-gradient(135deg, #D97706, #92400E)';
      if (s.includes('general') || s.includes('interne')) return 'linear-gradient(135deg, #0F9D58, #047857)';
      if (s.includes('gynec')) return 'linear-gradient(135deg, #DB2777, #9D174D)';
      if (s.includes('neuro')) return 'linear-gradient(135deg, #7C3AED, #5B21B6)';
      if (s.includes('ophtalm')) return 'linear-gradient(135deg, #0891B2, #155E75)';
      if (s.includes('orthop')) return 'linear-gradient(135deg, #1565C0, #0D47A1)';
      if (s.includes('psy')) return 'linear-gradient(135deg, #6366F1, #4338CA)';
      return 'linear-gradient(135deg, #1565C0, #00A6A6)';
    }
    return 'linear-gradient(135deg, #475569, #64748B)';
  }
}
