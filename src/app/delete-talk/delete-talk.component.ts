import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';

@Component({
  selector: 'app-delete-talk',
  standalone: true,
  imports: [A11yModule],
  templateUrl: './delete-talk.component.html',
  styleUrls: ['./delete-talk.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeleteTalkComponent {
  readonly title = input<string>('Confirm deletion');
  readonly message = input<string>('Are you sure you want to delete this item?');
  readonly itemName = input<string>('');
  readonly confirmLabel = input<string>('Delete');
  readonly cancelLabel = input<string>('Cancel');

  readonly confirm = output<void>();
  readonly cancel = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel.emit();
    }
  }
}
