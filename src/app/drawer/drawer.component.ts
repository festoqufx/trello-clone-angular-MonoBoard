import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { BoardService } from '../board.service';
import { ThemeService } from '../shared/services/theme.service';
import { Board } from '../shared/models/schema.model';
import { AutoFocusDirective } from '../shared/directives/auto-focus.directive';

@Component({
  selector: 'app-drawer',
  standalone: true,
  imports: [AutoFocusDirective],
  templateUrl: './drawer.component.html',
  styleUrls: ['./drawer.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DrawerComponent {
  readonly boardService = inject(BoardService);
  readonly themeService = inject(ThemeService);

  readonly sidebarOpen = input<boolean>(false);
  readonly searchQuery = input<string>('');
  readonly filtersOpen = input<boolean>(false);
  readonly activeFilterCount = input<number>(0);
  readonly totalCards = input<number>(0);
  readonly visibleCards = input<number>(0);

  readonly toggleSidebar = output<void>();
  readonly closeSidebar = output<void>();
  readonly searchChange = output<string>();
  readonly toggleFilters = output<void>();
  readonly newCard = output<void>();
  readonly openShortcuts = output<void>();
  readonly requestDeleteBoard = output<Board>();
  readonly requestResetWorkspace = output<void>();

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('importFileInput') importFileInputRef?: ElementRef<HTMLInputElement>;

  readonly creatingBoard = signal<boolean>(false);
  readonly newBoardTitle = signal<string>('');
  readonly editingBoardTitle = signal<boolean>(false);
  readonly editTitleDraft = signal<string>('');

  readonly boards = this.boardService.boards;
  readonly activeBoard = this.boardService.activeBoard;
  readonly isDark = this.themeService.isDark;

  readonly cardCountByBoard = computed(() => {
    const counts = new Map<string, number>();
    for (const board of this.boards()) {
      const total = board.tracks.reduce((sum, track) => sum + track.talks.length, 0);
      counts.set(board.id, total);
    }
    return counts;
  });

  constructor() {
    effect(() => {
      this.boardService.activeBoardId();
      this.editingBoardTitle.set(false);
    });
  }

  focusSearch(): void {
    this.searchInputRef?.nativeElement.focus();
    this.searchInputRef?.nativeElement.select();
  }

  onSelectBoard(boardId: string): void {
    this.boardService.selectBoard(boardId);
    this.closeSidebarOnCompactViewport();
  }

  onOpenShortcuts(): void {
    this.closeSidebarOnCompactViewport();
    this.openShortcuts.emit();
  }

  onRequestResetWorkspace(): void {
    this.closeSidebarOnCompactViewport();
    this.requestResetWorkspace.emit();
  }

  private closeSidebarOnCompactViewport(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      this.closeSidebar.emit();
    }
  }

  startCreateBoard(): void {
    this.creatingBoard.set(true);
    this.newBoardTitle.set('');
  }

  submitCreateBoard(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const title = this.newBoardTitle().trim();
    if (!title) {
      return;
    }
    this.boardService.createBoard(title);
    this.creatingBoard.set(false);
    this.newBoardTitle.set('');
  }

  cancelCreateBoard(event?: Event): void {
    event?.stopPropagation();
    this.creatingBoard.set(false);
    this.newBoardTitle.set('');
  }

  startEditActiveBoardTitle(): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.editTitleDraft.set(board.title);
    this.editingBoardTitle.set(true);
  }

  commitActiveBoardTitle(): void {
    if (!this.editingBoardTitle()) {
      return;
    }
    const board = this.activeBoard();
    const updated = this.editTitleDraft().trim();
    this.editingBoardTitle.set(false);
    if (board && updated && updated !== board.title) {
      this.boardService.renameBoard(board.id, updated);
    }
  }

  cancelEditActiveBoardTitle(event?: Event): void {
    event?.stopPropagation();
    this.editingBoardTitle.set(false);
  }

  onDuplicateBoard(board: Board, event: Event): void {
    event.stopPropagation();
    this.boardService.duplicateBoard(board.id);
  }

  onDeleteBoard(board: Board, event: Event): void {
    event.stopPropagation();
    this.requestDeleteBoard.emit(board);
  }

  exportWorkspace(): void {
    const json = this.boardService.exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `monoboard-workspace-${dateStamp}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.boardService.notify('Exported workspace JSON');
  }

  triggerImport(): void {
    this.importFileInputRef?.nativeElement.click();
  }

  onImportFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.boardService.importWorkspaceJson(reader.result);
      }
      inputEl.value = '';
    };
    reader.onerror = () => {
      this.boardService.notify('Could not read the selected file.');
      inputEl.value = '';
    };
    reader.readAsText(file);
  }
}
