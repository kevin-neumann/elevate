import * as d3 from "d3";
import { ChangeDetectionStrategy, Component, Input, OnChanges } from "@angular/core";

export interface YirDonutSlice {
  label: string;
  value: number;
  color: string;
  tooltip?: string;
}

/**
 * Animated donut chart with a centered headline
 */
@Component({
  selector: "app-yir-donut-chart",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="-110 -110 220 220" class="donut">
      <path
        *ngFor="let arc of arcs; let i = index"
        [attr.d]="arc.path"
        [attr.fill]="arc.color"
        class="slice"
        [style.animation-delay.ms]="i * 120"
      >
        <title>{{ arc.tooltip || arc.label }}</title>
      </path>
      <text y="-2" class="center" text-anchor="middle">{{ centerTop }}</text>
      <text y="18" class="center small" text-anchor="middle">{{ centerBottom }}</text>
    </svg>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .donut {
        width: 100%;
        max-width: 280px;
        display: block;
        margin: auto;
      }
      .slice {
        stroke: rgba(0, 0, 0, 0.25);
        stroke-width: 1;
        animation: fade 600ms ease-out both;
        transform-origin: 0 0;
      }
      .center {
        fill: currentColor;
        font-size: 22px;
        font-weight: 800;
      }
      .center.small {
        font-size: 10px;
        font-weight: 400;
        opacity: 0.75;
      }
      @keyframes fade {
        from {
          opacity: 0;
          transform: scale(0.8) rotate(-30deg);
        }
      }
    `
  ]
})
export class YirDonutChartComponent implements OnChanges {
  @Input() public slices: YirDonutSlice[] = [];
  @Input() public centerTop: string = "";
  @Input() public centerBottom: string = "";

  public arcs: { path: string; color: string; label: string; tooltip: string }[] = [];

  public ngOnChanges(): void {
    const pie = d3
      .pie<YirDonutSlice>()
      .value(slice => slice.value)
      .sort(null)
      .padAngle(0.015);
    const arc = d3.arc<d3.PieArcDatum<YirDonutSlice>>().innerRadius(66).outerRadius(104).cornerRadius(4);

    this.arcs = pie(this.slices.filter(s => s.value > 0)).map(datum => ({
      path: arc(datum),
      color: datum.data.color,
      label: datum.data.label,
      tooltip: datum.data.tooltip
    }));
  }
}
