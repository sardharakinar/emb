import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { humanize } from './format';

const TONE: Record<string, string> = {
  draft: 'draft',
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  expired: 'expired',
  closed: 'closed',
  featured: 'featured',
  verified: 'verified',
  blocked: 'blocked',
  active: 'approved',
  open: 'pending',
  investigating: 'applied',
  actioned: 'approved',
  dismissed: 'expired',
  removed: 'rejected',
  none: 'draft',
  listed: 'approved',
  hidden: 'expired',
};

@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="status" [attr.data-tone]="tone()">{{ label() || text() }}</span>`,
})
export class StatusChip {
  readonly value = input.required<string>();
  readonly label = input<string>();
  protected readonly tone = computed(() => TONE[this.value()] ?? 'draft');
  protected readonly text = computed(() => humanize(this.value()));
}
