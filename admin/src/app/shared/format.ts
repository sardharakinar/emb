import { Pipe, PipeTransform } from '@angular/core';
import { LocalizedName, Place } from '../core/models';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const numberFormat = new Intl.NumberFormat('en-IN');

export function placeName(place: Place | LocalizedName | null | undefined): string {
  if (!place) return '';
  const name = 'name' in place ? place.name : place;
  return name?.en ?? '';
}

export function humanize(value: string | null | undefined): string {
  if (!value) return '';
  const text = value.replace(/[-_.]/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDate(value: string | Date | null | undefined, withTime = false): string {
  if (!value) return '–';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '–';
  return (withTime ? dateTimeFormat : dateFormat).format(date);
}

export function formatMobile(mobile: string | null | undefined): string {
  if (!mobile) return '';
  const digits = mobile.replace(/^\+91/, '');
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : mobile;
}

export function formatSalary(salary: { min?: number | null; max?: number | null; paymentType: string; negotiable: boolean } | null | undefined): string {
  if (!salary) return '';
  const { min, max } = salary;
  let amount = '';
  if (min != null && max != null) amount = `₹${numberFormat.format(min)} – ₹${numberFormat.format(max)}`;
  else if (min != null) amount = `From ₹${numberFormat.format(min)}`;
  else if (max != null) amount = `Up to ₹${numberFormat.format(max)}`;
  const parts = [amount, amount ? humanize(salary.paymentType).toLowerCase() : '', salary.negotiable ? 'negotiable' : ''];
  return parts.filter(Boolean).join(' · ') || 'Negotiable';
}

@Pipe({ name: 'place' })
export class PlacePipe implements PipeTransform {
  transform(value: Place | LocalizedName | null | undefined): string {
    return placeName(value);
  }
}

@Pipe({ name: 'human' })
export class HumanPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return humanize(value);
  }
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(value: string | Date | null | undefined, withTime = false): string {
    return formatDate(value, withTime);
  }
}

@Pipe({ name: 'mobile' })
export class MobilePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatMobile(value);
  }
}

@Pipe({ name: 'salary' })
export class SalaryPipe implements PipeTransform {
  transform(value: Parameters<typeof formatSalary>[0]): string {
    return formatSalary(value);
  }
}

export const FORMAT_PIPES = [PlacePipe, HumanPipe, DayPipe, MobilePipe, SalaryPipe] as const;
