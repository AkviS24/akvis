import { Component, ElementRef, HostListener, ViewChild, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslationService } from '../../services/translation';
import { ArduinoSimulator } from '../arduino-simulator/arduino-simulator';

@Component({
  selector: 'app-hero',
  imports: [RouterModule, ArduinoSimulator],
  templateUrl: './hero.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './hero.scss',
})
export class Hero {
  translate = inject(TranslationService);
  readonly isAdDialogOpen = signal(false);

  @ViewChild('adklickFullscreenContent')
  private adklickFullscreenContent?: ElementRef<HTMLElement>;

  openAdDialog(): void {
    this.isAdDialogOpen.set(true);
  }

  closeAdDialog(): void {
    this.isAdDialogOpen.set(false);
  }

  async toggleFullscreen(): Promise<void> {
    const element = this.adklickFullscreenContent?.nativeElement;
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
    if (this.isAdDialogOpen()) this.closeAdDialog();
  }

  scrollToElement(id: string, event: Event): void {
    event.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
