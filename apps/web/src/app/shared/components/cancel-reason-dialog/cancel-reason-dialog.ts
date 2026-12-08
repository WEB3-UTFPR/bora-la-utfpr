import { Component, computed, effect, input, model, output, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { Textarea } from 'primeng/textarea';
import { startWith } from 'rxjs';
import { hasValidReason } from '../../../core/rides/cancellation-reason';

/** Texto da spec da US11 ("Mensagens exibidas"). */
export const INVALID_REASON_MESSAGE = 'Informe um motivo com pelo menos três palavras.';

/** O que a pessoa escolheu ao confirmar o cancelamento. */
export interface CancelReasonDialogResult {
  reason: string;
  /** "Apenas hoje" marcado; sempre `false` quando a opção não é oferecida. */
  onlyToday: boolean;
}

interface CancelReasonForm {
  reason: FormControl<string>;
  onlyToday: FormControl<boolean>;
}

/** Motivo com pelo menos três palavras (CA6, RN14), pela mesma regra do `CancellationService`. */
function reasonValidator(control: AbstractControl<string>): ValidationErrors | null {
  return hasValidReason(control.value) ? null : { reason: true };
}

/**
 * Caixa do motivo do cancelamento (US11). Só coleta o motivo e, quando pedida, a opção
 * "Apenas hoje"; quem cancela de fato é a página que a usa. Fechar sem confirmar não envia nada.
 */
@Component({
  selector: 'app-cancel-reason-dialog',
  imports: [ReactiveFormsModule, Button, Checkbox, Dialog, Textarea],
  templateUrl: './cancel-reason-dialog.html',
})
export class CancelReasonDialog {
  readonly header = input.required<string>();
  readonly visible = model<boolean>(false);
  readonly offerOnlyToday = input<boolean>(false);
  readonly confirmed = output<CancelReasonDialogResult>();

  protected readonly form = new FormGroup<CancelReasonForm>({
    reason: new FormControl('', { nonNullable: true, validators: [reasonValidator] }),
    onlyToday: new FormControl(false, { nonNullable: true }),
  });

  // Zoneless: os eventos do formulário viram sinal para a tela se atualizar.
  private readonly formEvents = toSignal(this.form.events.pipe(startWith(null)), {
    initialValue: null,
  });

  protected readonly isConfirmDisabled = computed<boolean>(() => {
    this.formEvents();
    return this.form.invalid;
  });

  protected readonly reasonError = computed<string | null>(() => {
    this.formEvents();
    const control = this.form.controls.reason;
    return (control.touched || control.dirty) && control.invalid ? INVALID_REASON_MESSAGE : null;
  });

  constructor() {
    // Cada abertura começa do zero: quem fechou sem confirmar não deixou nada para trás.
    effect(() => {
      if (this.visible()) {
        untracked(() => this.form.reset());
      }
    });
  }

  protected onConfirm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { reason, onlyToday } = this.form.getRawValue();
    this.visible.set(false);
    this.confirmed.emit({ reason: reason.trim(), onlyToday: this.offerOnlyToday() && onlyToday });
  }

  protected onBack(): void {
    this.visible.set(false);
  }
}
