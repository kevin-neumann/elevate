import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { CoreModule } from "../../core/core.module";
import { YearInReviewComponent } from "./year-in-review.component";
import { YearInReviewService } from "./services/year-in-review.service";
import { YirPeakFitnessService } from "./services/yir-peak-fitness.service";
import { FitnessService } from "../../fitness-trend/shared/services/fitness.service";
import { YirCalendarHeatmapComponent } from "./charts/yir-calendar-heatmap.component";
import { YirClockChartComponent } from "./charts/yir-clock-chart.component";
import { YirBarChartComponent } from "./charts/yir-bar-chart.component";
import { YirDonutChartComponent } from "./charts/yir-donut-chart.component";
import { YirCountUpComponent } from "./charts/yir-count-up.component";
import { YirRevealDirective } from "./charts/yir-reveal.directive";
import { YirLocationsMapComponent } from "./charts/yir-locations-map.component";
import { YearInReviewStoryDialogComponent } from "./story/year-in-review-story-dialog.component";

const routes: Routes = [{ path: "", component: YearInReviewComponent }];

@NgModule({
  imports: [CoreModule, RouterModule.forChild(routes)],
  declarations: [
    YearInReviewComponent,
    YearInReviewStoryDialogComponent,
    YirCalendarHeatmapComponent,
    YirClockChartComponent,
    YirBarChartComponent,
    YirDonutChartComponent,
    YirCountUpComponent,
    YirRevealDirective,
    YirLocationsMapComponent
  ],
  providers: [YearInReviewService, YirPeakFitnessService, FitnessService]
})
export class YearInReviewModule {}
