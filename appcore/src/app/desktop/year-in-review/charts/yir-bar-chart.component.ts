import _ from "lodash";
import { ChangeDetectionStrategy, Component, Input, OnChanges } from "@angular/core";

/**
 * Simple animated vertical bar chart (months, weekdays...)
 */
@Component({
  selector: "app-yir-bar-chart",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bars" [style.height.px]="height">
      <div class="col" *ngFor="let bar of bars; let i = index" [matTooltip]="bar.tooltip">
        <span class="value" *ngIf="showValues">{{ bar.display }}</span>
        <div class="track">
          <div
            class="bar"
            [class.peak]="bar.peak"
            [style.height.%]="bar.ratio * 100"
            [style.background]="bar.peak ? peakColor : color"
            [style.animation-delay.ms]="i * 60"
          ></div>
        </div>
        <span class="label">{{ bar.label }}</span>
      </div>
    </div>
  `,
  styles: [
    `
      .bars {
        display: flex;
        align-items: stretch;
        gap: 6px;
      }
      .col {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
      }
      .track {
        flex: 1;
        width: 100%;
        display: flex;
        align-items: flex-end;
      }
      .bar {
        width: 100%;
        min-height: 2px;
        border-radius: 6px 6px 2px 2px;
        transform-origin: bottom;
        animation: rise 700ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
      }
      .bar.peak {
        box-shadow: 0 0 18px rgba(255, 183, 3, 0.6);
      }
      .label {
        margin-top: 6px;
        font-size: 11px;
        opacity: 0.75;
      }
      .value {
        font-size: 10px;
        opacity: 0.85;
        margin-bottom: 4px;
        white-space: nowrap;
      }
      @keyframes rise {
        from {
          transform: scaleY(0);
        }
      }
    `
  ]
})
export class YirBarChartComponent implements OnChanges {
  @Input() public labels: string[] = [];
  @Input() public values: number[] = [];
  @Input() public displayValues: string[] = null;
  @Input() public tooltips: string[] = null;
  @Input() public height: number = 200;
  @Input() public color: string = "linear-gradient(180deg, #f15bb5, #9b5de5)";
  @Input() public peakColor: string = "linear-gradient(180deg, #ffd166, #fb8500)";
  @Input() public showValues: boolean = true;

  public bars: { label: string; ratio: number; peak: boolean; display: string; tooltip: string }[] = [];

  public ngOnChanges(): void {
    const max = _.max(this.values) || 0;
    this.bars = this.values.map((value, i) => ({
      label: this.labels[i],
      ratio: max > 0 ? value / max : 0,
      peak: max > 0 && value === max,
      display: this.displayValues ? this.displayValues[i] : `${value}`,
      tooltip: this.tooltips ? this.tooltips[i] : null
    }));
  }
}
