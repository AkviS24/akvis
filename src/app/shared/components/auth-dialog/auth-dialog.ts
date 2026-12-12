import { Component, effect, inject, ChangeDetectionStrategy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, switchMap } from 'rxjs';

import { AuthDialog as AuthDialogService } from '../../services/auth-dialog';
import { AuthService } from '../../services/auth';
import { StatusDialog as StatusDialogService } from '../../services/status-dialog';
import { TranslationService } from '../../services/translation';
import { RegistrationConfirmation } from './registration-confirmation/registration-confirmation';

@Component({
  selector: 'app-auth-dialog',
  imports: [RegistrationConfirmation],
  templateUrl: './auth-dialog.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './auth-dialog.scss',
})
export class AuthDialog {
  authDialog = inject(AuthDialogService);
  auth = inject(AuthService);
  statusDialog = inject(StatusDialogService);
  translate = inject(TranslationService);

  isSubmitting = false;
  isForgotPassword = false;

  constructor() {
    effect(() => {
      if (this.authDialog.isOpen()) this.isForgotPassword = false;
    });
  }

  /** Switch the existing dialog to the password-reset request form. */
  showForgotPassword(): void {
    this.isForgotPassword = true;
  }

  /** Return from the password-reset request form to login. */
  backToLogin(): void {
    this.isForgotPassword = false;
  }

  /** Request a password-reset email and report the result to the user. */
  requestPasswordReset(email: string): void {
    this.isSubmitting = true;
    this.auth
      .getCsrfCookie()
      .pipe(
        switchMap(() => this.auth.requestPasswordReset(email)),
        finalize(() => (this.isSubmitting = false)),
      )
      .subscribe({
        next: () => this.statusDialog.showSuccess({
          de: 'Falls ein aktives Konto mit dieser E-Mail-Adresse existiert, wurde ein Link zum Zurücksetzen des Passworts versendet.',
          en: 'If an active account exists for this email address, a password reset link has been sent.',
        }),
        error: () => this.statusDialog.showError({
          de: 'Die Anfrage konnte nicht verarbeitet werden. Bitte versuche es später erneut.',
          en: 'The request could not be processed. Please try again later.',
        }),
      });
  }

  /** Authenticate the user and close the dialog after a successful login. */
  login(email: string, password: string): void {
    this.isSubmitting = true;

    this.auth
      .getCsrfCookie()
      .pipe(
        switchMap(() => this.auth.login({ email, password })),
        finalize(() => (this.isSubmitting = false)),
      )
      .subscribe({
        next: (response) => {
          this.statusDialog.showSuccess({
            de: 'Du wurdest erfolgreich angemeldet.',
            en: 'You have been logged in successfully.',
          });
          if (!this.authDialog.notifyLoginSuccess()) this.authDialog.close();
        },
        error: (error: HttpErrorResponse) => {
          this.statusDialog.showError(this.getErrorMessage(error, 'login'));
        },
      });
  }

  /** Confirm a password reset using the token held by the shared dialog. */
  confirmPasswordReset(password: string, passwordConfirm: string): void {
    const reset = this.authDialog.passwordReset();
    if (!reset || password !== passwordConfirm) {
      this.statusDialog.showError({
        de: 'Die Passwörter stimmen nicht überein.',
        en: 'The passwords do not match.',
      });
      return;
    }
    this.isSubmitting = true;
    this.auth
      .getCsrfCookie()
      .pipe(
        switchMap(() =>
          this.auth.confirmPasswordReset({ ...reset, password, password_confirm: passwordConfirm }),
        ),
        finalize(() => (this.isSubmitting = false)),
      )
      .subscribe({
        next: () => this.authDialog.showPasswordResetComplete(),
        error: () => this.statusDialog.showError({
          de: 'Das Passwort konnte nicht zurückgesetzt werden. Der Link ist möglicherweise ungültig oder abgelaufen.',
          en: 'The password could not be reset. The link may be invalid or expired.',
        }),
      });
  }

  /** Return to the login form after the password was reset successfully. */
  finishPasswordReset(): void {
    this.authDialog.openLogin();
    this.statusDialog.showSuccess({
      de: 'Dein Passwort wurde zurückgesetzt. Du kannst dich jetzt anmelden.',
      en: 'Your password has been reset successfully. You can now log in.',
    });
  }

  /** Register a new account and show the in-dialog confirmation on success. */
  register(email: string, username: string, password: string, passwordConfirm: string): void {
    this.isSubmitting = true;

    this.auth
      .getCsrfCookie()
      .pipe(
        switchMap(() =>
          this.auth.register({
            email,
            username,
            password,
            password_confirm: passwordConfirm,
          }),
        ),
        finalize(() => (this.isSubmitting = false)),
      )
      .subscribe({
        next: () => this.authDialog.showRegistrationComplete(),
        error: (error: HttpErrorResponse) => {
          this.statusDialog.showError(this.getErrorMessage(error, 'register'));
        },
      });
  }

  /** Resolve a backend authentication error into a localized user message. */
  private getErrorMessage(error: HttpErrorResponse, action: 'login' | 'register'): { de: string; en: string } {
    const response = error.error as Record<string, unknown> | null;

    const detail = response?.['detail'];
    const nonFieldErrors = response?.['non_field_errors'];

    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(nonFieldErrors) && typeof nonFieldErrors[0] === 'string'
          ? nonFieldErrors[0]
          : null;

    if (message === 'No active account found with the given credentials') {
      return {
        de: 'Anmeldung fehlgeschlagen. Bitte überprüfe deine Zugangsdaten oder aktiviere zuerst dein Konto.',
        en: 'Login failed. Please check your credentials or activate your account first.',
      };
    }

    if (message === 'Registration could not be completed.') {
      return {
        de: 'Registrierung nicht möglich. Bitte überprüfe deine Angaben.',
        en: 'Registration could not be completed. Please check your details.',
      };
    }

    if (message) {
      return { de: message, en: message };
    }

    return action === 'login'
      ? {
          de: 'Anmeldung fehlgeschlagen. Bitte überprüfe deine Eingaben.',
          en: 'Login failed. Please check your credentials.',
        }
      : {
          de: 'Registrierung fehlgeschlagen. Bitte überprüfe deine Eingaben.',
          en: 'Registration failed. Please check your details.',
        };
  }
}
