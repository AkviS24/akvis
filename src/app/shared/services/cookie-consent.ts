import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export type CookieConsentChoice = 'necessary' | 'all';

export interface CookieConsentRecord {
  version: 1;
  choice: CookieConsentChoice;
  savedAt: string;
}

const STORAGE_KEY = 'ak-coding-cookie-consent-v1';

@Injectable({ providedIn: 'root' })
export class CookieConsentService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly savedConsent = signal<CookieConsentRecord | null>(this.readConsent());
  readonly isDialogOpen = signal(this.savedConsent() === null);

  acceptNecessary(): void {
    this.saveChoice('necessary');
  }

  acceptAll(): void {
    this.saveChoice('all');
  }

  openSettings(): void {
    this.isDialogOpen.set(true);
  }

  closeSettings(): void {
    if (this.savedConsent()) {
      this.isDialogOpen.set(false);
    }
  }

  private saveChoice(choice: CookieConsentChoice): void {
    const record: CookieConsentRecord = {
      version: 1,
      choice,
      savedAt: new Date().toISOString(),
    };

    this.savedConsent.set(record);
    this.isDialogOpen.set(false);

    if (!this.isBrowser) return;

    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // The choice remains active for the current page view if storage is unavailable.
    }
  }

  private readConsent(): CookieConsentRecord | null {
    if (!this.isBrowser) return null;

    try {
      const raw = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;

      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('version' in parsed) ||
        !('choice' in parsed) ||
        parsed.version !== 1 ||
        (parsed.choice !== 'necessary' && parsed.choice !== 'all')
      ) {
        return null;
      }

      return parsed as CookieConsentRecord;
    } catch {
      return null;
    }
  }
}
