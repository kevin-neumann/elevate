import { Directive, ElementRef, Inject, NgZone, OnDestroy, OnInit, Renderer2 } from "@angular/core";

/**
 * Adds the "revealed" class to its host once it scrolls into view (drives fade/slide-in CSS animations)
 */
@Directive({
  selector: "[appYirReveal]"
})
export class YirRevealDirective implements OnInit, OnDestroy {
  private observer: IntersectionObserver;

  constructor(
    @Inject(ElementRef) private readonly elementRef: ElementRef<HTMLElement>,
    @Inject(Renderer2) private readonly renderer: Renderer2,
    @Inject(NgZone) private readonly zone: NgZone
  ) {}

  public ngOnInit(): void {
    const element = this.elementRef.nativeElement;
    this.renderer.addClass(element, "yir-reveal");

    if (typeof IntersectionObserver === "undefined") {
      this.renderer.addClass(element, "revealed");
      return;
    }

    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            this.renderer.addClass(element, "revealed");
            this.observer.disconnect();
          }
        },
        { threshold: 0.12 }
      );
      this.observer.observe(element);
    });
  }

  public ngOnDestroy(): void {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}
