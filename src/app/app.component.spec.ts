import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { BoardService } from './board.service';
import { ThemeService } from './shared/services/theme.service';
import { IssueType } from './shared/models/schema.model';

describe('AppComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppComponent]
    }).compileComponents();
  });

  it('should create the application and load default boards', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;

    expect(app).toBeTruthy();
    expect(app.activeBoard()).toBeTruthy();
    expect(app.totalCardCount()).toBeGreaterThan(0);
  });

  it('should toggle between Light Mode and Dark Mode and persist preference', () => {
    const themeService = TestBed.inject(ThemeService);
    themeService.setTheme('light');
    expect(themeService.theme()).toBe('light');
    expect(themeService.isDark()).toBe(false);

    themeService.toggleTheme();
    expect(themeService.theme()).toBe('dark');
    expect(themeService.isDark()).toBe(true);
    expect(localStorage.getItem('monoboard_theme')).toBe('dark');
  });

  it('should not persist theme to localStorage until the user changes it', () => {
    const themeService = TestBed.inject(ThemeService);
    expect(themeService.theme()).toBeTruthy();
    expect(localStorage.getItem('monoboard_theme')).toBeNull();
  });

  it('should reset tagFilter when switching to a board that does not contain that tag', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;
    const boardService = TestBed.inject(BoardService);

    const boards = boardService.boards();
    expect(boards.length).toBeGreaterThan(1);

    app.tagFilter.set('Design System');
    fixture.detectChanges();
    expect(app.tagFilter()).toBe('Design System');

    boardService.selectBoard(boards[1].id);
    fixture.detectChanges();
    expect(app.tagFilter()).toBe('all');
    expect(app.visibleCardCount()).toBeGreaterThan(0);
  });

  it('should reject invalid JSON workspace imports without overwriting boards', () => {
    const boardService = TestBed.inject(BoardService);
    const originalCount = boardService.boards().length;

    const ok = boardService.importWorkspaceJson(JSON.stringify({ unrelated: true }));
    expect(ok).toBe(false);
    expect(boardService.boards().length).toBe(originalCount);
  });

  it('should filter cards by search query and issue type', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;

    const initialCount = app.totalCardCount();
    app.issueTypeFilter.set(IssueType.Epic);
    fixture.detectChanges();

    expect(app.visibleCardCount()).toBeLessThan(initialCount);
    expect(app.visibleCardCount()).toBeGreaterThan(0);

    app.clearAllFilters();
    fixture.detectChanges();
    expect(app.visibleCardCount()).toBe(initialCount);
  });

  it('should add, delete, and undo card deletion via BoardService', () => {
    const boardService = TestBed.inject(BoardService);
    const board = boardService.activeBoard();
    expect(board).toBeTruthy();

    const firstTrack = board!.tracks[0];
    const initialLength = firstTrack.talks.length;

    const added = boardService.addTalk(board!.id, firstTrack.id, {
      text: 'Verify monochrome UI polish',
      priority: 'high'
    });
    expect(boardService.activeBoard()!.tracks[0].talks.length).toBe(initialLength + 1);

    boardService.deleteTalk(board!.id, firstTrack.id, added.id);
    expect(boardService.activeBoard()!.tracks[0].talks.length).toBe(initialLength);

    const toast = boardService.toast();
    expect(toast?.actionLabel).toBe('Undo');
    toast?.onAction?.();
    expect(boardService.activeBoard()!.tracks[0].talks.length).toBe(initialLength + 1);
  });

  it('should coordinate track and card popovers and close popover on Escape without clearing search', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;

    app.searchQuery.set('monochrome');
    app.toggleTrackMenu('track-backlog', new MouseEvent('click'));
    expect(app.openMenuTrackId()).toBe('track-backlog');

    app.toggleCardMoveMenu('card-101');
    expect(app.openMenuTrackId()).toBeNull();
    expect(app.openMoveMenuCardId()).toBe('card-101');

    app.onGlobalKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(app.openMoveMenuCardId()).toBeNull();
    expect(app.searchQuery()).toBe('monochrome');
  });

  it('should sanitize unsafe image URLs and deduplicate nested IDs on workspace import', () => {
    const boardService = TestBed.inject(BoardService);
    const payload = [
      {
        id: 'b-1',
        title: 'Imported',
        tracks: [
          {
            id: 't-1',
            title: 'List',
            talks: [
              {
                id: 'c-1',
                text: 'Sanitized card',
                image: 'javascript:alert(1)',
                tags: [
                  { id: 'dup', name: 'One', tone: 'solid' },
                  { id: 'dup', name: 'Two', tone: 'muted' }
                ],
                checklist: [
                  { id: 'chk-dup', text: 'First', done: false },
                  { id: 'chk-dup', text: 'Second', done: true }
                ]
              }
            ]
          }
        ]
      }
    ];

    expect(boardService.importWorkspaceJson(JSON.stringify(payload))).toBe(true);
    const card = boardService.activeBoard()!.tracks[0].talks[0];
    expect(card.image).toBe('');
    expect(new Set(card.tags.map(t => t.id)).size).toBe(2);
    expect(new Set(card.checklist.map(c => c.id)).size).toBe(2);
  });
});
