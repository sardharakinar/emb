import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuditEntry, PageMeta } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, toPage } from '../../shared/list';

type AuditMeta = PageMeta & { actions: string[] };

const ENTITIES = ['User', 'WorkerProfile', 'EmployerProfile', 'DesignerProfile', 'Job', 'PortfolioFile', 'JobCategory', 'Location', 'MasterData', 'Report', 'WebsiteSetting', 'AdminUser'];

const LINKS: Record<string, string> = { User: '/users', Job: '/jobs', Report: '/reports' };

interface Change {
  field: string;
  before: string;
  after: string;
}

function show(value: unknown): string {
  if (value === undefined || value === null || value === '') return '–';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function flatten(value: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else if (prefix) {
    out[prefix] = value;
  }
  return out;
}

@Component({
  selector: 'app-audit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatFormFieldModule, MatSelectModule, MatInputModule, MatIconModule, MatButtonModule, MatPaginatorModule, MatProgressBarModule, ...FORMAT_PIPES],
  templateUrl: './audit.html',
  styleUrl: './audit.scss',
})
export class AuditPage {
  readonly actor = input<string>();
  readonly action = input<string>();
  readonly entity = input<string>();
  readonly entityId = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();

  protected readonly entities = ENTITIES;
  protected readonly open = signal<string | null>(null);
  protected readonly list = new ListLoader<AuditEntry, AuditMeta>(
    '/admin/audit-logs',
    computed(() => ({
      actor: this.actor(),
      action: this.action(),
      entity: this.entity(),
      entityId: this.entityId(),
      from: this.from() ? `${this.from()}T00:00:00` : undefined,
      to: this.to() ? `${this.to()}T23:59:59.999` : undefined,
      page: toPage(this.page()),
      limit: 50,
    })),
  );
  protected readonly actorName = computed(() => {
    const id = this.actor();
    return id ? (this.list.items().find((e) => e.actor?.id === id)?.actor?.name ?? 'one admin') : null;
  });

  changes(entry: AuditEntry): Change[] {
    const before = flatten(entry.before);
    const after = flatten(entry.after);
    const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    return fields
      .filter((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))
      .map((field) => ({ field, before: show(before[field]), after: show(after[field]) }));
  }

  link(entry: AuditEntry): string[] | null {
    const base = LINKS[entry.entity];
    return base && entry.entityId && !entry.action.endsWith('.delete') ? [base, entry.entityId] : null;
  }

  toggle(id: string): void {
    this.open.update((current) => (current === id ? null : id));
  }
}
