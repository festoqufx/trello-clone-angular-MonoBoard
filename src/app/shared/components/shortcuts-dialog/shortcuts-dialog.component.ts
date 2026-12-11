import { ChangeDetectionStrategy, Component, HostListener, output } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';

interface ShortcutEntry {
  keys: string[];
  description: string;
}

@Component({
  selector: 'app-shortcuts-dialog',
  standalone: true,
  imports: [A11yModule],
  templateUrl: './shortcuts-dialog.component.html',
  styleUrls: ['./shortcuts-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShortcutsDialogComponent {
  readonly close = output<void>();

  readonly shortcuts: ShortcutEntry[] = [
    { keys: ['/'], description: 'Focus instant card search' },
    { keys: ['N'], description: 'Create a new detailed card in the first list' },
    { keys: ['T'], description: 'Toggle Light Mode / Dark Mode' },
    { keys: ['B'], description: 'Toggle workspace sidebar' },
    { keys: ['F'], description: 'Toggle filter toolbar' },
    { keys: ['?'], description: 'Open keyboard shortcuts reference' },
    { keys: ['Esc'], description: 'Close active dialog, menu, or clear search' }
  ];

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }
}
