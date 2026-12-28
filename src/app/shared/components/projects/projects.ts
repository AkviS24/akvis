import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, ViewChild, inject, signal, ChangeDetectionStrategy } from '@angular/core';

import { DemoLaunchService, PortfolioAuthenticationRequired } from '../../services/demo-launch';
import type { DemoProject } from '../../services/demo-launch';
import type { DemoProgressKey } from '../../services/auth-dialog';
import { AuthDialog as AuthDialogService } from '../../services/auth-dialog';
import { TranslationService } from '../../services/translation';

@Component({
  selector: 'app-projects',
  imports: [],
  templateUrl: './projects.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './projects.scss',
})
export class Projects {
  translate = inject(TranslationService);
  private demoLaunch = inject(DemoLaunchService);
  private authDialog = inject(AuthDialogService);

  readonly isNordVpnDialogOpen = signal(false);

  @ViewChild('nordVpnFullscreenContent')
  private nordVpnFullscreenContent?: ElementRef<HTMLElement>;

  isLaunchingDemo = signal(false);
  showDemoAccessDialog = signal(false);
  private pendingDemo?: DemoProject;
  private demoCancelled = false;

  openNordVpnDialog(): void {
    this.isNordVpnDialogOpen.set(true);
  }

  closeNordVpnDialog(): void {
    this.isNordVpnDialogOpen.set(false);
  }

  async toggleNordVpnFullscreen(): Promise<void> {
    const element = this.nordVpnFullscreenContent?.nativeElement;
    if (!element) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await element.requestFullscreen();
      }
    } catch {
      // Fullscreen may be unavailable or blocked by the browser.
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isNordVpnDialogOpen()) this.closeNordVpnDialog();
  }

  /** Start the selected demo without opening a popup before it is ready. */
  openDemo(project: DemoProject): void {
    if (this.isLaunchingDemo()) return;
    this.pendingDemo = project;
    this.demoCancelled = false;
    this.authDialog.setCloseHandler(() => this.cancelPendingDemo());
    this.launchDemo(project);
  }

  /** Start the selected demo and stream progress into the shared auth dialog. */
  private launchDemo(project: DemoProject): void {
    this.isLaunchingDemo.set(true);
    let progressStarted = false;
    this.demoLaunch
      .launch(project, (message: DemoProgressKey) => {
        if (!progressStarted) {
          this.authDialog.startDemoProgress(project, message);
          progressStarted = true;
        } else {
          this.authDialog.updateDemoProgress(message);
        }
      })
      .then((url) => {
        if (this.demoCancelled) return;
        this.pendingDemo = undefined;
        this.authDialog.setCloseHandler(undefined);
        this.authDialog.markDemoReady(url, 'progressReady');
      })
      .catch((error: unknown) => this.handleDemoError(error, project))
      .finally(() => this.isLaunchingDemo.set(false));
  }

  /** Keep launch errors in the progress dialog and provide an explicit retry. */
  private handleDemoError(error: unknown, project: DemoProject): void {
    if (this.demoCancelled) return;
    this.authDialog.clearDemoProgress();
    if (error instanceof PortfolioAuthenticationRequired) {
      this.showDemoAccessDialog.set(true);
      return;
    }

    const denied =
      error instanceof HttpErrorResponse &&
      error.status === 403 &&
      error.url?.includes('/permission-api/');
    const message = denied
      ? {
          de: 'Der Zugriff auf diese Demo wurde für dein Konto nicht freigegeben.',
          en: 'Access to this demo has not been approved for your account.',
        }
      : error instanceof HttpErrorResponse && error.status === 503
        ? {
            de: 'Diese Demo ist momentan nicht verfügbar. Bitte versuche es später erneut.',
            en: 'This demo is currently unavailable. Please try again later.',
          }
        : {
            de: 'Die Demo konnte nicht gestartet werden. Bitte versuche es später erneut.',
            en: 'The demo could not be started. Please try again later.',
          };

    this.authDialog.showDemoError(project, message, () => {
      if (this.demoCancelled) return;
      this.authDialog.startDemoProgress(project, 'progressSessionVerified');
      this.launchDemo(project);
    });
  }

  /** Close the access prompt and cancel any pending demo. */
  closeDemoAccessDialog(preservePending = false): void {
    this.showDemoAccessDialog.set(false);
    if (!preservePending) this.cancelPendingDemo();
  }

  /** Continue the pending demo only after the portfolio login succeeds. */
  openPortfolioLogin(): void {
    this.closeDemoAccessDialog(true);
    this.authDialog.setLoginSuccessHandler(() => {
      const project = this.pendingDemo;
      if (project) this.launchDemo(project);
    });
    this.authDialog.openLogin();
  }

  /** Registration never resumes a previously selected demo. */
  openPortfolioRegistration(): void {
    this.cancelPendingDemo();
    this.closeDemoAccessDialog(true);
    this.authDialog.setLoginSuccessHandler(undefined);
    this.authDialog.openLogin();
    this.authDialog.openRegister();
  }

  /** Cancel the pending demo and clear its dialog state. */
  private cancelPendingDemo(): void {
    this.demoCancelled = true;
    this.pendingDemo = undefined;
    this.authDialog.setLoginSuccessHandler(undefined);
    this.authDialog.clearDemoProgress();
  }
}
