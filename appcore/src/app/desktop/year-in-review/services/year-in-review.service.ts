import _ from "lodash";
import moment from "moment";
import { Injectable } from "@angular/core";
import { Activity } from "@elevate/shared/models/sync/activity.model";
import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";
import {
  YearInReviewStats,
  YirChronotype,
  YirDay,
  YirDeltas,
  YirDevice,
  YirFunFact,
  YirMonthSummary,
  YirRecord,
  YirSplit,
  YirSportSummary,
  YirStreak,
  YirTotals,
  YirUnit,
  YirZoneTime
} from "../models/year-in-review.model";

/**
 * Pure computation of every "Year in Review" metric from synced activities.
 * Values are kept in base units (meters, seconds, kcal): formatting/unit conversion happens in the view.
 */
@Injectable()
export class YearInReviewService {
  public static readonly DATE_FORMAT = "YYYY-MM-DD";

  public static readonly EVEREST_HEIGHT_M = 8848.86;
  public static readonly EARTH_CIRCUMFERENCE_M = 40075016;
  public static readonly MARATHON_M = 42195;
  public static readonly PIZZA_SLICE_KCAL = 285;
  public static readonly FEATURE_FILM_S = 2 * 3600;

  public static yearOf(activity: Activity): number {
    return moment(activity.startTime).year();
  }

  public static availableYears(activities: Activity[]): number[] {
    return _.uniq(activities.map(a => YearInReviewService.yearOf(a))).sort((a, b) => b - a);
  }

  /**
   * Current year when it holds activities, otherwise the most recent year with activities
   */
  public static defaultYear(activities: Activity[], now: moment.Moment = moment()): number | null {
    const years = YearInReviewService.availableYears(activities);
    if (!years.length) {
      return null;
    }
    return years.includes(now.year()) ? now.year() : years[0];
  }

  public static availableSports(activities: Activity[], year: number): ElevateSport[] {
    const yearActivities = activities.filter(a => YearInReviewService.yearOf(a) === year);
    return _(yearActivities)
      .countBy(a => a.type)
      .toPairs()
      .orderBy(pair => pair[1], "desc")
      .map(pair => pair[0] as ElevateSport)
      .value();
  }

  public static computeTotals(activities: Activity[]): YirTotals {
    const totals: YirTotals = { count: 0, distance: 0, movingTime: 0, elevationGain: 0, calories: 0 };
    for (const activity of activities) {
      totals.count++;
      totals.distance += activity.stats?.distance || 0;
      totals.movingTime += activity.stats?.movingTime || activity.stats?.elapsedTime || 0;
      totals.elevationGain += activity.stats?.elevationGain || 0;
      totals.calories += activity.stats?.calories || 0;
    }
    return totals;
  }

  private static ratio(current: number, previous: number): number | null {
    return previous > 0 ? (current - previous) / previous : null;
  }

  private static stressScoreOf(activity: Activity): number | null {
    const stress = activity.stats?.scores?.stress;
    if (!stress) {
      return null;
    }
    const score = stress.pss || stress.rss || stress.hrss || stress.sss;
    return _.isFinite(score) && score > 0 ? score : null;
  }

