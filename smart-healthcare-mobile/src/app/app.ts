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
    .m-app-backdrop{min-height:100vh;width:100%;background:#F4F7FB;display:flex;justify-content:center}
    .m-phone-stage{position:relative;width:100%;min-height:100vh;background:#F4F7FB;transform:translateZ(0)}
    @media(min-width:600px){
      .m-app-backdrop{background:radial-gradient(circle at top,#E0EBFF 0%,#EEF3FA 45%,#E6ECF5 100%);padding:14px 0}
      .m-phone-stage{max-width:440px;min-height:calc(100vh - 28px);max-height:calc(100vh - 28px);border-radius:32px;overflow:hidden;box-shadow:0 24px 64px rgba(15,23,42,.18),0 0 0 8px #0F172A;background:#F4F7FB}
    }
  `]
})
export class AppComponent {}
