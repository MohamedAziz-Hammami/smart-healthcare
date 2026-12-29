import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-recherche',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './recherche.html',
  styleUrl: './recherche.css'
})
export class RechercheComponent implements OnInit {
  @Output() navigateToRdv = new EventEmitter<any>();

  medecins: any[] = [];
  filteredMedecins: any[] = [];
  searchSpecialite: string = '';
  searchLocation: string = '';

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe(data => {
      this.medecins = data.filter(m => m.statut === 'ACTIF');
      this.filteredMedecins = this.medecins;
      this.cdr.detectChanges();
    });
  }

  filterMedecins() {
    this.filteredMedecins = this.medecins.filter(m => {
      const matchSpec = m.specialite?.toLowerCase().includes(this.searchSpecialite.toLowerCase()) || this.searchSpecialite === '';
      const matchLoc = m.adresseCabinet?.toLowerCase().includes(this.searchLocation.toLowerCase()) || this.searchLocation === '';
      return matchSpec && matchLoc;
    });
  }

  prendrRdv(medecin: any) {
    this.navigateToRdv.emit(medecin);
  }
}
