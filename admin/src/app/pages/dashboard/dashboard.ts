import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Dashboard } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';

const CHART = { width: 640, height: 200, top: 12, bottom: 24, left: 32, right: 8 };
const dayLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule, MatButtonModule, MatProgressSpinnerModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardPage {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  protected readonly data = signal<Dashboard | null>(null);
  protected readonly hover = signal<number | null>(null);
  protected readonly chart = CHART;

  protected readonly queues = computed(() => {
    const d = this.data();
    if (!d) return [];
    return [
      { label: 'Jobs waiting for approval', value: d.queues.pendingJobs, link: '/jobs', query: { status: 'pending' }, icon: 'pending_actions', show: this.auth.can('jobs.view') },
      { label: 'Images to review', value: d.queues.pendingFiles, link: '/images', query: {}, icon: 'photo_library', show: this.auth.can('portfolio.moderate') },
      { label: 'Companies asking for verification', value: d.queues.pendingVerifications, link: '/users', query: { role: 'employer' }, icon: 'verified', show: this.auth.can('users.view') },
      { label: 'Open reports', value: d.queues.openReports, link: '/reports', query: { status: 'open' }, icon: 'flag', show: this.auth.can('reports.view') },
    ].filter((q) => q.show);
  });

  protected readonly bars = computed(() => {
    const trend = this.data()?.signupTrend ?? [];
    const max = Math.max(1, ...trend.map((t) => t.worker + t.employer));
    const step = niceStep(max);
    const top = Math.ceil(max / step) * step;
    const plotH = CHART.height - CHART.top - CHART.bottom;
    const plotW = CHART.width - CHART.left - CHART.right;
    const slot = plotW / Math.max(1, trend.length);
    const barW = Math.min(28, slot * 0.6);
    const y = (v: number) => CHART.top + plotH - (v / top) * plotH;
    const ticks = [];
    for (let v = 0; v <= top; v += step) ticks.push({ value: v, y: y(v) });
    return {
      ticks,
      items: trend.map((t, i) => {
        const x = CHART.left + i * slot + (slot - barW) / 2;
        const workerTop = y(t.worker);
        const totalTop = y(t.worker + t.employer);
        return {
          ...t,
          label: dayLabel.format(new Date(t.day + 'T00:00:00Z')),
          x,
          w: barW,
          slotX: CHART.left + i * slot,
          slotW: slot,
          workerPath: t.worker ? barPath(x, workerTop, barW, y(0) - workerTop, t.employer === 0) : null,
          employerPath: t.employer ? barPath(x, totalTop, barW, Math.max(0, workerTop - totalTop - (t.worker ? 2 : 0)), true) : null,
          showLabel: (trend.length - 1 - i) % 2 === 0,
        };
      }),
    };
  });

  protected readonly tooltip = computed(() => {
    const i = this.hover();
    const items = this.bars().items;
    if (i === null || !items[i]) return null;
    const item = items[i];
    const left = ((item.slotX + item.slotW / 2) / CHART.width) * 100;
    return { ...item, left, align: left > 75 ? 'end' : left < 25 ? 'start' : 'center' };
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    try {
      this.data.set(await this.api.get<Dashboard>('/admin/dashboard'));
    } catch (err) {
      this.notify.error(err);
    }
  }
}

function niceStep(max: number): number {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow);
}

function barPath(x: number, y: number, w: number, h: number, rounded: boolean): string {
  if (h <= 0) return '';
  const r = rounded ? Math.min(4, h, w / 2) : 0;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
