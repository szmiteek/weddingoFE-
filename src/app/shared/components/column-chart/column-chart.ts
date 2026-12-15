import { formatNumber } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';

export interface ChartSeries {
  name: string;
  color: string;
  /** Bars below zero take this colour, so a loss never looks like a profit. */
  negativeColor?: string;
  negativeName?: string;
  values: number[];
}

interface Tick {
  label: string;
  pct: number;
  isZero: boolean;
}

interface Bar {
  color: string;
  bottom: number;
  height: number;
  negative: boolean;
}

interface TooltipRow {
  name: string;
  color: string;
  value: string;
}

interface Column {
  label: string;
  title: string;
  bars: Bar[];
  rows: TooltipRow[];
  aria: string;
}

// Same formatter as the tables (DecimalPipe), so a figure reads identically in the chart and next to it.
const LOCALE = 'pl';
const money = (value: number) => `${formatNumber(value, LOCALE, '1.2-2')} zł`;

/** Round numbers on the axis: 1, 2 or 5 times a power of ten. */
function niceScale(min: number, max: number, target = 4): { lo: number; hi: number; step: number } {
  const lo0 = Math.min(0, min);
  const hi0 = Math.max(0, max);
  const range = hi0 - lo0 || 1;
  const rough = range / target;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = rough / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  return { lo: Math.floor(lo0 / step) * step, hi: Math.ceil(hi0 / step) * step, step };
}

function tickLabel(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${formatNumber(value / 1_000_000, LOCALE, '1.0-1')} mln`;
  }
  if (abs >= 10_000) {
    return `${formatNumber(value / 1000, LOCALE, '1.0-1')} tys.`;
  }
  return formatNumber(value, LOCALE, '1.0-0');
}

/**
 * Column chart in plain HTML — text stays crisp and the layout follows the container. One column per
 * category; every column is the hover and focus target, so the tooltip never needs a pixel-exact aim.
 */
@Component({
  selector: 'app-column-chart',
  templateUrl: './column-chart.html',
  styleUrl: './column-chart.scss',
})
export class ColumnChart {
  /** Axis labels, e.g. "sty". */
  labels = input.required<string[]>();
  /** Tooltip headings, e.g. "Styczeń". */
  titles = input.required<string[]>();
  series = input.required<ChartSeries[]>();
  ariaLabel = input('Wykres');
  /** Previous render stays on screen, dimmed, while new data loads. */
  dimmed = input(false);

  protected active = signal<number | null>(null);

  protected readonly scale = computed(() => {
    const values = this.series().flatMap((s) => s.values);
    const { lo, hi, step } = niceScale(Math.min(0, ...values), Math.max(0, ...values));
    const span = hi - lo;
    const ticks: Tick[] = [];
    for (let value = lo; value <= hi + step / 2; value += step) {
      const rounded = Math.round(value / step) * step;
      ticks.push({
        label: tickLabel(rounded),
        pct: ((rounded - lo) / span) * 100,
        isZero: rounded === 0,
      });
    }
    return { lo, span, ticks };
  });

  protected readonly legend = computed(() => {
    const items = this.series().map((s) => ({ name: s.name, color: s.color }));
    for (const s of this.series()) {
      if (s.negativeColor && s.values.some((v) => v < 0)) {
        items.push({ name: s.negativeName ?? 'Wartość ujemna', color: s.negativeColor });
      }
    }
    return items;
  });

  protected readonly columns = computed<Column[]>(() => {
    const { lo, span } = this.scale();
    const zero = ((0 - lo) / span) * 100;
    return this.labels().map((label, index) => {
      const bars: Bar[] = [];
      const rows: TooltipRow[] = [];
      for (const series of this.series()) {
        const value = series.values[index] ?? 0;
        const negative = value < 0;
        const pct = ((value - lo) / span) * 100;
        bars.push({
          color: negative && series.negativeColor ? series.negativeColor : series.color,
          bottom: negative ? pct : zero,
          height: Math.abs(pct - zero),
          negative,
        });
        rows.push({
          name: negative && series.negativeName ? series.negativeName : series.name,
          color: negative && series.negativeColor ? series.negativeColor : series.color,
          value: money(value),
        });
      }
      const title = this.titles()[index] ?? label;
      return {
        label,
        title,
        bars,
        rows,
        aria: `${title}: ${rows.map((row) => `${row.name} ${row.value}`).join(', ')}`,
      };
    });
  });

  /** Tooltip sits beside the hovered column, on the side with room, so it never covers the bars being read. */
  protected tooltipStyle(index: number): Record<string, string> {
    const count = this.columns().length;
    return index < count / 2
      ? { left: `${((index + 1) / count) * 100}%`, 'margin-left': '6px' }
      : { right: `${((count - index) / count) * 100}%`, 'margin-right': '6px' };
  }
}