  public compute(allActivities: Activity[], year: number, sport: ElevateSport | null = null): YearInReviewStats {
    const sportFilter = (a: Activity) => !sport || a.type === sport;
    const activities = _.sortBy(
      allActivities.filter(a => YearInReviewService.yearOf(a) === year && sportFilter(a)),
      a => a.startTimestamp || moment(a.startTime).valueOf()
    );
    const previousActivities = allActivities.filter(a => YearInReviewService.yearOf(a) === year - 1 && sportFilter(a));

    const totals = YearInReviewService.computeTotals(activities);
    const daysInYear = moment({ year }).isLeapYear() ? 366 : 365;
    const days = this.computeDays(activities, year);
    const activeDays = days.filter(d => d.count > 0).length;
    const months = this.computeMonths(activities);
    const hours = this.computeHours(activities);
    const weekdays = this.computeWeekdays(activities);

    return {
      year,
      sport,
      totals,
      activeDays,
      restDays: this.elapsedDaysInYear(year, daysInYear) - activeDays,
      daysInYear,
      deltas: this.computeDeltas(totals, previousActivities, year - 1),
      sports: this.computeSports(activities, totals),
      months,
      bestMonth: activities.length ? _.maxBy(months, m => m.movingTime) : null,
      days,
      weeksInGrid: (_.max(days.map(d => d.week)) ?? 0) + 1,
      busiestDay: activities.length ? _.maxBy(days, d => d.movingTime) : null,
      longestDayStreak: this.computeLongestDayStreak(days),
      longestWeekStreak: this.computeLongestWeekStreak(activities),
      hours,
      weekdays,
      favoriteWeekday: activities.length ? weekdays.indexOf(_.max(weekdays)) : null,
      favoriteHour: activities.length ? hours.indexOf(_.max(hours)) : null,
      chronotype: this.computeChronotype(hours),
      records: this.computeRecords(activities, sport),
      zones: this.computeZones(activities),
      split: this.computeSplit(activities),
      devices: this.computeDevices(activities),
      locations: this.computeLocations(activities),
      funFacts: this.computeFunFacts(totals)
    };
  }

  /**
   * Number of days of the year already elapsed (full year for past years)
   */
  private elapsedDaysInYear(year: number, daysInYear: number, now: moment.Moment = moment()): number {
    if (year < now.year()) {
      return daysInYear;
    }
    if (year > now.year()) {
      return 0;
    }
    return now.dayOfYear();
  }

  public computeDeltas(current: YirTotals, previousActivities: Activity[], previousYear: number): YirDeltas | null {
    if (!previousActivities.length) {
      return null;
    }
    const previous = YearInReviewService.computeTotals(previousActivities);
    return {
      previousYear,
      count: YearInReviewService.ratio(current.count, previous.count),
      distance: YearInReviewService.ratio(current.distance, previous.distance),
      movingTime: YearInReviewService.ratio(current.movingTime, previous.movingTime),
      elevationGain: YearInReviewService.ratio(current.elevationGain, previous.elevationGain)
    };
  }

  public computeSports(activities: Activity[], totals: YirTotals): YirSportSummary[] {
    return _(activities)
      .groupBy(a => a.type)
      .map((group: Activity[], type: string) => {
        const sportTotals = YearInReviewService.computeTotals(group);
        return {
          ...sportTotals,
          type: type as ElevateSport,
          share: totals.movingTime > 0 ? sportTotals.movingTime / totals.movingTime : sportTotals.count / totals.count
        };
      })
      .orderBy(["movingTime", "count"], ["desc", "desc"])
      .value();
  }

  public computeMonths(activities: Activity[]): YirMonthSummary[] {
    const byMonth = _.groupBy(activities, a => moment(a.startTime).month());
    return _.range(0, 12).map(month => ({ month, ...YearInReviewService.computeTotals(byMonth[month] || []) }));
  }

  public computeDays(activities: Activity[], year: number): YirDay[] {
    const byDate = _.groupBy(activities, a => moment(a.startTime).format(YearInReviewService.DATE_FORMAT));
    const jan1 = moment({ year, month: 0, date: 1 });
    const jan1Weekday = (jan1.day() + 6) % 7; // Monday = 0
    const daysInYear = jan1.isLeapYear() ? 366 : 365;

    const days: YirDay[] = _.range(0, daysInYear).map(dayOfYear => {
      const date = jan1.clone().add(dayOfYear, "days");
      const dateString = date.format(YearInReviewService.DATE_FORMAT);
      const dayTotals = YearInReviewService.computeTotals(byDate[dateString] || []);
      return {
        date: dateString,
        dayOfYear,
        weekday: (date.day() + 6) % 7,
        week: Math.floor((dayOfYear + jan1Weekday) / 7),
        count: dayTotals.count,
        movingTime: dayTotals.movingTime,
        distance: dayTotals.distance,
        level: 0
      };
    });

    // Bucket active days into 4 intensity levels using moving time quartiles
    const activeTimes = days
      .filter(d => d.count > 0)
      .map(d => d.movingTime)
      .sort((a, b) => a - b);
    const quantile = (q: number) => activeTimes[Math.min(activeTimes.length - 1, Math.floor(q * activeTimes.length))];
    const thresholds = activeTimes.length ? [quantile(0.25), quantile(0.5), quantile(0.75)] : [];

    for (const day of days) {
      if (day.count > 0) {
        day.level = 1 + thresholds.filter(threshold => day.movingTime > threshold).length;
      }
    }
    return days;
  }

