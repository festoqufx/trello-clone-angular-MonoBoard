import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  ViewChild,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { BoardService } from './board.service';
import { ThemeService } from './shared/services/theme.service';
import {
  Board,
  IssueType,
  Priority,
  SortMode,
  Talk,
  Track
} from './shared/models/schema.model';
import { ISSUE_TYPES_LIST, PRIORITIES_LIST } from './shared/appConstants';
import { DrawerComponent } from './drawer/drawer.component';
import { CardComponent } from './card/card.component';
import { EditTalkComponent, EditTalkResult } from './edit-talk/edit-talk.component';
import { DeleteTalkComponent } from './delete-talk/delete-talk.component';
import { ShortcutsDialogComponent } from './shared/components/shortcuts-dialog/shortcuts-dialog.component';
import { AutoFocusDirective } from './shared/directives/auto-focus.directive';

interface EditorModalState {
  talk: Talk | null;
  trackId: string;
  editMode: boolean;
}

interface ConfirmModalState {
  title: string;
  message: string;
  itemName?: string;
  confirmLabel: string;
  onConfirm: () => void;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    DragDropModule,
    DrawerComponent,
    CardComponent,
    EditTalkComponent,
    DeleteTalkComponent,
    ShortcutsDialogComponent,
    AutoFocusDirective
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  readonly boardService = inject(BoardService);
  readonly themeService = inject(ThemeService);

  @ViewChild(DrawerComponent) drawer?: DrawerComponent;

  readonly issueTypes = ISSUE_TYPES_LIST;
  readonly priorities = PRIORITIES_LIST;

  readonly sidebarOpen = signal<boolean>(
    typeof window !== 'undefined' ? window.innerWidth >= 1200 : false
  );
  readonly filtersOpen = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly issueTypeFilter = signal<IssueType | 'all'>('all');
  readonly priorityFilter = signal<Priority | 'all'>('all');
  readonly tagFilter = signal<string | 'all'>('all');

  readonly openMenuTrackId = signal<string | null>(null);
  readonly openMoveMenuCardId = signal<string | null>(null);
  readonly editingTrackId = signal<string | null>(null);
  readonly editingTrackTitle = signal<string>('');

  readonly quickAddTrackId = signal<string | null>(null);
  readonly quickAddText = signal<string>('');

  readonly addingTrack = signal<boolean>(false);
  readonly newTrackTitle = signal<string>('');

  readonly editorModal = signal<EditorModalState | null>(null);
  readonly confirmModal = signal<ConfirmModalState | null>(null);
  readonly shortcutsOpen = signal<boolean>(false);

  readonly activeBoard = this.boardService.activeBoard;
  readonly toast = this.boardService.toast;

  readonly connectedTrackIds = computed(() =>
    (this.activeBoard()?.tracks ?? [])
      .filter(track => !track.collapsed)
      .map(track => track.id)
  );

