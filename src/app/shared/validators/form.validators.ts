import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const LETTER_NUMBER_WITH_ALLOWED_SPECIALS = /^[A-Za-z0-9\s\-\/.]+$/;

/**
 * Provides access to the shared regex used for summary / project name validation.
 */
export const summaryCharacterPattern = LETTER_NUMBER_WITH_ALLOWED_SPECIALS;

/**
 * Ensures a control's value only contains characters allowed by the supplied pattern.
 */
export function allowedCharactersValidator(pattern: RegExp): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string;
    if (!value) {
      return null;
    }
    return pattern.test(value) ? null : { invalidCharacters: true };
  };
}

/**
 * Validates that the control's numeric value is a positive integer (greater than zero).
 */
export function positiveIntegerValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const rawValue = control.value;
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      return null;
    }
    const value = Number(rawValue);
    if (!Number.isInteger(value) || value <= 0) {
      return { positiveInteger: true };
    }
    return null;
  };
}

/**
 * Validates that the control's numeric value is a prime number.
 */
/**
 * Validates that an end date occurs on or after the configured start date control.
 */
export function endDateAfterStartValidator(startControl: string, endControl: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const startValue = group.get(startControl)?.value;
    const endValue = group.get(endControl)?.value;

    if (!startValue || !endValue) {
      return null;
    }

    const start = new Date(startValue);
    const end = new Date(endValue);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return null;
    }

    if (end < start) {
      const existingErrors = group.get(endControl)?.errors ?? {};
      group.get(endControl)?.setErrors({ ...existingErrors, endBeforeStart: true });
      return { endBeforeStart: true };
    }

    if (group.get(endControl)?.hasError('endBeforeStart')) {
      const { endBeforeStart, ...rest } = group.get(endControl)!.errors ?? {};
      group.get(endControl)?.setErrors(Object.keys(rest).length ? rest : null);
    }

    return null;
  };
}
