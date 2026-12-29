import { Component, OnInit, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { LoginFormComponent } from './login-form/login-form.component';
import { SignupFormComponent } from './signup-form/signup-form.component';
import { PasswordFormComponent } from './password-form/password.component';
import { IconComponent } from '../shared/components/icon/icon.component';
import { MedicalIllustrationComponent } from '../shared/components/medical-illustration/medical-illustration.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    LoginFormComponent,
    SignupFormComponent,
    PasswordFormComponent,
    IconComponent,
    MedicalIllustrationComponent
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.css'],
  encapsulation: ViewEncapsulation.None
})
export class LoginComponent implements OnInit {
  activeTab: 'login' | 'signup' | 'forgot' = 'login';

  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const tab = params['tab'];
      if (tab === 'signup' || tab === 'forgot' || tab === 'login') {
        this.activeTab = tab;
      }
    });
  }

  switchTab(tab: 'login' | 'signup' | 'forgot') {
    this.activeTab = tab;
  }
}
