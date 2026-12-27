import { Component, inject, ChangeDetectionStrategy, OnInit, OnDestroy } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslationService } from '../../services/translation';

@Component({
  selector: 'app-privacy-policy',
  imports: [],
  templateUrl: './privacy-policy.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './privacy-policy.scss',
})
export class PrivacyPolicy implements OnInit, OnDestroy {
  translate = inject(TranslationService);
  private meta = inject(Meta);

  ngOnInit(): void {
    this.meta.updateTag({ name: 'robots', content: 'noindex,follow' });
  }

  ngOnDestroy(): void {
    this.meta.removeTag('name=robots');
  }
}
