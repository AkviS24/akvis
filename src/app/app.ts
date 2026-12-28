import { Component, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './layout/header/header';
import { Footer } from './layout/footer/footer';
import { AuthDialog } from './shared/components/auth-dialog/auth-dialog';
import { StatusDialog } from './shared/components/status-dialog/status-dialog';
import { CookieConsent } from './shared/components/cookie-consent/cookie-consent';
import { AuthService } from './shared/services/auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, AuthDialog, StatusDialog, CookieConsent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('akvis');
  private readonly auth = inject(AuthService);

  constructor() {
    this.auth.restoreSession();
  }
}
