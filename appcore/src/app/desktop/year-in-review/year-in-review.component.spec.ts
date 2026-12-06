import moment from "moment";
import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { RouterTestingModule } from "@angular/router/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { Subject } from "rxjs";
import { YearInReviewModule } from "./year-in-review.module";
import { YearInReviewComponent } from "./year-in-review.component";
import { ActivityService } from "../../shared/services/activity/activity.service";
import { UserSettingsService } from "../../shared/services/user-settings/user-settings.service";
import { AppService } from "../../shared/services/app-service/app.service";
import { LoggerService } from "../../shared/services/logging/logger.service";
import { ConsoleLoggerService } from "../../shared/services/logging/console-logger.service";
import { SyncService } from "../../shared/services/sync/sync.service";
import { MapTokenService } from "../mapbox/map-token.service";
import { FitnessService } from "../../fitness-trend/shared/services/fitness.service";
import { Activity } from "@elevate/shared/models/sync/activity.model";
import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";
import { MeasureSystem } from "@elevate/shared/enums/measure-system.enum";
import { MatDialog } from "@angular/material/dialog";
import { YearInReviewStoryDialogComponent } from "./story/year-in-review-story-dialog.component";

describe("YearInReviewComponent", () => {
  let fixture: ComponentFixture<YearInReviewComponent>;
  let component: YearInReviewComponent;
  const year = moment().year();

  const makeActivity = (id: number, date: string, type: ElevateSport, extra: Partial<Activity> = {}): Activity =>
    ({
      id,
      name: `Activity ${id}`,
      type,
      startTime: moment(date).format(),
      startTimestamp: moment(date).unix(),
      trainer: id % 3 === 0,
      commute: id % 4 === 0,
      device: "Edge",
      latLngCenter: [45 + id / 100, 6],
      stats: {
        distance: 10000 + id * 100,
        movingTime: 3600,
        elevationGain: 150,
        calories: 600,
        heartRate: { max: 170 + (id % 10), zones: [{ s: 600 }, { s: 1800 }, { s: 1200 }] },
        scores: { stress: { hrss: 60 + id } }
      },
      ...extra
    } as any);

  const activities: Activity[] = [
    makeActivity(1, `${year}-01-05T07:00:00`, ElevateSport.Run),
    makeActivity(2, `${year}-01-06T18:00:00`, ElevateSport.Ride),
    makeActivity(3, `${year}-01-07T07:00:00`, ElevateSport.Run),
    makeActivity(4, `${year}-02-10T12:00:00`, ElevateSport.Swim),
    makeActivity(5, `${year - 1}-02-10T12:00:00`, ElevateSport.Run)
  ];

  beforeAll(() => {
    if (!window.matchMedia) {
      Object.defineProperty(window, "matchMedia", {
        value: () => ({
          matches: false,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {}
        })
      });
    }
  });

  beforeEach(
    waitForAsync(() => {
      TestBed.configureTestingModule({
        imports: [YearInReviewModule, RouterTestingModule, NoopAnimationsModule],
        providers: [
          {
            provide: ActivityService,
            useValue: { fetch: () => Promise.resolve(activities), count: () => Promise.resolve(activities.length) }
          },
          { provide: SyncService, useValue: { redirect: () => {} } },
          {
            provide: UserSettingsService,
            useValue: { fetch: () => Promise.resolve({ systemUnit: MeasureSystem.METRIC }) }
          },
          { provide: AppService, useValue: { historyChanges$: new Subject<void>() } },
          { provide: LoggerService, useClass: ConsoleLoggerService },
          { provide: MapTokenService, useValue: { get: () => Promise.reject(new Error("offline")) } },
          { provide: FitnessService, useValue: { computeTrend: () => Promise.resolve([]) } }
        ]
      }).compileComponents();
    })
  );

  beforeEach(async () => {
    fixture = TestBed.createComponent(YearInReviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await component.initialize();
    fixture.detectChanges();
  });

  it("should render the review for the current year", () => {
    const text: string = fixture.nativeElement.textContent;

    expect(component.selectedYear).toEqual(year);
    expect(component.stats.totals.count).toEqual(4);
    expect(text).toContain("The big numbers");
    expect(text).toContain("Your top sports");
    expect(text).toContain("Standout moments");
    expect(text).toContain("Time in heart rate zones");
    expect(fixture.nativeElement.querySelectorAll(".cell").length).toBeGreaterThanOrEqual(365);
  });

  it("should default to the current year and navigate to other years", () => {
    expect(component.years).toEqual([year, year - 1]);
    expect(component.newerYear).toBeNull();
    expect(component.olderYear).toEqual(year - 1);

    component.onYearChange(component.olderYear);
    fixture.detectChanges();

    expect(component.stats.year).toEqual(year - 1);
    expect(component.stats.totals.count).toEqual(1);
    expect(component.olderYear).toBeNull();
    expect(component.newerYear).toEqual(year);
    expect(fixture.nativeElement.querySelector(".hero-year").textContent).toContain(`${year - 1}`);
  });

  it("should filter by sport and hide the sports breakdown", () => {
    component.onSportChange(ElevateSport.Run);
    fixture.detectChanges();

    expect(component.stats.totals.count).toEqual(2);
    expect(fixture.nativeElement.textContent).not.toContain("Your top sports");

    component.onSportChange(ElevateSport.Run); // toggles back to all sports
    expect(component.selectedSport).toBeNull();
  });

  it("should open the story and render every slide", () => {
    component.playStory();
    fixture.detectChanges();

    const dialog = TestBed.inject(MatDialog);
    const story = dialog.openDialogs[0].componentInstance as YearInReviewStoryDialogComponent;
    const kinds: string[] = [];

    for (let i = 0; i < story.slides.length; i++) {
      story.goTo(i);
      fixture.detectChanges();
      kinds.push(story.current.kind);
      expect(document.querySelector(".story .content")).not.toBeNull();
    }

    expect(kinds[0]).toEqual("intro");
    expect(kinds).toContain("sports");
    expect(kinds[kinds.length - 1]).toEqual("summary");
    expect(document.querySelector(".summary-card").textContent).toContain(`${year}`);
    dialog.closeAll();
  });
});
