import _ from "lodash";
import { Inject, Injectable } from "@angular/core";
import { FitnessService } from "../../../fitness-trend/shared/services/fitness.service";
import { FitnessTrendConfigModel } from "../../../fitness-trend/shared/models/fitness-trend-config.model";
import { HeartRateImpulseMode } from "../../../fitness-trend/shared/enums/heart-rate-impulse-mode.enum";
import { DayFitnessTrendModel } from "../../../fitness-trend/shared/models/day-fitness-trend.model";
import { YirPeakFitness } from "../models/year-in-review.model";
import { LoggerService } from "../../../shared/services/logging/logger.service";

/**
 * Finds the peak fitness (CTL) of a year using the same settings the user saved in the Fitness Trend section.
 * Storage keys & defaults mirror FitnessTrendComponent (not imported to keep that component out of this chunk).
 */
@Injectable()
export class YirPeakFitnessService {
  private static readonly DEFAULT_CONFIG: FitnessTrendConfigModel = {
    heartRateImpulseMode: HeartRateImpulseMode.HRSS,
    initializedFitnessTrendModel: { ctl: null, atl: null },
    allowEstimatedPowerStressScore: true,
    allowEstimatedRunningStressScore: true,
    ignoreBeforeDate: null,
    ignoreActivityNamePatterns: null
  };
  private static readonly LS_CONFIG_KEY = "fitnessTrend_config";
  private static readonly LS_POWER_METER_ENABLED_KEY = "fitnessTrend_powerMeterEnabled";
  private static readonly LS_SWIM_ENABLED_KEY = "fitnessTrend_swimEnabled";
  private static readonly LS_EBIKE_ENABLED_KEY = "fitnessTrend_EBikeRidesEnabled";

  private trendCache: Promise<DayFitnessTrendModel[]> = null;

  constructor(
    @Inject(FitnessService) private readonly fitnessService: FitnessService,
    @Inject(LoggerService) private readonly logger: LoggerService
  ) {}

  private static readBool(key: string, defaultValue: boolean): boolean {
    const value = localStorage.getItem(key);
    return value ? value === "true" : defaultValue;
  }

  public clearCache(): void {
    this.trendCache = null;
  }

  public peakOf(year: number): Promise<YirPeakFitness | null> {
    return this.trend()
      .then(trend => {
        const yearDays = trend.filter(day => !day.previewDay && day.date.getFullYear() === year);
        if (!yearDays.length) {
          return null;
        }
        const peak = _.maxBy(yearDays, day => day.ctl);
        if (!peak || !(peak.ctl > 0)) {
          return null;
        }
        return {
          ctl: peak.ctl,
          date: peak.dateString,
          startCtl: _.first(yearDays).ctl,
          endCtl: _.last(yearDays).ctl
        };
      })
      .catch(err => {
        this.logger.warn("Unable to compute peak fitness for year in review", err);
        return null;
      });
  }

  private trend(): Promise<DayFitnessTrendModel[]> {
    if (!this.trendCache) {
      const saved = localStorage.getItem(YirPeakFitnessService.LS_CONFIG_KEY);
      const config: FitnessTrendConfigModel = !_.isEmpty(saved)
        ? (JSON.parse(saved) as FitnessTrendConfigModel)
        : YirPeakFitnessService.DEFAULT_CONFIG;

      const isHrss = config.heartRateImpulseMode !== HeartRateImpulseMode.TRIMP;
      const powerEnabled =
        isHrss && YirPeakFitnessService.readBool(YirPeakFitnessService.LS_POWER_METER_ENABLED_KEY, true);
      const swimEnabled = isHrss && YirPeakFitnessService.readBool(YirPeakFitnessService.LS_SWIM_ENABLED_KEY, true);
      const skipTypes = YirPeakFitnessService.readBool(YirPeakFitnessService.LS_EBIKE_ENABLED_KEY, false)
        ? []
        : ["EBikeRide"];

      this.trendCache = this.fitnessService.computeTrend(config, powerEnabled, swimEnabled, skipTypes);
    }
    return this.trendCache;
  }
}
