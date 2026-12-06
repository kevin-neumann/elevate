import { ChangeDetectionStrategy, Component, Input, OnChanges } from "@angular/core";
import { YirDay } from "../models/year-in-review.model";
import { YirFormatter } from "../models/yir-formatter";

/**
 * GitHub-like calendar: one cell per day, columns are weeks (Monday first)
 */
@Component({
  selector: "app-yir-calendar-heatmap",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" class="calendar" preserveAspectRatio="xMinYMin meet">
      <g [attr.transform]="'translate(' + LEFT + ',' + TOP + ')'">
        <text *ngFor="let m of monthLabels" [attr.x]="m.x" y="-8" class="label">{{ m.label }}</text>
        <text *ngFor="let d of weekdayLabels" [attr.x]="-8" [attr.y]="d.y" class="label" text-anchor="end">
          {{ d.label }}
        </text>
        <rect
          *ngFor="let day of days; trackBy: trackByDate"
          [attr.x]="day.week * STEP"
          [attr.y]="day.weekday * STEP"
          [attr.width]="CELL"
          [attr.height]="CELL"
          rx="3"
          [attr.class]="'cell level-' + day.level"
          [style.animation-delay.ms]="day.week * 12"
        >
          <title>{{ tooltip(day) }}</title>
        </rect>
      </g>
    </svg>
    <div class="legend">
      <span>Less</span>
      <svg *ngFor="let level of [0, 1, 2, 3, 4]" width="13" height="13">
        <rect width="13" height="13" rx="3" [attr.class]="'cell static level-' + level"></rect>
      </svg>
      <span>More</span>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .calendar {
        width: 100%;
        height: auto;
      }
      .label {
        fill: currentColor;
        opacity: 0.7;
        font-size: 10px;
      }
      .cell {
        fill: rgba(255, 255, 255, 0.08);
        transform-box: fill-box;
        transform-origin: center;
        animation: pop 400ms ease-out both;
      }
      .cell.static {
        animation: none;
      }
      .cell.level-1 {
        fill: #5a2a6e;
      }
      .cell.level-2 {
        fill: #a2307a;
      }
      .cell.level-3 {
        fill: #ec4b6c;
      }
      .cell.level-4 {
        fill: #ffb347;
      }
      .legend {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        font-size: 11px;
        opacity: 0.8;
        margin-top: 6px;
      }
      @keyframes pop {
        from {
          transform: scale(0);
          opacity: 0;
        }
        to {
          transform: scale(1);
          opacity: 1;
        }
      }
    `
  ]
})
export class YirCalendarHeatmapComponent implements OnChanges {
  public readonly CELL = 13;
  public readonly STEP = 16;
  public readonly LEFT = 30;
  public readonly TOP = 20;

  @Input() public days: YirDay[] = [];
  @Input() public weeks: number = 53;
  @Input() public formatter: YirFormatter;

  public width: number;
  public height: number;
  public monthLabels: { x: number; label: string }[] = [];
  public readonly weekdayLabels = [
    { label: "Mon", y: 0 * 16 + 10 },
    { label: "Wed", y: 2 * 16 + 10 },
    { label: "Fri", y: 4 * 16 + 10 }
  ];

  public ngOnChanges(): void {
    this.width = this.LEFT + this.weeks * this.STEP;
    this.height = this.TOP + 7 * this.STEP;
    this.monthLabels = this.days
      .filter(day => day.date.endsWith("-01"))
      .map(day => ({
        x: day.week * this.STEP,
        label: YirFormatter.MONTHS_SHORT[parseInt(day.date.substring(5, 7), 10) - 1]
      }));
  }

  public tooltip(day: YirDay): string {
    const date = YirFormatter.date(day.date, "ddd, MMM D");
    if (!day.count) {
      return `${date}: rest day`;
    }
    const activities = `${day.count} ${day.count > 1 ? "activities" : "activity"}`;
    const details = this.formatter
      ? ` · ${this.formatter.duration(day.movingTime)}${
          day.distance ? " · " + this.formatter.distance(day.distance) : ""
        }`
      : "";
    return `${date}: ${activities}${details}`;
  }

  public trackByDate(index: number, day: YirDay): string {
    return day.date;
  }
}
