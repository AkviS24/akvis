import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieConsentService } from '../../services/cookie-consent';
import { TranslationService } from '../../services/translation';

@Component({
  selector: 'app-cookie-consent',
  imports: [RouterLink],
  templateUrl: './cookie-consent.html',
  styleUrl: './cookie-consent.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CookieConsent {
  readonly consent = inject(CookieConsentService);
  readonly translate = inject(TranslationService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.consent.closeSettings();
  }
}
