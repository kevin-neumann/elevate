import * as d3 from "d3";
import _ from "lodash";
import { ChangeDetectionStrategy, Component, Input, OnChanges } from "@angular/core";
import { YirFormatter } from "../models/yir-formatter";

/**
 * 24 hours radial bar chart of activity start times
 */
@Component({
  selector: "app-yir-clock-chart",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="-130 -130 260 260" class="clock">
      <circle r="38" class="face"></circle>
      <circle [attr.r]="OUTER" class="ring"></circle>
      <path
        *ngFor="let bar of bars; let i = index"
        [attr.d]="bar.path"
        [class.peak]="bar.peak"
        class="bar"
        [style.animation-delay.ms]="i * 30"
      >
        <title>{{ bar.label }}: {{ bar.count }} {{ bar.count === 1 ? "activity" : "activities" }}</title>
      </path>
      <text
        *ngFor="let t of ticks"
        [attr.x]="t.x"
        [attr.y]="t.y"
        class="tick"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ t.label }}
      </text>
      <text y="-4" class="center" text-anchor="middle">{{ centerTop }}</text>
      <text y="12" class="center small" text-anchor="middle">{{ centerBottom }}</text>
    </svg>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .clock {
        width: 100%;
        max-width: 320px;
        display: block;
        margin: auto;
      }
      .face {
        fill: rgba(255, 255, 255, 0.06);
      }
      .ring {
        fill: none;
        stroke: rgba(255, 255, 255, 0.08);
        stroke-dasharray: 2 4;
      }
      .bar {
        fill: #4cc9f0;
        opacity: 0.75;
        transform-origin: 0 0;
        animation: grow 600ms ease-out both;
      }
      .bar.peak {
        fill: #ffb703;
        opacity: 1;
      }
      .tick {
        fill: currentColor;
        opacity: 0.6;
        font-size: 10px;
      }
      .center {
        fill: currentColor;
        font-size: 13px;
        font-weight: 700;
      }
      .center.small {
        font-size: 9px;
        font-weight: 400;
        opacity: 0.7;
      }
      @keyframes grow {
        from {
          transform: scale(0.3);
          opacity: 0;
        }
      }
    `
  ]
})
export class YirClockChartComponent implements OnChanges {
  public readonly INNER = 42;
  public readonly OUTER = 112;

  @Input() public hours: number[] = [];
  @Input() public centerTop: string = "";
  @Input() public centerBottom: string = "";

  public bars: { path: string; count: number; label: string; peak: boolean }[] = [];
  public readonly ticks = [
    { label: "12 AM", x: 0, y: -122 },
    { label: "6 AM", x: 122, y: 0 },
    { label: "12 PM", x: 0, y: 122 },
    { label: "6 PM", x: -122, y: 0 }
  ];

  public ngOnChanges(): void {
    const max = _.max(this.hours) || 1;
    const slice = (2 * Math.PI) / 24;
    const radius = d3
      .scaleSqrt()
      .domain([0, max])
      .range([this.INNER + 2, this.OUTER]);
    const arc = d3.arc<number>().cornerRadius(2);

    this.bars = this.hours.map((count, hour) => ({
      path: arc({
        innerRadius: this.INNER,
        outerRadius: count ? radius(count) : this.INNER + 2,
        startAngle: hour * slice + 0.02,
        endAngle: (hour + 1) * slice - 0.02
      } as any),
      count,
      label: YirFormatter.hour(hour),
      peak: count > 0 && count === max
    }));
  }
}
