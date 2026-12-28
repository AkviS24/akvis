import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { TranslationService } from '../../services/translation';

type AdConsentChoice = 'unknown' | 'accepted' | 'rejected';

const CONSENT_STORAGE_KEY = 'adklick-consent';
const ADKLICK_SCRIPT_URL =
  'https://partners.adklick.net/multiad.php?id=102980&data=3a27791515e1ad9932db168eeba18799&site=71428&catid=2&auswahl=3&width=468&height=60';

@Component({
  selector: 'app-ad-consent',
  templateUrl: './ad-consent.html',
  styleUrl: './ad-consent.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class AdConsent implements AfterViewInit {
  readonly translate = inject(TranslationService);
  readonly choice = signal<AdConsentChoice>('unknown');

  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private scriptElement?: HTMLScriptElement;

  @ViewChild('adContainer', { static: true })
  private adContainer!: ElementRef<HTMLDivElement>;

  constructor() {
    if (this.isBrowser) {
      try {
        const storedChoice = this.document.defaultView?.localStorage.getItem(CONSENT_STORAGE_KEY);
        if (storedChoice === 'accepted' || storedChoice === 'rejected') {
          this.choice.set(storedChoice);
        }
      } catch {
        // Consent remains available for the current page view.
      }
    }
  }

  ngAfterViewInit(): void {
    if (this.choice() === 'accepted') {
      this.loadAd();
    }
  }

  accept(): void {
    this.saveChoice('accepted');
    this.loadAd();
  }

  reject(): void {
    this.saveChoice('rejected');
  }

  reopenSettings(): void {
    this.saveChoice('unknown');
  }

  revoke(): void {
    this.saveChoice('rejected');
    this.scriptElement?.remove();
    this.scriptElement = undefined;
    this.adContainer.nativeElement.replaceChildren();
  }

  private saveChoice(choice: AdConsentChoice): void {
    this.choice.set(choice);
    if (!this.isBrowser) return;

    try {
      if (choice === 'unknown') {
        this.document.defaultView?.localStorage.removeItem(CONSENT_STORAGE_KEY);
      } else {
        this.document.defaultView?.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
      }
    } catch {
      // The selection remains active until the page is reloaded.
    }
  }

  private loadAd(): void {
    if (!this.isBrowser || this.scriptElement || !this.adContainer) return;

    const script = this.document.createElement('script');
    script.src = ADKLICK_SCRIPT_URL;
    script.type = 'text/javascript';
    script.async = true;

    this.scriptElement = script;
    this.adContainer.nativeElement.replaceChildren(script);
  }
}
