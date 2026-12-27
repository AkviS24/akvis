import { ChangeDetectionStrategy, Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { TranslationService } from '../../services/translation';

@Component({
    selector: 'app-arduino-simulator',
    templateUrl: './arduino-simulator.html',
    styleUrl: './arduino-simulator.scss',
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class ArduinoSimulator {
    readonly translate = inject(TranslationService);

    @ViewChild('simulatorShell') private simulatorShell?: ElementRef<HTMLElement>;

    isFullscreen = false;

    @HostListener('document:fullscreenchange')
    onFullscreenChange(): void {
        this.isFullscreen = document.fullscreenElement === this.simulatorShell?.nativeElement;
    }

    async toggleFullscreen(): Promise<void> {
        const shell = this.simulatorShell?.nativeElement;
        if (!shell) return;

        try {
            if (document.fullscreenElement === shell) {
                await document.exitFullscreen();
                return;
            }

            if (document.fullscreenElement) {
                await document.exitFullscreen();
            }

            await shell.requestFullscreen();
        } catch (error) {
            console.error('The simulator could not enter fullscreen mode.', error);
        }
    }
}