  readonly availableTags = computed<string[]>(() => {
    const board = this.activeBoard();
    if (!board) {
      return [];
    }
    const set = new Set<string>();
    for (const track of board.tracks) {
      for (const talk of track.talks) {
        for (const tag of talk.tags) {
          set.add(tag.name);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.issueTypeFilter() !== 'all') count++;
    if (this.priorityFilter() !== 'all') count++;
    if (this.tagFilter() !== 'all') count++;
    return count;
  });

  readonly hasAnyFilter = computed(
    () => this.activeFilterCount() > 0 || this.searchQuery().trim().length > 0
  );

  readonly filteredTracks = computed(() => {
    const board = this.activeBoard();
    if (!board) {
      return [];
    }
    const query = this.searchQuery().trim().toLowerCase();
    const issueFilter = this.issueTypeFilter();
    const priorityFilter = this.priorityFilter();
    const tagFilter = this.tagFilter();

    return board.tracks.map(track => ({
      track,
      visibleTalks: track.talks.filter(talk => {
        if (issueFilter !== 'all' && talk.issueType !== issueFilter) {
          return false;
        }
        if (priorityFilter !== 'all' && talk.priority !== priorityFilter) {
          return false;
        }
        if (tagFilter !== 'all' && !talk.tags.some(t => t.name === tagFilter)) {
          return false;
        }
        if (query) {
          const haystack = [
            talk.text,
            talk.description ?? '',
            talk.speaker ?? '',
            talk.issueType,
            ...talk.tags.map(t => t.name)
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(query)) {
            return false;
          }
        }
        return true;
      })
    }));
  });

  readonly totalCardCount = computed(() =>
    (this.activeBoard()?.tracks ?? []).reduce((sum, track) => sum + track.talks.length, 0)
  );

  readonly visibleCardCount = computed(() =>
    this.filteredTracks().reduce((sum, entry) => sum + entry.visibleTalks.length, 0)
  );

  readonly checklistProgress = computed(() => {
    const board = this.activeBoard();
    if (!board) {
      return { done: 0, total: 0 };
    }
    let done = 0;
    let total = 0;
    for (const track of board.tracks) {
      for (const talk of track.talks) {
        total += talk.checklist.length;
        done += talk.checklist.filter(item => item.done).length;
      }
    }
    return { done, total };
  });

  constructor() {
    effect(() => {
      this.boardService.activeBoardId();
      this.openMenuTrackId.set(null);
      this.openMoveMenuCardId.set(null);
      this.editingTrackId.set(null);
      this.quickAddTrackId.set(null);
      this.quickAddText.set('');
      this.addingTrack.set(false);
      this.newTrackTitle.set('');
    });

    effect(() => {
      const selectedTag = this.tagFilter();
      if (selectedTag !== 'all' && !this.availableTags().includes(selectedTag)) {
        this.tagFilter.set('all');
      }
    });
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeAllMenus();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.openMoveMenuCardId()) {
      this.openMoveMenuCardId.set(null);
    }
  }

  closeAllMenus(): void {
    if (this.openMenuTrackId()) {
      this.openMenuTrackId.set(null);
    }
    if (this.openMoveMenuCardId()) {
      this.openMoveMenuCardId.set(null);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if (this.editorModal() || this.confirmModal() || this.shortcutsOpen()) {
      return;
    }

    const target = event.target as HTMLElement | null;
    const isTypingTarget =
      !!target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape') {
      if (this.openMoveMenuCardId() || this.openMenuTrackId()) {
        this.closeAllMenus();
      } else if (this.searchQuery()) {
        this.searchQuery.set('');
      } else if (
        this.sidebarOpen() &&
        typeof window !== 'undefined' &&
        window.innerWidth <= 1024
      ) {
        this.sidebarOpen.set(false);
      }
      return;
    }

    if (isTypingTarget || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.key === '/') {
      event.preventDefault();
      this.drawer?.focusSearch();
    } else if (event.key.toLowerCase() === 't') {
      event.preventDefault();
      this.themeService.toggleTheme();
    } else if (event.key.toLowerCase() === 'b') {
      event.preventDefault();
      this.sidebarOpen.update(v => !v);
    } else if (event.key.toLowerCase() === 'f') {
      event.preventDefault();
      this.filtersOpen.update(v => !v);
    } else if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      this.openNewCardInFirstTrack();
    } else if (event.key === '?') {
      event.preventDefault();
      this.shortcutsOpen.set(true);
    }
  }

  clearAllFilters(): void {
    this.searchQuery.set('');
    this.issueTypeFilter.set('all');
    this.priorityFilter.set('all');
    this.tagFilter.set('all');
  }

