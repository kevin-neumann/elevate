import _ from "lodash";
import { Component, Inject, OnDestroy, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { Subscription } from "rxjs";
import { ActivityService } from "../../shared/services/activity/activity.service";
import { UserSettingsService } from "../../shared/services/user-settings/user-settings.service";
import { AppService } from "../../shared/services/app-service/app.service";
import { LoggerService } from "../../shared/services/logging/logger.service";
import { AppRoutes } from "../../shared/models/app-routes";
import { Activity } from "@elevate/shared/models/sync/activity.model";
import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";
import { MeasureSystem } from "@elevate/shared/enums/measure-system.enum";
import { UserSettings } from "@elevate/shared/models/user-settings/user-settings.namespace";
import { YearInReviewService } from "./services/year-in-review.service";
import { YirPeakFitnessService } from "./services/yir-peak-fitness.service";
import { YearInReviewStats, YirPeakFitness, YirRecord } from "./models/year-in-review.model";
import { YirFormatter } from "./models/yir-formatter";
import { YirDonutSlice } from "./charts/yir-donut-chart.component";
import { YearInReviewStoryDialogComponent, YirStoryDialogData } from "./story/year-in-review-story-dialog.component";
import BaseUserSettings = UserSettings.BaseUserSettings;

type MonthMetric = "distance" | "movingTime" | "elevationGain" | "count";

@Component({
  selector: "app-year-in-review",
  templateUrl: "./year-in-review.component.html",
  styleUrls: ["./year-in-review.component.scss"]
})
export class YearInReviewComponent implements OnInit, OnDestroy {
  public readonly Formatter = YirFormatter;
  public readonly monthMetrics: { key: MonthMetric; label: string }[] = [
    { key: "distance", label: "Distance" },
    { key: "movingTime", label: "Time" },
    { key: "elevationGain", label: "Elevation" },
    { key: "count", label: "Activities" }
  ];

  public hasActivities: boolean = null;
  public loading = true;
  public formatter: YirFormatter = new YirFormatter(true);
  public years: number[] = [];
  public sports: ElevateSport[] = [];
  public selectedYear: number;
  public selectedSport: ElevateSport | null = null;
  public selectedMonthMetric: MonthMetric = "distance";
  public stats: YearInReviewStats;
  public peakFitness: YirPeakFitness = null;
  public peakFitnessLoading = false;

  // Pre-computed chart inputs
  public sportSlices: YirDonutSlice[] = [];
  public monthValues: number[] = [];
  public monthDisplays: string[] = [];
  public monthTooltips: string[] = [];
  public weekdayDisplays: string[] = [];

  private activities: Activity[] = [];
  private historyChangesSub: Subscription;

  constructor(
    @Inject(ActivityService) private readonly activityService: ActivityService,
    @Inject(UserSettingsService) private readonly userSettingsService: UserSettingsService,
    @Inject(AppService) private readonly appService: AppService,
    @Inject(YearInReviewService) private readonly yearInReviewService: YearInReviewService,
    @Inject(YirPeakFitnessService) private readonly peakFitnessService: YirPeakFitnessService,
    @Inject(MatDialog) private readonly dialog: MatDialog,
    @Inject(Router) private readonly router: Router,
    @Inject(LoggerService) private readonly logger: LoggerService
  ) {}

  public ngOnInit(): void {
    this.initialize();

    // Reload when activities change (sync done, recalculation...)
    this.historyChangesSub = this.appService.historyChanges$.subscribe(() => {
      this.peakFitnessService.clearCache();
      this.initialize();
    });
  }

  public initialize(): Promise<void> {
    this.loading = true;
    return Promise.all([this.userSettingsService.fetch(), this.activityService.fetch()])
      .then(([userSettings, activities]: [BaseUserSettings, Activity[]]) => {
        this.formatter = new YirFormatter(userSettings.systemUnit !== MeasureSystem.IMPERIAL);
        this.activities = activities || [];
        this.hasActivities = this.activities.length > 0;
        this.years = YearInReviewService.availableYears(this.activities);

        if (!this.hasActivities) {
          return;
        }
        if (!this.years.includes(this.selectedYear)) {
          this.selectedYear = YearInReviewService.defaultYear(this.activities);
        }
        this.onYearChange(this.selectedYear);
      })
      .catch(err => {
        this.logger.error(err);
        this.hasActivities = false;
      })
      .finally(() => (this.loading = false));
  }

  public onYearChange(year: number): void {
    this.selectedYear = year;
    this.sports = YearInReviewService.availableSports(this.activities, year);
    if (this.selectedSport && !this.sports.includes(this.selectedSport)) {
      this.selectedSport = null;
    }
    this.refresh();
    this.loadPeakFitness();
  }

  public onSportChange(sport: ElevateSport | null): void {
    this.selectedSport = sport === this.selectedSport ? null : sport;
    this.refresh();
  }

  public onMonthMetricChange(metric: MonthMetric): void {
    this.selectedMonthMetric = metric;
    this.updateMonthChart();
  }

  private refresh(): void {
    this.stats = this.yearInReviewService.compute(this.activities, this.selectedYear, this.selectedSport);

    this.sportSlices = this.stats.sports.map((sport, index) => ({
      label: YirFormatter.sportLabel(sport.type),
      value: sport.movingTime || sport.count,
      color: YirFormatter.color(index),
      tooltip: `${YirFormatter.sportLabel(sport.type)}: ${YirFormatter.percent(sport.share)} · ${
        sport.count
      } activities`
    }));

    this.weekdayDisplays = this.stats.weekdays.map(count => (count ? `${count}` : ""));
    this.updateMonthChart();
  }

  private updateMonthChart(): void {
    const metric = this.selectedMonthMetric;
    const toValue = (value: number): number => {
      switch (metric) {
        case "distance":
          return this.formatter.distanceValue(value);
        case "movingTime":
          return this.formatter.hoursValue(value);
        case "elevationGain":
          return this.formatter.elevationValue(value);
        default:
          return value;
      }
    };
    const toDisplay = (value: number): string => {
      if (!value) {
        return "";
      }
      switch (metric) {
        case "distance":
          return this.formatter.distance(value, false);
        case "movingTime":
          return `${Math.round(this.formatter.hoursValue(value))}h`;
        case "elevationGain":
          return this.formatter.elevation(value, false);
        default:
          return `${value}`;
      }
    };

    this.monthValues = this.stats.months.map(m => toValue(m[metric]));
    this.monthDisplays = this.stats.months.map(m => toDisplay(m[metric]));
    this.monthTooltips = this.stats.months.map(
      m =>
        `${YirFormatter.MONTHS[m.month]}: ${m.count} activities · ${this.formatter.distance(
          m.distance
        )} · ${this.formatter.duration(m.movingTime)} · ${this.formatter.elevation(m.elevationGain)}`
    );
  }

  private loadPeakFitness(): void {
    const year = this.selectedYear;
    this.peakFitnessLoading = true;
    this.peakFitness = null;
    this.peakFitnessService.peakOf(year).then(peak => {
      if (year === this.selectedYear) {
        this.peakFitness = peak;
        this.peakFitnessLoading = false;
      }
    });
  }

  public get headline(): string {
    return this.selectedSport ? `${YirFormatter.sportLabel(this.selectedSport)} Year` : "Year in Motion";
  }

  /**
   * Years are sorted newest first
   */
  public get olderYear(): number | null {
    const index = this.years.indexOf(this.selectedYear);
    return index >= 0 && index < this.years.length - 1 ? this.years[index + 1] : null;
  }

  public get newerYear(): number | null {
    const index = this.years.indexOf(this.selectedYear);
    return index > 0 ? this.years[index - 1] : null;
  }

  public get activeDaysRatio(): number {
    return this.stats.daysInYear ? this.stats.activeDays / this.stats.daysInYear : 0;
  }

  public get indoorRatio(): number {
    const total = this.stats.split.indoorCount + this.stats.split.outdoorCount;
    return total ? this.stats.split.indoorCount / total : 0;
  }

  public get maxDeviceCount(): number {
    return _.max(this.stats.devices.map(d => d.count)) || 1;
  }

  public deltaClass(delta: number | null): string {
    if (delta === null || delta === undefined) {
      return "none";
    }
    return delta >= 0 ? "up" : "down";
  }

  public openActivity(record: YirRecord): void {
    this.router.navigate([`${AppRoutes.activity}/${record.activityId}`]);
  }

  public playStory(): void {
    const data: YirStoryDialogData = {
      stats: this.stats,
      formatter: this.formatter,
      peakFitness: this.peakFitness
    };
    this.dialog.open(YearInReviewStoryDialogComponent, {
      data,
      panelClass: "yir-story-panel",
      width: "100vw",
      height: "100vh",
      maxWidth: "100vw",
      maxHeight: "100vh",
      autoFocus: false
    });
  }

  public trackByIndex(index: number): number {
    return index;
  }

  public ngOnDestroy(): void {
    if (this.historyChangesSub) {
      this.historyChangesSub.unsubscribe();
    }
  }
}
