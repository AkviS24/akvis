import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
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

  scrollToElement(id: string, event: Event): void {
    event.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
