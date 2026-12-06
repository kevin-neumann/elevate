import { Component, HostListener, Inject, NgZone, OnDestroy, OnInit } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { YearInReviewStats, YirFunFact, YirPeakFitness, YirRecord } from "../models/year-in-review.model";
import { YirFormatter } from "../models/yir-formatter";
import { YirDonutSlice } from "../charts/yir-donut-chart.component";

export interface YirStoryDialogData {
  stats: YearInReviewStats;
  formatter: YirFormatter;
  peakFitness: YirPeakFitness | null;
}

type SlideKind =
  | "intro"
  | "workouts"
  | "distance"
  | "time"
  | "elevation"
  | "sports"
  | "months"
  | "streak"
  | "clock"
  | "record"
  | "fitness"
  | "summary";

interface Slide {
  kind: SlideKind;
  theme: string;
}

@Component({
  selector: "app-year-in-review-story-dialog",
  templateUrl: "./year-in-review-story-dialog.component.html",
  styleUrls: ["./year-in-review-story-dialog.component.scss"]
})
export class YearInReviewStoryDialogComponent implements OnInit, OnDestroy {
  public static readonly SLIDE_DURATION_MS = 6500;

  public readonly Formatter = YirFormatter;
  public readonly stats: YearInReviewStats;
  public readonly formatter: YirFormatter;
  public readonly peakFitness: YirPeakFitness | null;

  public slides: Slide[] = [];
  public index = 0;
  public progress = 0; // 0..1 of current slide
  public paused = false;

  public sportSlices: YirDonutSlice[] = [];
  public monthValues: number[] = [];
  public distanceFacts: YirFunFact[] = [];
  public topRecord: YirRecord = null;
  public toughestRecord: YirRecord = null;

  private frame: number;
  private lastTick: number;

  constructor(
    @Inject(MAT_DIALOG_DATA) data: YirStoryDialogData,
    @Inject(MatDialogRef) private readonly dialogRef: MatDialogRef<YearInReviewStoryDialogComponent>,
    @Inject(NgZone) private readonly zone: NgZone
  ) {
    this.stats = data.stats;
    this.formatter = data.formatter;
    this.peakFitness = data.peakFitness;
  }

  public ngOnInit(): void {
    const s = this.stats;
    this.topRecord = s.records.find(r => r.key === "distance") || s.records.find(r => r.key === "time") || null;
    this.toughestRecord = s.records.find(r => r.key === "stress") || s.records.find(r => r.key === "elevation") || null;
    this.sportSlices = s.sports.map((sport, i) => ({
      label: YirFormatter.sportLabel(sport.type),
      value: sport.movingTime || sport.count,
      color: YirFormatter.color(i)
    }));
    this.distanceFacts = s.funFacts.filter(fact => fact.icon === "public" || fact.icon === "emoji_events");
    this.monthValues = s.months.map(m => this.formatter.hoursValue(m.movingTime));

    const add = (kind: SlideKind, theme: string, when: boolean = true) => when && this.slides.push({ kind, theme });
    add("intro", "t-sunset");
    add("workouts", "t-violet");
    add("distance", "t-coral", s.totals.distance > 0);
    add("time", "t-ocean");
    add("elevation", "t-forest", s.totals.elevationGain > 0);
    add("sports", "t-candy", !s.sport && s.sports.length > 1);
    add("months", "t-night", !!s.bestMonth);
    add("streak", "t-fire", !!s.longestDayStreak);
    add("clock", "t-dawn", !!s.chronotype);
    add("record", "t-gold", !!this.topRecord);
    add("fitness", "t-electric", !!this.peakFitness);
    add("summary", "t-summary");

    this.lastTick = performance.now();
    this.zone.runOutsideAngular(() => (this.frame = requestAnimationFrame(t => this.tick(t))));
  }

  private tick(now: number): void {
    const elapsed = now - this.lastTick;
    this.lastTick = now;
    const isLast = this.index === this.slides.length - 1;

    if (!this.paused && !isLast) {
      const progress = this.progress + elapsed / YearInReviewStoryDialogComponent.SLIDE_DURATION_MS;
      this.zone.run(() => {
        if (progress >= 1) {
          this.goTo(this.index + 1);
        } else {
          this.progress = progress;
        }
      });
    }
    this.frame = requestAnimationFrame(t => this.tick(t));
  }

  public goTo(index: number): void {
    this.index = Math.max(0, Math.min(this.slides.length - 1, index));
    this.progress = 0;
  }

  public next(): void {
    this.goTo(this.index + 1);
  }

  public previous(): void {
    this.goTo(this.index - 1);
  }

  public togglePause(): void {
    this.paused = !this.paused;
  }

  public close(): void {
    this.dialogRef.close();
  }

  public barProgress(i: number): number {
    if (i < this.index) {
      return 100;
    }
    if (i > this.index) {
      return 0;
    }
    return this.index === this.slides.length - 1 ? 100 : this.progress * 100;
  }

  @HostListener("document:keydown", ["$event"])
  public onKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case "ArrowRight":
        this.next();
        break;
      case "ArrowLeft":
        this.previous();
        break;
      case " ":
        event.preventDefault();
        this.togglePause();
        break;
    }
  }

  public get current(): Slide {
    return this.slides[this.index];
  }

  public ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