  /* Drag and Drop Handlers */
  onTrackDrop(event: CdkDragDrop<Track[]>): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.reorderTracks(board.id, event.previousIndex, event.currentIndex);
  }

  onTalkDrop(event: CdkDragDrop<Talk[]>, targetTrackId: string): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    const draggedTalk = event.item.data as Talk | undefined;
    const sourceTrackId = event.previousContainer.id;
    if (!draggedTalk) {
      return;
    }
    if (sourceTrackId === targetTrackId && event.previousIndex === event.currentIndex) {
      return;
    }

    const targetTrack = board.tracks.find(t => t.id === targetTrackId);
    if (!targetTrack) {
      return;
    }

    let resolvedTargetIndex = event.currentIndex;
    if (this.hasAnyFilter()) {
      const visibleTargetList = event.container.data;
      const anchorCard = visibleTargetList[event.currentIndex];
      if (anchorCard) {
        const realIndex = targetTrack.talks.findIndex(c => c.id === anchorCard.id);
        resolvedTargetIndex = realIndex >= 0 ? realIndex : targetTrack.talks.length;
      } else {
        resolvedTargetIndex = targetTrack.talks.length;
      }
    }

    this.boardService.moveTalk(
      board.id,
      sourceTrackId,
      targetTrackId,
      draggedTalk.id,
      resolvedTargetIndex
    );
  }

  /* Track & Card Popover Menus */
  toggleTrackMenu(trackId: string, event: Event): void {
    event.stopPropagation();
    this.openMoveMenuCardId.set(null);
    this.openMenuTrackId.update(current => (current === trackId ? null : trackId));
  }

  toggleCardMoveMenu(cardId: string): void {
    this.openMenuTrackId.set(null);
    this.openMoveMenuCardId.update(current => (current === cardId ? null : cardId));
  }

  startEditTrackTitle(track: Track, event?: Event): void {
    event?.preventDefault();
    this.closeAllMenus();
    this.editingTrackId.set(track.id);
    this.editingTrackTitle.set(track.title);
  }

  commitTrackTitle(track: Track): void {
    if (this.editingTrackId() !== track.id) {
      return;
    }
    const board = this.activeBoard();
    const updated = this.editingTrackTitle().trim();
    this.editingTrackId.set(null);
    if (board && updated && updated !== track.title) {
      this.boardService.renameTrack(board.id, track.id, updated);
    }
  }

  cancelEditTrackTitle(event?: Event): void {
    event?.stopPropagation();
    this.editingTrackId.set(null);
  }

  toggleTrackCollapse(trackId: string): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.toggleTrackCollapse(board.id, trackId);
  }

  sortTrack(trackId: string, mode: SortMode): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.sortTrackTalks(board.id, trackId, mode);
    this.openMenuTrackId.set(null);
  }

  duplicateTrack(trackId: string): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.duplicateTrack(board.id, trackId);
    this.openMenuTrackId.set(null);
  }

  confirmDeleteTrack(track: Track): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.openMenuTrackId.set(null);
    this.confirmModal.set({
      title: 'Delete list?',
      message: 'This will remove the list and its cards from the board:',
      itemName: track.title,
      confirmLabel: 'Delete List',
      onConfirm: () => {
        this.boardService.deleteTrack(board.id, track.id);
        this.confirmModal.set(null);
      }
    });
  }

  startAddTrack(): void {
    this.addingTrack.set(true);
    this.newTrackTitle.set('');
  }

  submitAddTrack(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const board = this.activeBoard();
    const title = this.newTrackTitle().trim();
    if (!board || !title) {
      return;
    }
    this.boardService.addTrack(board.id, title);
    this.newTrackTitle.set('');
    this.addingTrack.set(false);
  }

  cancelAddTrack(event?: Event): void {
    event?.stopPropagation();
    this.addingTrack.set(false);
    this.newTrackTitle.set('');
  }

  /* Quick Add & Card Modals */
  openQuickAdd(trackId: string): void {
    this.quickAddTrackId.set(trackId);
    this.quickAddText.set('');
  }

  submitQuickAdd(trackId: string, event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const board = this.activeBoard();
    const text = this.quickAddText().trim();
    if (!board || !text) {
      return;
    }
    this.boardService.addTalk(board.id, trackId, { text });
    this.quickAddText.set('');
  }

  cancelQuickAdd(event?: Event): void {
    event?.stopPropagation();
    this.quickAddTrackId.set(null);
    this.quickAddText.set('');
  }

  openNewCardInFirstTrack(): void {
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    const targetTrack = board.tracks[0] ?? this.boardService.addTrack(board.id, 'To Do');
    if (targetTrack) {
      this.openCardModal(null, targetTrack.id, false);
    }
  }

  openCardModal(talk: Talk | null, trackId: string, editMode: boolean): void {
    this.closeAllMenus();
    this.editorModal.set({ talk, trackId, editMode });
  }

  onSaveCardModal(result: EditTalkResult): void {
    const modal = this.editorModal();
    const board = this.activeBoard();
    if (!modal || !board) {
      return;
    }

    if (modal.editMode && modal.talk) {
      this.boardService.updateTalk(board.id, modal.trackId, modal.talk.id, result.talk);
      if (result.targetTrackId !== modal.trackId) {
        this.boardService.moveTalk(board.id, modal.trackId, result.targetTrackId, modal.talk.id, 0);
      }
      this.boardService.notify('Card updated');
    } else {
      this.boardService.addTalk(board.id, result.targetTrackId, result.talk);
      this.boardService.notify('Card created');
    }
    this.editorModal.set(null);
  }

  duplicateCard(talk: Talk, trackId: string): void {
    this.closeAllMenus();
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.duplicateTalk(board.id, trackId, talk.id);
  }

  moveCardToTrack(talk: Talk, sourceTrackId: string, targetTrackId: string): void {
    this.closeAllMenus();
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.boardService.moveTalk(board.id, sourceTrackId, targetTrackId, talk.id, 0);
    const targetTitle = board.tracks.find(t => t.id === targetTrackId)?.title ?? 'list';
    this.boardService.notify(`Moved card to "${targetTitle}"`);
  }

  confirmDeleteCard(talk: Talk, trackId: string): void {
    this.closeAllMenus();
    const board = this.activeBoard();
    if (!board) {
      return;
    }
    this.confirmModal.set({
      title: 'Delete card?',
      message: 'Are you sure you want to remove',
      itemName: talk.text,
      confirmLabel: 'Delete Card',
      onConfirm: () => {
        this.boardService.deleteTalk(board.id, trackId, talk.id);
        this.confirmModal.set(null);
      }
    });
  }

  confirmDeleteBoard(board: Board): void {
    this.confirmModal.set({
      title: 'Delete board?',
      message: 'This will remove all lists and cards inside',
      itemName: board.title,
      confirmLabel: 'Delete Board',
      onConfirm: () => {
        this.boardService.deleteBoard(board.id);
        this.confirmModal.set(null);
      }
    });
  }

  confirmResetWorkspace(): void {
    this.confirmModal.set({
      title: 'Reset workspace?',
      message: 'This restores the default monochrome demo boards and replaces your local changes.',
      confirmLabel: 'Reset Data',
      onConfirm: () => {
        this.boardService.resetToDefaults();
        this.clearAllFilters();
        this.confirmModal.set(null);
      }
    });
  }

  onToastAction(): void {
    const current = this.toast();
    if (current?.onAction) {
      current.onAction();
    }
    this.boardService.dismissToast();
  }
}
