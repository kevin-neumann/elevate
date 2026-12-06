import moment from "moment";
import { YearInReviewService } from "./year-in-review.service";
import { Activity } from "@elevate/shared/models/sync/activity.model";
import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";
import { YirChronotype, YirUnit } from "../models/year-in-review.model";

describe("YearInReviewService", () => {
  let service: YearInReviewService;
  let idCounter: number;

  /**
   * @param localDateTime local time e.g. "2025-03-10T08:00:00" (no offset to stay timezone independent)
   */
  const activity = (
    localDateTime: string,
    type: ElevateSport,
    stats: { distance?: number; movingTime?: number; elevationGain?: number; calories?: number } = {},
    extra: Partial<Activity> = {}
  ): Activity => {
    const start = moment(localDateTime);
    return {
      id: ++idCounter,
      name: `Activity ${idCounter}`,
      type,
      startTime: start.format(),
      endTime: start
        .clone()
        .add(stats.movingTime || 0, "seconds")
        .format(),
      startTimestamp: start.unix(),
      trainer: false,
      commute: false,
      stats: {
        distance: stats.distance || 0,
        movingTime: stats.movingTime || 0,
        elevationGain: stats.elevationGain || 0,
        calories: stats.calories || 0
      },
      ...extra
    } as Activity;
  };

  beforeEach(() => {
    service = new YearInReviewService();
    idCounter = 0;
  });

  it("should list available years descending and pick a default year", () => {
    const activities = [
      activity("2023-05-01T08:00:00", ElevateSport.Run),
      activity("2025-05-01T08:00:00", ElevateSport.Run),
      activity("2024-05-01T08:00:00", ElevateSport.Ride)
    ];

    expect(YearInReviewService.availableYears(activities)).toEqual([2025, 2024, 2023]);
    expect(YearInReviewService.defaultYear(activities, moment("2024-12-05"))).toEqual(2024);
    expect(YearInReviewService.defaultYear(activities, moment("2026-12-05"))).toEqual(2025);
    expect(YearInReviewService.defaultYear([], moment("2026-12-05"))).toBeNull();
  });

  it("should compute headline totals, sports and year over year deltas", () => {
    const activities = [
      activity("2025-01-10T07:00:00", ElevateSport.Run, { distance: 10000, movingTime: 3000, elevationGain: 100 }),
      activity("2025-01-12T07:00:00", ElevateSport.Ride, { distance: 50000, movingTime: 7200, elevationGain: 900 }),
      activity("2025-06-12T18:00:00", ElevateSport.Run, { distance: 5000, movingTime: 1800, calories: 400 }),
      activity("2024-03-01T07:00:00", ElevateSport.Run, { distance: 10000, movingTime: 3600, elevationGain: 500 }),
      activity("2026-03-01T07:00:00", ElevateSport.Run, { distance: 99999, movingTime: 9999 })
    ];

    const stats = service.compute(activities, 2025);

    expect(stats.totals).toEqual({
      count: 3,
      distance: 65000,
      movingTime: 12000,
      elevationGain: 1000,
      calories: 400
    });
    expect(stats.activeDays).toEqual(3);
    expect(stats.sports.map(s => s.type)).toEqual([ElevateSport.Ride, ElevateSport.Run]);
    expect(stats.sports[0].share).toBeCloseTo(0.6);
    expect(stats.months[0].count).toEqual(2);
    expect(stats.months[5].count).toEqual(1);
    expect(stats.bestMonth.month).toEqual(0);
    expect(stats.deltas.previousYear).toEqual(2024);
    expect(stats.deltas.count).toEqual(2); // 3 vs 1 => +200%
    expect(stats.deltas.distance).toBeCloseTo(5.5);
    expect(stats.deltas.elevationGain).toBeCloseTo(1);
  });

  it("should filter the whole review by sport", () => {
    const activities = [
      activity("2025-01-10T07:00:00", ElevateSport.Run, { distance: 10000, movingTime: 3000 }),
      activity("2025-01-12T07:00:00", ElevateSport.Ride, { distance: 50000, movingTime: 7200 }),
      activity("2025-02-12T07:00:00", ElevateSport.Run, { distance: 12000, movingTime: 3600 })
    ];

    const stats = service.compute(activities, 2025, ElevateSport.Run);

    expect(stats.totals.count).toEqual(2);
    expect(stats.totals.distance).toEqual(22000);
    expect(stats.deltas).toBeNull();
    expect(stats.records.find(r => r.key === "speed")).toBeDefined();
    expect(service.compute(activities, 2025).records.find(r => r.key === "speed")).toBeUndefined();
    expect(YearInReviewService.availableSports(activities, 2025)).toEqual([ElevateSport.Run, ElevateSport.Ride]);
  });

  it("should build a calendar grid with intensity levels and streaks", () => {
    const activities = [
      activity("2025-03-01T08:00:00", ElevateSport.Run, { movingTime: 600 }),
      activity("2025-03-02T08:00:00", ElevateSport.Run, { movingTime: 1200 }),
      activity("2025-03-03T08:00:00", ElevateSport.Run, { movingTime: 1800 }),
      activity("2025-03-04T08:00:00", ElevateSport.Run, { movingTime: 6000 }),
      activity("2025-03-10T08:00:00", ElevateSport.Run, { movingTime: 3000 })
    ];

    const stats = service.compute(activities, 2025);

    expect(stats.days.length).toEqual(365);
    expect(stats.days[0].date).toEqual("2025-01-01");
    expect(stats.days[0].weekday).toEqual(2); // Wednesday
    expect(stats.days[0].week).toEqual(0);
    expect(stats.days[5].week).toEqual(1); // Monday 6th Jan starts a new column
    expect(stats.weeksInGrid).toEqual(53);

    const level = (date: string) => stats.days.find(d => d.date === date).level;
    expect(level("2025-03-01")).toEqual(1);
    expect(level("2025-03-04")).toEqual(4);
    expect(level("2025-03-05")).toEqual(0);

    expect(stats.longestDayStreak).toEqual({ length: 4, start: "2025-03-01", end: "2025-03-04" });
    expect(stats.longestWeekStreak).toEqual(3); // weeks of Feb 24, Mar 3 and Mar 10
    expect(stats.busiestDay.date).toEqual("2025-03-04");
  });

  it("should find time of day habits", () => {
    const activities = [
      activity("2025-03-03T06:00:00", ElevateSport.Run),
      activity("2025-03-10T06:30:00", ElevateSport.Run),
      activity("2025-03-11T19:00:00", ElevateSport.Run)
    ];

    const stats = service.compute(activities, 2025);

    expect(stats.hours[6]).toEqual(2);
    expect(stats.favoriteHour).toEqual(6);
    expect(stats.weekdays[0]).toEqual(2); // Mondays
    expect(stats.favoriteWeekday).toEqual(0);
    expect(stats.chronotype).toEqual(YirChronotype.EARLY_BIRD);
  });

  it("should compute records, zones, split, devices, locations and fun facts", () => {
    const hard = activity(
      "2025-04-01T08:00:00",
      ElevateSport.Ride,
      { distance: 120000, movingTime: 14400, elevationGain: 2500, calories: 3000 },
      {
        device: "Edge 1040",
        latLngCenter: [45.1, 6.2],
        commute: true
      }
    );
    hard.stats.scores = { stress: { pss: 250 } } as any;
    hard.stats.power = { best20min: 280 } as any;
    hard.stats.heartRate = { max: 185, zones: [{ s: 600 }, { s: 1800 }] } as any;

    const indoor = activity(
      "2025-04-02T08:00:00",
      ElevateSport.VirtualRide,
      { distance: 30000, movingTime: 3600 },
      { trainer: true, device: "Edge 1040", latLngCenter: [1, 1] }
    );
    indoor.stats.heartRate = { max: 170, zones: [{ s: 1200 }, { s: 2400 }] } as any;

    const stats = service.compute([hard, indoor], 2025);

    const record = (key: string) => stats.records.find(r => r.key === key);
    expect(record("distance").activityId).toEqual(hard.id);
    expect(record("distance").unit).toEqual(YirUnit.DISTANCE);
    expect(record("stress").value).toEqual(250);
    expect(record("power").value).toEqual(280);
    expect(record("heartRate").value).toEqual(185);

    expect(stats.zones.map(z => z.seconds)).toEqual([1800, 4200]);
    expect(stats.zones[1].share).toBeCloseTo(0.7);

    expect(stats.split.indoorCount).toEqual(1);
    expect(stats.split.outdoorCount).toEqual(1);
    expect(stats.split.commuteCount).toEqual(1);
    expect(stats.split.commuteDistance).toEqual(120000);

    expect(stats.devices).toEqual([{ name: "Edge 1040", count: 2 }]);
    expect(stats.locations).toEqual([[45.1, 6.2]]); // Indoor activity excluded

    const everest = stats.funFacts.find(f => f.icon === "landscape");
    expect(everest.value).toBeCloseTo(2500 / YearInReviewService.EVEREST_HEIGHT_M);
    expect(stats.funFacts.find(f => f.icon === "local_pizza").value).toBeCloseTo(3000 / 285);
  });

  it("should handle a year without activities", () => {
    const stats = service.compute([activity("2024-04-01T08:00:00", ElevateSport.Run)], 2025);

    expect(stats.totals.count).toEqual(0);
    expect(stats.bestMonth).toBeNull();
    expect(stats.busiestDay).toBeNull();
    expect(stats.longestDayStreak).toBeNull();
    expect(stats.chronotype).toBeNull();
    expect(stats.records).toEqual([]);
    expect(stats.funFacts).toEqual([]);
  });
});
