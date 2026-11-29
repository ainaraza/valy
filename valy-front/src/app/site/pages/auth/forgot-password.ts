import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../auth/auth.service';

/** Also how an authorized email sets its very first password. */
@Component({
  selector: 'site-forgot-password',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  template: `
    <mat-card appearance="outlined">
      @if (submitting()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <mat-card-header>
        <mat-card-title>Forgot password</mat-card-title>
        <mat-card-subtitle>Or set your first one</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        @if (sent()) {
          <p class="notice" role="status">{{ sent() }}</p>
          <p class="hint">The link is valid for a limited time and can be used once.</p>
          <div class="actions">
            <button mat-button type="button" (click)="sent.set('')">Use another email</button>
            <a mat-flat-button routerLink="/login">Back to login</a>
          </div>
        } @else {
          <p class="hint">Enter your email: you will receive a link to choose a new password.</p>
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="email" required />
              @if (form.controls.email.hasError('email')) {
                <mat-error>Enter a valid email.</mat-error>
              }
            </mat-form-field>
            <div class="actions">
              <a mat-button routerLink="/login">Back to login</a>
              <button mat-flat-button type="submit" [disabled]="submitting()">Send the link</button>
            </div>
          </form>
        }
      </mat-card-content>
    </mat-card>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  /** The API's confirmation, once sent. */
  protected readonly sent = signal('');

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    try {
      this.sent.set(await firstValueFrom(this.auth.forgotPassword(this.form.getRawValue().email)));
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.submitting.set(false);
    }
  }
}