  public computeLongestDayStreak(days: YirDay[]): YirStreak | null {
    let best: YirStreak = null;
    let currentStart: YirDay = null;
    let currentLength = 0;

    for (const day of days) {
      if (day.count > 0) {
        if (!currentStart) {
          currentStart = day;
        }
        currentLength++;
        if (!best || currentLength > best.length) {
          best = { length: currentLength, start: currentStart.date, end: day.date };
        }
      } else {
        currentStart = null;
        currentLength = 0;
      }
    }
    return best;
  }

  /**
   * Longest run of consecutive ISO weeks holding at least one activity
   */
  public computeLongestWeekStreak(activities: Activity[]): number {
    const weekStarts = _.uniq(
      activities.map(a => moment(a.startTime).startOf("isoWeek").format(YearInReviewService.DATE_FORMAT))
    )
      .sort()
      .map(date => moment(date, YearInReviewService.DATE_FORMAT));

    let best = 0;
    let current = 0;
    let previousWeekStart: moment.Moment = null;

    for (const weekStart of weekStarts) {
      current = previousWeekStart && weekStart.diff(previousWeekStart, "days") === 7 ? current + 1 : 1;
      best = Math.max(best, current);
      previousWeekStart = weekStart;
    }
    return best;
  }

  public computeHours(activities: Activity[]): number[] {
    const hours = _.fill(Array(24), 0);
    activities.forEach(a => hours[moment(a.startTime).hour()]++);
    return hours;
  }

  public computeWeekdays(activities: Activity[]): number[] {
    const weekdays = _.fill(Array(7), 0);
    activities.forEach(a => weekdays[(moment(a.startTime).day() + 6) % 7]++);
    return weekdays;
  }

  public computeChronotype(hours: number[]): YirChronotype | null {
    const sum = (from: number, to: number) => _.sum(hours.slice(from, to));
    const buckets: [YirChronotype, number][] = [
      [YirChronotype.EARLY_BIRD, sum(4, 10)],
      [YirChronotype.LUNCH_BREAKER, sum(10, 14)],
      [YirChronotype.AFTERNOON_ACHIEVER, sum(14, 18)],
      [YirChronotype.NIGHT_OWL, sum(18, 24) + sum(0, 4)]
    ];
    const best = _.maxBy(buckets, b => b[1]);
    return best[1] > 0 ? best[0] : null;
  }

  public computeRecords(activities: Activity[], sport: ElevateSport | null): YirRecord[] {
    const records: YirRecord[] = [];

    const addRecord = (
      key: string,
      label: string,
      icon: string,
      unit: YirUnit,
      valueOf: (a: Activity) => number | null
    ) => {
      const candidates = activities
        .map(activity => ({ activity, value: valueOf(activity) }))
        .filter(c => _.isFinite(c.value) && c.value > 0);
      const best = _.maxBy(candidates, c => c.value);
      if (best) {
        records.push({
          key,
          label,
          icon,
          unit,
          value: best.value,
          activityId: best.activity.id,
          activityName: best.activity.name,
          activityType: best.activity.type,
          date: best.activity.startTime
        });
      }
    };

    addRecord("distance", "Longest distance", "straighten", YirUnit.DISTANCE, a => a.stats?.distance);
    addRecord("time", "Longest session", "timer", YirUnit.DURATION, a => a.stats?.movingTime);
    addRecord("elevation", "Biggest climb", "terrain", YirUnit.ELEVATION, a => a.stats?.elevationGain);
    addRecord("stress", "Toughest effort", "local_fire_department", YirUnit.SCORE, a =>
      YearInReviewService.stressScoreOf(a)
    );
    if (sport) {
      // Average speed only makes sense when comparing the same sport
      // Value in meters per second
      addRecord("speed", "Fastest average", "speed", YirUnit.SPEED, a =>
        (a.stats?.distance || 0) > 1000 && a.stats?.movingTime > 0 ? a.stats.distance / a.stats.movingTime : null
      );
    }
    addRecord("power", "Best 20 min power", "bolt", YirUnit.WATTS, a => a.stats?.power?.best20min);
    addRecord("heartRate", "Highest heart rate", "favorite", YirUnit.BPM, a => a.stats?.heartRate?.max);

    return records;
  }

