import { TestBed } from '@angular/core/testing';
import { DrawerComponent } from './drawer.component';

describe('DrawerComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DrawerComponent]
    }).compileComponents();
  });

  it('should render the workspace header and theme toggle button', () => {
    const fixture = TestBed.createComponent(DrawerComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.brand-name')?.textContent).toContain('MONOBOARD');
    expect(compiled.querySelector('.theme-toggle-btn')).toBeTruthy();
  });
});
