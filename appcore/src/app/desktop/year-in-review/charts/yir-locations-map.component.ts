import mapboxgl, { LngLatBounds } from "mapbox-gl";
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild
} from "@angular/core";
import { MapTokenService } from "../../mapbox/map-token.service";
import { LoggerService } from "../../../shared/services/logging/logger.service";

/**
 * Glowing heatmap of where activities took place (one point per activity center)
 */
@Component({
  selector: "app-yir-locations-map",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #mapContainer class="map"></div>
    <div class="fallback" *ngIf="unavailable">Map unavailable (no map token or no connection).</div>
  `,
  styles: [
    `
      :host {
        display: block;
        position: relative;
      }
      .map {
        height: 380px;
        border-radius: 16px;
        overflow: hidden;
      }
      .fallback {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.7;
      }
    `
  ]
})
export class YirLocationsMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  private static readonly SOURCE_ID = "yir-locations";
  private static readonly STYLE_URL = "mapbox://styles/mapbox/dark-v10";

  @Input() public locations: [number, number][] = []; // [lat, lng]
  @ViewChild("mapContainer", { static: true }) public mapContainer: ElementRef<HTMLDivElement>;

  public unavailable = false;
  private map: mapboxgl.Map;
  private loaded = false;

  constructor(
    @Inject(MapTokenService) private readonly mapTokenService: MapTokenService,
    @Inject(ChangeDetectorRef) private readonly cdr: ChangeDetectorRef,
    @Inject(LoggerService) private readonly logger: LoggerService
  ) {}

  private static toGeoJson(locations: [number, number][]): GeoJSON.FeatureCollection<GeoJSON.Point> {
    return {
      type: "FeatureCollection",
      features: locations.map(([lat, lng]) => ({
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: [lng, lat] }
      }))
    };
  }

  public ngAfterViewInit(): void {
    this.mapTokenService
      .get()
      .then(token => {
        if (!token) {
          throw new Error("No map token");
        }
        mapboxgl.accessToken = token;
        this.createMap();
      })
      .catch(err => {
        this.logger.warn("Year in review map unavailable", err);
        this.unavailable = true;
        this.cdr.markForCheck();
      });
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes.locations && this.loaded) {
      this.updateData();
    }
  }

  private createMap(): void {
    this.map = new mapboxgl.Map({
      container: this.mapContainer.nativeElement,
      style: YirLocationsMapComponent.STYLE_URL,
      attributionControl: false,
      center: [0, 20],
      zoom: 1,
      maxZoom: 14,
      pitchWithRotate: false,
      dragRotate: false
    });
    this.map.addControl(new mapboxgl.NavigationControl({ showCompass: false }));
    this.map.addControl(new mapboxgl.FullscreenControl());
    this.map.on("error", event => this.logger.warn("Year in review map error", event?.error));

    this.map.on("load", () => {
      this.map.addSource(YirLocationsMapComponent.SOURCE_ID, {
        type: "geojson",
        data: YirLocationsMapComponent.toGeoJson(this.locations)
      });

      this.map.addLayer({
        id: "yir-heat",
        type: "heatmap",
        source: YirLocationsMapComponent.SOURCE_ID,
        maxzoom: 12,
        paint: {
          "heatmap-weight": 1,
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 0, 1, 12, 3],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 6, 12, 28],
          "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.9, 12, 0.2],
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(0,0,0,0)",
            0.2,
            "#5a2a6e",
            0.4,
            "#a2307a",
            0.6,
            "#ec4b6c",
            0.8,
            "#fb8500",
            1,
            "#ffd166"
          ]
        }
      });

      this.map.addLayer({
        id: "yir-points",
        type: "circle",
        source: YirLocationsMapComponent.SOURCE_ID,
        minzoom: 8,
        paint: {
          "circle-radius": 5,
          "circle-color": "#ffd166",
          "circle-stroke-color": "#1b1035",
          "circle-stroke-width": 1,
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0, 10, 1]
        }
      });

      this.loaded = true;
      this.fitBounds();
    });
  }

  private updateData(): void {
    const source = this.map.getSource(YirLocationsMapComponent.SOURCE_ID) as mapboxgl.GeoJSONSource;
    if (source) {
      source.setData(YirLocationsMapComponent.toGeoJson(this.locations));
      this.fitBounds();
    }
  }

  private fitBounds(): void {
    if (!this.locations.length) {
      return;
    }
    const bounds = new LngLatBounds();
    this.locations.forEach(([lat, lng]) => bounds.extend([lng, lat]));
    this.map.fitBounds(bounds, { padding: 50, maxZoom: 11, duration: 1500 });
  }

  public ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
    }
  }
}
