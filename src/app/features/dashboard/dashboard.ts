import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardData, DashboardMonth } from '../../core/models/dashboard.model';
import { DashboardService } from '../../core/services/dashboard.service';
import { ChartSeries, ColumnChart } from '../../shared/components/column-chart/column-chart';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const MONTHS_SHORT = [
  'sty',
  'lut',
  'mar',
  'kwi',
  'maj',
  'cze',
  'lip',
  'sie',
  'wrz',
  'paź',
  'lis',
  'gru',
];
const MONTHS_FULL = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DecimalPipe, StatusBadge, AppDatePipe, ColumnChart],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private dashboardService = inject(DashboardService);

  protected tab = signal<'main' | 'yearly'>('main');
  protected data = signal<DashboardData | null>(null);
  protected loading = signal(true);
  /** A year switch keeps the previous numbers on screen (dimmed) until the new ones arrive. */
  protected refreshing = signal(false);

  protected readonly monthLabels = MONTHS_SHORT;
  protected readonly monthTitles = MONTHS_FULL;
  protected readonly monthNames = MONTHS_FULL;

  protected readonly hasFinances = computed(() => (this.data()?.summary.events ?? 0) > 0);

  protected readonly revenueAndCosts = computed<ChartSeries[]>(() => {
    const months = this.data()?.months ?? [];
    return [
      { name: 'Przychód', color: 'var(--chart-series-1)', values: months.map((m) => m.revenue) },
      { name: 'Koszty', color: 'var(--chart-series-2)', values: months.map((m) => m.totalCosts) },
    ];
  });

  protected readonly profitSeries = computed<ChartSeries[]>(() => {
    const months = this.data()?.months ?? [];
    return [
      {
        name: 'Zysk',
        color: 'var(--chart-series-1)',
        negativeColor: 'var(--chart-negative)',
        negativeName: 'Strata',
        values: months.map((m) => m.profit),
      },
    ];
  });

  protected readonly funnel = computed(() => {
    const offers = this.data()?.offers;
    if (!offers) {
      return [];
    }
    const rows = [
      { label: 'Nieprzygotowane', count: offers.notReady },
      { label: 'Przygotowane', count: offers.ready },
      { label: 'Wysłane', count: offers.sent },
      { label: 'Podpisane', count: offers.signed },
    ];
    const max = Math.max(1, ...rows.map((row) => row.count));
    return rows.map((row) => ({ ...row, width: (row.count / max) * 100 }));
  });

  ngOnInit(): void {
    this.load();
  }

  protected onYearChange(value: string): void {
    this.load(Number(value));
  }

  private load(year?: number): void {
    this.refreshing.set(true);
    this.dashboardService.get(year).subscribe({
      next: (data) => {
        this.data.set(data);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.refreshing.set(false);
      },
    });
  }

  protected margin(month: DashboardMonth): number | null {
    return month.revenue > 0 ? (month.profit / month.revenue) * 100 : null;
  }
}
