import { Pipe, PipeTransform } from '@angular/core';

const OLD_BR_PLATE_REGEX = /^[A-Z]{3}\d{4}$/;

@Pipe({
  name: 'licensePlate',
})
export class LicensePlatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const normalized = value.replace(/[\s-]/g, '').toUpperCase();
    if (OLD_BR_PLATE_REGEX.test(normalized)) {
      return `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
    }

    return normalized;
  }
}

