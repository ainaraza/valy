import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../auth/auth.service';

/** Mirrors PASSWORD_MIN_LENGTH of valy-api, which has the final say. */
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const { password, confirmation } = group.value as { password: string; confirmation: string };
  return password === confirmation ? null : { mismatch: true };
}

/** Reached from the emailed link: /reset-password?token=… */
@Component({
  selector: 'site-reset-password',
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
        <mat-card-title>Choose a new password</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        @if (!token) {
          <p class="error" role="alert">This link is incomplete. Ask for a new one.</p>
          <div class="actions">
            <a mat-button routerLink="/login">Back to login</a>
            <a mat-flat-button routerLink="/forgot-password">Ask for a new link</a>
          </div>
        } @else {
          @if (error()) {
            <p class="error" role="alert">
              {{ error() }}
              <a routerLink="/forgot-password">Ask for a new link</a>
            </p>
          }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <!-- Lets password managers store the new password under the right account. -->
            <input type="text" autocomplete="username" hidden />
            <mat-form-field appearance="outline">
              <mat-label>New password</mat-label>
              <input
                matInput
                type="password"
                formControlName="password"
                autocomplete="new-password"
                required
              />
              <mat-hint>At least {{ minLength }} characters.</mat-hint>
              @if (form.controls.password.hasError('minlength')) {
                <mat-error>At least {{ minLength }} characters.</mat-error>
              }
              @if (form.controls.password.hasError('maxlength')) {
                <mat-error>At most {{ maxLength }} characters.</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Confirm the password</mat-label>
              <input
                matInput
                type="password"
                formControlName="confirmation"
                autocomplete="new-password"
                required
              />
            </mat-form-field>
            @if (form.hasError('mismatch') && form.controls.confirmation.touched) {
              <p class="error" role="alert">The two passwords differ.</p>
            }
            <div class="actions">
              <a mat-button routerLink="/login">Cancel</a>
              <button mat-flat-button type="submit" [disabled]="submitting()">
                Change the password
              </button>
            </div>
          </form>
        }
      </mat-card-content>
    </mat-card>
  `,
  styleUrl: './auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly minLength = PASSWORD_MIN_LENGTH;
  protected readonly maxLength = PASSWORD_MAX_LENGTH;
  protected readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(PASSWORD_MIN_LENGTH),
          Validators.maxLength(PASSWORD_MAX_LENGTH),
        ],
      ],
      confirmation: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly submitting = signal(false);
  protected readonly error = signal('');

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.auth.resetPassword(this.token, this.form.getRawValue().password));
      await this.router.navigate(['/login'], { queryParams: { passwordChanged: 1 } });
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.submitting.set(false);
    }
  }
}
