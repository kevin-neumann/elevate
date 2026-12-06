import _ from "lodash";
import moment from "moment";
import { Constant } from "@elevate/shared/constants/constant";
import { ElevateSport } from "@elevate/shared/enums/elevate-sport.enum";
import { YirUnit } from "./year-in-review.model";

/**
 * Formats base unit values (meters, seconds, m/s) for display in metric or imperial system
 */
export class YirFormatter {
  public static readonly MONTHS_SHORT = moment.monthsShort();
  public static readonly MONTHS = moment.months();
  public static readonly WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  public static readonly WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  public static readonly PALETTE: string[] = [
    "#ff4d6d",
    "#ffb703",
    "#3ddc97",
    "#4cc9f0",
    "#9b5de5",
    "#f15bb5",
    "#fb8500",
    "#90be6d"
  ];

  private static readonly SPORT_ICONS: Partial<Record<ElevateSport, string>> = {
    [ElevateSport.Run]: "directions_run",
    [ElevateSport.VirtualRun]: "directions_run",
    [ElevateSport.Ride]: "directions_bike",
    [ElevateSport.VirtualRide]: "directions_bike",
    [ElevateSport.EBikeRide]: "electric_bike",
    [ElevateSport.Swim]: "pool",
    [ElevateSport.Walk]: "directions_walk",
    [ElevateSport.Hike]: "hiking",
    [ElevateSport.AlpineSki]: "downhill_skiing",
    [ElevateSport.BackcountrySki]: "downhill_skiing",
    [ElevateSport.Rowing]: "rowing",
    [ElevateSport.Kayaking]: "kayaking",
    [ElevateSport.Canoeing]: "kayaking",
    [ElevateSport.WeightTraining]: "fitness_center",
    [ElevateSport.Crossfit]: "fitness_center",
    [ElevateSport.Yoga]: "self_improvement",
    [ElevateSport.Golf]: "golf_course",
    [ElevateSport.Tennis]: "sports_tennis",
    [ElevateSport.Football]: "sports_soccer",
    [ElevateSport.Basketball]: "sports_basketball",
    [ElevateSport.Snowboard]: "snowboarding",
    [ElevateSport.IceSkate]: "ice_skating",
    [ElevateSport.Surfing]: "surfing",
    [ElevateSport.Skateboard]: "skateboarding",
    [ElevateSport.Climbing]: "terrain",
    [ElevateSport.RockClimbing]: "terrain"
  };

  constructor(public readonly isMetric: boolean) {}

  public static sportLabel(sport: ElevateSport | string): string {
    return _.startCase(sport);
  }

  public static sportIcon(sport: ElevateSport | string): string {
    return YirFormatter.SPORT_ICONS[sport as ElevateSport] || "sports";
  }

  public static color(index: number): string {
    return YirFormatter.PALETTE[index % YirFormatter.PALETTE.length];
  }

  public static number(value: number, decimals: number = 0): string {
    return (value || 0).toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  /**
   * Picks a sensible number of decimals for "fun" values: 0.42, 3.4, 128
   */
  public static smart(value: number): string {
    const decimals = value < 1 ? 2 : value < 10 ? 1 : 0;
    return YirFormatter.number(value, decimals);
  }

  public static percent(ratio: number, signed: boolean = false): string {
    const value = Math.round(ratio * 100);
    return `${signed && value > 0 ? "+" : ""}${value}%`;
  }

  public static date(isoOrDate: string, format: string = "MMM D"): string {
    return moment(isoOrDate).format(format);
  }

  public static hour(hour: number): string {
    return moment({ hour }).format("h A");
  }

  public get distanceUnit(): string {
    return this.isMetric ? "km" : "mi";
  }

  public get elevationUnit(): string {
    return this.isMetric ? "m" : "ft";
  }

  public get speedUnit(): string {
    return this.isMetric ? "km/h" : "mph";
  }

  public distanceValue(meters: number): number {
    const km = (meters || 0) / 1000;
    return this.isMetric ? km : km * Constant.KM_TO_MILE_FACTOR;
  }

  public distance(meters: number, withUnit: boolean = true): string {
    const value = this.distanceValue(meters);
    const formatted = YirFormatter.number(value, value < 100 ? 1 : 0);
    return withUnit ? `${formatted} ${this.distanceUnit}` : formatted;
  }

  public elevationValue(meters: number): number {
    return this.isMetric ? meters || 0 : (meters || 0) * Constant.METER_TO_FEET_FACTOR;
  }

  public elevation(meters: number, withUnit: boolean = true): string {
    const formatted = YirFormatter.number(this.elevationValue(meters));
    return withUnit ? `${formatted} ${this.elevationUnit}` : formatted;
  }

  public hoursValue(seconds: number): number {
    return (seconds || 0) / 3600;
  }

  public duration(seconds: number): string {
    const totalMinutes = Math.round((seconds || 0) / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) {
      return `${minutes}m`;
    }
    return `${YirFormatter.number(hours)}h ${minutes.toString().padStart(2, "0")}m`;
  }

  public speed(metersPerSecond: number): string {
    const kph = metersPerSecond * Constant.MPS_KPH_FACTOR;
    const value = this.isMetric ? kph : kph * Constant.KM_TO_MILE_FACTOR;
    return `${YirFormatter.number(value, 1)} ${this.speedUnit}`;
  }

  public unit(value: number, unit: YirUnit): string {
    switch (unit) {
      case YirUnit.DISTANCE:
        return this.distance(value);
      case YirUnit.ELEVATION:
        return this.elevation(value);
      case YirUnit.DURATION:
        return this.duration(value);
      case YirUnit.SPEED:
        return this.speed(value);
      case YirUnit.WATTS:
        return `${YirFormatter.number(value)} W`;
      case YirUnit.BPM:
        return `${YirFormatter.number(value)} bpm`;
      case YirUnit.SCORE:
        return `${YirFormatter.number(value)} TSS`;
      default:
        return YirFormatter.number(value);
    }
  }
}
