import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { TranslationService } from '../../services/translation';
import { StatusDialog } from '../../services/status-dialog';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ReactiveFormsModule, RouterModule],
  templateUrl: './contact.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './contact.scss',
})
export class Contact {
  translate = inject(TranslationService);
  private statusDialog = inject(StatusDialog);
  contactForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
  ) {
    this.contactForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      message: ['', Validators.required],
      privacy: [false, Validators.requiredTrue],
    });
  }

  onSubmit() {
    if (this.contactForm.valid) {
      const formData = this.contactForm.value;

      this.http.post('https://formspree.io/f/xkoavznz', formData).subscribe({
        next: () => {
          this.statusDialog.showSuccess({
            de: 'Vielen Dank! Deine Nachricht wurde gesendet.',
            en: 'Thank you! Your message has been sent.',
          });
          this.contactForm.reset();
        },
        error: (error) => {
          this.statusDialog.showError({
            de: 'Deine Nachricht konnte nicht gesendet werden. Bitte versuche es erneut.',
            en: 'Your message could not be sent. Please try again.',
          });
          console.error('Formspree Error:', error);
        },
      });
    }
  }

  scrollToElement(id: string, event: Event): void {
    event.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
