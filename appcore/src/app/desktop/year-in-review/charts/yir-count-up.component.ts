import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  Input,
  NgZone,
  OnChanges,
  OnDestroy
} from "@angular/core";
import { YirFormatter } from "../models/yir-formatter";

/**
 * Number that counts up from 0 to its value once it scrolls into view
 */
@Component({
  selector: "app-yir-count-up",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ display }}`
})
export class YirCountUpComponent implements OnChanges, OnDestroy {
  @Input() public value: number = 0;
  @Input() public decimals: number = 0;
  @Input() public duration: number = 1400;

  public display: string = "0";
  private observer: IntersectionObserver;
  private frame: number;

  constructor(
    @Inject(ElementRef) private readonly elementRef: ElementRef<HTMLElement>,
    @Inject(ChangeDetectorRef) private readonly cdr: ChangeDetectorRef,
    @Inject(NgZone) private readonly zone: NgZone
  ) {}

  public ngOnChanges(): void {
    this.dispose();
    this.display = YirFormatter.number(0, this.decimals);

    if (typeof IntersectionObserver === "undefined") {
      this.display = YirFormatter.number(this.value, this.decimals);
      return;
    }

    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          this.observer.disconnect();
          this.animate();
        }
      });
      this.observer.observe(this.elementRef.nativeElement);
    });
  }

  private animate(): void {
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / this.duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.display = YirFormatter.number(this.value * eased, this.decimals);
      this.cdr.detectChanges();
      if (progress < 1) {
        this.frame = requestAnimationFrame(step);
      }
    };
    this.frame = requestAnimationFrame(step);
  }

  private dispose(): void {
    if (this.observer) {
      this.observer.disconnect();
    }
    if (this.frame) {
      cancelAnimationFrame(this.frame);
    }
  }

  public ngOnDestroy(): void {
    this.dispose();
  }
}
