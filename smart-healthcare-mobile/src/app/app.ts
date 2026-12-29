import { Component } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  template: `
    <div class="m-app-backdrop">
      <div class="m-phone-stage">
        <ion-app><ion-router-outlet></ion-router-outlet></ion-app>
      </div>
    </div>
  `,
  styles: [`
    .m-app-backdrop{min-height:100vh;width:100%;background:var(--sh-bg);display:flex;justify-content:center}
    .m-phone-stage{position:relative;width:100%;min-height:100vh;background:var(--sh-bg);transform:translateZ(0)}
    @media(min-width:600px){
      .m-app-backdrop{background:radial-gradient(circle at top,#E0E7FF 0%,#EEF2FF 45%,#E2E8F0 100%);padding:16px 0}
      .m-phone-stage{max-width:430px;min-height:calc(100vh - 32px);max-height:calc(100vh - 32px);border-radius:38px;overflow:hidden;box-shadow:0 28px 72px rgba(15,23,42,.18),0 0 0 8px #0F172A;background:var(--sh-bg)}
    }
  `]
})
export class AppComponent {}
