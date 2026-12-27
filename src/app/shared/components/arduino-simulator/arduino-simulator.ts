import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '../../services/translation';

@Component({
    selector: 'app-arduino-simulator',
    templateUrl: './arduino-simulator.html',
    styleUrl: './arduino-simulator.scss',
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class ArduinoSimulator {
    readonly translate = inject(TranslationService);
}