  public computeZones(activities: Activity[]): YirZoneTime[] {
    const seconds: number[] = [];
    for (const activity of activities) {
      const zones = activity.stats?.heartRate?.zones;
      if (!zones?.length) {
        continue;
      }
      zones.forEach((zone, index) => {
        seconds[index] = (seconds[index] || 0) + (zone.s || 0);
      });
    }
    const total = _.sum(seconds);
    if (!total) {
      return [];
    }
    return seconds.map((s, index) => ({ zone: index + 1, seconds: s || 0, share: (s || 0) / total }));
  }

  public computeSplit(activities: Activity[]): YirSplit {
    const split: YirSplit = {
      indoorCount: 0,
      outdoorCount: 0,
      indoorTime: 0,
      outdoorTime: 0,
      commuteCount: 0,
      commuteDistance: 0
    };
    for (const activity of activities) {
      const time = activity.stats?.movingTime || 0;
      if (activity.trainer) {
        split.indoorCount++;
        split.indoorTime += time;
      } else {
        split.outdoorCount++;
        split.outdoorTime += time;
      }
      if (activity.commute) {
        split.commuteCount++;
        split.commuteDistance += activity.stats?.distance || 0;
      }
    }
    return split;
  }

  public computeDevices(activities: Activity[]): YirDevice[] {
    return _(activities)
      .map(a => (a.device || "").trim())
      .filter(name => !!name)
      .countBy()
      .toPairs()
      .map(([name, count]) => ({ name, count }))
      .orderBy("count", "desc")
      .take(5)
      .value();
  }

  public computeLocations(activities: Activity[]): [number, number][] {
    return activities
      .filter(a => !a.trainer && a.latLngCenter?.length === 2)
      .map(a => a.latLngCenter as [number, number])
      .filter(([lat, lng]) => _.isFinite(lat) && _.isFinite(lng) && !(lat === 0 && lng === 0));
  }

  public computeFunFacts(totals: YirTotals): YirFunFact[] {
    const earthRatio = totals.distance / YearInReviewService.EARTH_CIRCUMFERENCE_M;
    const facts: YirFunFact[] = [
      {
        icon: "landscape",
        value: totals.elevationGain / YearInReviewService.EVEREST_HEIGHT_M,
        label: "× Mount Everest",
        detail: "climbed, from sea level to summit"
      },
      earthRatio >= 1
        ? { icon: "public", value: earthRatio, label: "laps of the Earth", detail: "around the equator" }
        : {
            icon: "public",
            value: earthRatio * 100,
            label: "% around the Earth",
            detail: "of the way around the equator"
          },
      {
        icon: "emoji_events",
        value: totals.distance / YearInReviewService.MARATHON_M,
        label: "marathons",
        detail: "worth of distance covered"
      },
      {
        icon: "local_pizza",
        value: totals.calories / YearInReviewService.PIZZA_SLICE_KCAL,
        label: "slices of pizza",
        detail: "burned off in calories"
      },
      {
        icon: "movie",
        value: totals.movingTime / YearInReviewService.FEATURE_FILM_S,
        label: "feature films",
        detail: "you could have watched instead"
      }
    ];
    return facts.filter(fact => fact.value > 0.05);
  }
}
