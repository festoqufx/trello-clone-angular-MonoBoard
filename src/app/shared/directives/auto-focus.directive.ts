import { AfterViewInit, Directive, ElementRef, inject, input } from '@angular/core';

@Directive({
  selector: '[appAutoFocus]',
  standalone: true
})
export class AutoFocusDirective implements AfterViewInit {
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly selectOnFocus = input<boolean>(false);

  ngAfterViewInit(): void {
    queueMicrotask(() => {
      const el = this.elementRef.nativeElement;
      if (typeof el.focus === 'function') {
        el.focus();
      }
      if (this.selectOnFocus() && el instanceof HTMLInputElement) {
        el.select();
      }
    });
  }
}
