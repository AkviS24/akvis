import { Component, inject, ChangeDetectionStrategy, OnInit, OnDestroy } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslationService } from '../../services/translation';

@Component({
  selector: 'app-legal-notice',
  imports: [],
  templateUrl: './legal-notice.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './legal-notice.scss',
})
export class LegalNotice implements OnInit, OnDestroy {
  translate = inject(TranslationService);
  private meta = inject(Meta);

  ngOnInit(): void {
    this.meta.updateTag({ name: 'robots', content: 'noindex,follow' });
  }

  ngOnDestroy(): void {
    this.meta.removeTag('name=robots');
  }
}
