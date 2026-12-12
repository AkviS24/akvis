import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../shared/services/translation';
import { Lang } from '../../shared/services/translations';
import { AuthDialog as AuthDialogService } from '../../shared/services/auth-dialog';
import { AuthService } from '../../shared/services/auth';
import { StatusDialog as StatusDialogService } from '../../shared/services/status-dialog';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './header.scss',
})
export class Header {
  translate = inject(TranslationService);
  menuOpen = false;
  authDialog = inject(AuthDialogService);
  auth = inject(AuthService);
  statusDialog = inject(StatusDialogService);

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  setLang(lang: Lang): void {
    this.translate.setLang(lang);
  }

  openLogin(event: Event): void {
    event.preventDefault();
    this.menuOpen = false;
    this.authDialog.openLogin();
  }

  logout(event: Event): void {
    event.preventDefault();
    this.menuOpen = false;
    this.auth.logout().subscribe({
      next: () => this.statusDialog.showSuccess({
        de: this.translate.t().auth.logoutSuccess,
        en: 'You have been logged out successfully.',
      }),
      error: () => this.statusDialog.showError({
        de: this.translate.t().auth.logoutFailed,
        en: 'Logout failed. The server could not end your session. Please try again.',
      }),
    });
  }

  scrollToElement(id: string, event: Event): void {
    event.preventDefault();
    this.menuOpen = false;
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
