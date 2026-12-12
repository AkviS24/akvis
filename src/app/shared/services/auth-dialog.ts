import { Injectable, signal } from '@angular/core';
import type { BilingualMessage } from './status-dialog';

export type AuthMode = 'login' | 'register';

export type DemoProgressKey =
  | 'progressSessionVerified'
  | 'progressAssertionRequested'
  | 'progressAuthorizationAccepted'
  | 'progressCheckingStartup'
  | 'progressReady';

export interface DemoProgress {
  project: string;
  messages: DemoProgressKey[];
  readyUrl?: string;
  error?: BilingualMessage;
}

@Injectable({
  providedIn: 'root',
})
export class AuthDialog {
  isOpen = signal(false);
  isClosing = signal(false);
  mode = signal<AuthMode>('login');
  registrationComplete = signal(false);
  demoProgress = signal<DemoProgress | null>(null);
  passwordReset = signal<{ uid: string; token: string } | null>(null);
  passwordResetComplete = signal(false);
  activationResult = signal<boolean | null>(null);

  private animationTimeout?: ReturnType<typeof setTimeout>;
  private loginSuccessHandler?: () => void;
  private closeHandler?: () => void;
  private demoRetryHandler?: () => void;

  /** Register the one-time action to resume after a successful login. */
  setLoginSuccessHandler(handler?: () => void): void {
    this.loginSuccessHandler = handler;
  }

  /** Register cleanup for a demo dialog closed while it is loading. */
  setCloseHandler(handler?: () => void): void {
    this.closeHandler = handler;
  }

  /** Run the pending post-login action and report whether it handled the login. */
  notifyLoginSuccess(): boolean {
    if (!this.loginSuccessHandler) return false;
    const handler = this.loginSuccessHandler;
    this.loginSuccessHandler = undefined;
    handler();
    return true;
  }

  openLogin(): void {
    this.clearAnimationTimeout();
    this.isClosing.set(false);
    this.mode.set('login');
    this.registrationComplete.set(false);
    this.passwordReset.set(null);
    this.passwordResetComplete.set(false);
    this.activationResult.set(null);
    this.isOpen.set(true);
  }

  /** Open the shared dialog with a password-reset token from the email link. */
  openPasswordReset(uid: string, token: string): void {
    this.openLogin();
    this.passwordReset.set({ uid, token });
  }

  /** Show the result of an email activation in the shared dialog. */
  openActivationResult(success: boolean): void {
    this.openLogin();
    this.activationResult.set(success);
  }

  /** Mark the password-reset confirmation as complete inside the dialog. */
  showPasswordResetComplete(): void {
    this.passwordResetComplete.set(true);
    this.passwordReset.set(null);
  }

  openRegister(): void {
    this.registrationComplete.set(false);
    this.passwordReset.set(null);
    this.passwordResetComplete.set(false);
    this.activationResult.set(null);
    this.mode.set('register');
  }

  showLogin(): void {
    this.mode.set('login');
  }

  showRegistrationComplete(): void {
    this.registrationComplete.set(true);
  }

  startDemoProgress(project: string, message: DemoProgressKey): void {
    this.demoRetryHandler = undefined;
    this.demoProgress.set({ project, messages: [message] });
    this.isOpen.set(true);
  }

  updateDemoProgress(message: DemoProgressKey): void {
    const progress = this.demoProgress();
    if (!progress) return;
    this.demoProgress.set({
      ...progress,
      messages: [...progress.messages, message].slice(-6),
    });
  }

  /** Keep the dialog open and expose the ready URL for a direct user click. */
  markDemoReady(url: string, message: DemoProgressKey): void {
    const progress = this.demoProgress();
    if (!progress) return;
    this.demoRetryHandler = undefined;
    this.demoProgress.set({
      ...progress,
      messages: [...progress.messages, message].slice(-6),
      readyUrl: url,
    });
  }

  /** Keep a failed launch visible and register its explicit retry action. */
  showDemoError(project: string, message: BilingualMessage, retryHandler: () => void): void {
    const progress = this.demoProgress();
    this.demoRetryHandler = retryHandler;
    this.demoProgress.set({
      project: progress?.project ?? project,
      messages: progress?.messages ?? [],
      error: message,
    });
    this.isOpen.set(true);
  }

  retryDemo(): void {
    const handler = this.demoRetryHandler;
    if (!handler) return;
    this.demoRetryHandler = undefined;
    handler();
  }

  clearDemoProgress(): void {
    this.demoRetryHandler = undefined;
    this.demoProgress.set(null);
  }

  close(): void {
    if (!this.isOpen() || this.isClosing()) return;
    this.closeHandler?.();
    this.closeHandler = undefined;
    this.loginSuccessHandler = undefined;
    this.clearDemoProgress();

    this.isClosing.set(true);
    this.animationTimeout = setTimeout(() => {
      this.isOpen.set(false);
      this.isClosing.set(false);
      this.animationTimeout = undefined;
    }, 350);
  }

  private clearAnimationTimeout(): void {
    if (this.animationTimeout) {
      clearTimeout(this.animationTimeout);
      this.animationTimeout = undefined;
    }
  }
}
