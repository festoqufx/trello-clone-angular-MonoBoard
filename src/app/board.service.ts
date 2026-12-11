import { Injectable, computed, effect, signal } from '@angular/core';
import {
  Board,
  ChecklistItem,
  IssueType,
  Priority,
  SortMode,
  Tag,
  TagTone,
  Talk,
  ToastNotification,
  Track
} from './shared/models/schema.model';
import { PRIORITY_META, isSafeImageUrl } from './shared/appConstants';
import seedData from './data.json';

const WORKSPACE_STORAGE_KEY = 'monoboard_workspace_v2';
const ACTIVE_BOARD_STORAGE_KEY = 'monoboard_active_board_v2';

const VALID_ISSUE_TYPES = new Set<string>(Object.values(IssueType));
const VALID_PRIORITIES = new Set<string>(['high', 'medium', 'low']);
const VALID_TONES = new Set<string>(['solid', 'charcoal', 'slate', 'muted', 'outline', 'subtle']);

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function deepClone<T>(data: T): T {
  return JSON.parse(JSON.stringify(data));
}

@Injectable({
  providedIn: 'root'
})
export class BoardService {
  private readonly _boards = signal<Board[]>(this.loadInitialBoards());
  private readonly _activeBoardId = signal<string>(this.loadInitialActiveBoardId(this._boards()));
  private readonly _toast = signal<ToastNotification | null>(null);
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  readonly boards = this._boards.asReadonly();
  readonly activeBoardId = this._activeBoardId.asReadonly();
  readonly toast = this._toast.asReadonly();

  readonly activeBoard = computed<Board | null>(() => {
    const list = this._boards();
    if (!list.length) {
      return null;
    }
    const id = this._activeBoardId();
    return list.find(b => b.id === id) ?? list[0];
  });

  constructor() {
    effect(() => {
      this.persistBoards(this._boards());
    });

    effect(() => {
      const id = this._activeBoardId();
      try {
        localStorage.setItem(ACTIVE_BOARD_STORAGE_KEY, id);
      } catch {
        // Ignore storage errors
      }
    });
  }

  getBoards(): Board[] {
    return this._boards();
  }

  selectBoard(boardId: string): void {
    if (this._boards().some(b => b.id === boardId)) {
      this._activeBoardId.set(boardId);
    }
  }

  createBoard(title: string, description = ''): Board {
    const trimmed = title.trim() || 'Untitled Board';
    const newBoard: Board = {
      id: createId('board'),
      title: trimmed,
      description: description.trim(),
      updatedAt: new Date().toISOString(),
      tracks: [
        { id: createId('track'), title: 'To Do', talks: [] },
        { id: createId('track'), title: 'In Progress', talks: [] },
        { id: createId('track'), title: 'Done', talks: [] }
      ]
    };
    this._boards.update(boards => [...boards, newBoard]);
    this._activeBoardId.set(newBoard.id);
    this.notify(`Board "${newBoard.title}" created`);
    return newBoard;
  }

  renameBoard(boardId: string, title: string): void {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    this._boards.update(boards =>
      boards.map(b =>
        b.id === boardId ? { ...b, title: trimmed, updatedAt: new Date().toISOString() } : b
      )
    );
  }

  duplicateBoard(boardId: string): void {
    const source = this._boards().find(b => b.id === boardId);
    if (!source) {
      return;
    }
    const copy: Board = {
      ...deepClone(source),
      id: createId('board'),
      title: `${source.title} (Copy)`,
      updatedAt: new Date().toISOString()
    };
    copy.tracks = copy.tracks.map(track => ({
      ...track,
      id: createId('track'),
      talks: track.talks.map(talk => ({
        ...talk,
        id: createId('card'),
        tags: talk.tags.map(tag => ({ ...tag, id: createId('tag') })),
        checklist: talk.checklist.map(item => ({ ...item, id: createId('chk') }))
      }))
    }));
    this._boards.update(boards => [...boards, copy]);
    this._activeBoardId.set(copy.id);
    this.notify(`Duplicated "${source.title}"`);
  }

  deleteBoard(boardId: string): void {
    const currentBoards = this._boards();
    if (currentBoards.length <= 1) {
      this.notify('At least one board is required');
      return;
    }
    const index = currentBoards.findIndex(b => b.id === boardId);
    if (index === -1) {
      return;
    }
    const removed = deepClone(currentBoards[index]);
    const previousActiveId = this._activeBoardId();

    const remaining = currentBoards.filter(b => b.id !== boardId);
    this._boards.set(remaining);
    if (this._activeBoardId() === boardId && remaining.length > 0) {
      this._activeBoardId.set(remaining[Math.max(0, index - 1)].id);
    }

    this.notify(`Deleted board "${removed.title}"`, 'Undo', () => {
      this._boards.update(boards => {
        const next = [...boards];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
      this._activeBoardId.set(previousActiveId);
    });
  }

  addTrack(boardId: string, title: string): Track | null {
    const trimmed = title.trim();
    if (!trimmed) {
      return null;
    }
    const newTrack: Track = {
      id: createId('track'),
      title: trimmed,
      talks: [],
      collapsed: false
    };
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: [...board.tracks, newTrack]
    }));
    this.notify(`Added list "${trimmed}"`);
    return newTrack;
  }

  renameTrack(boardId: string, trackId: string, title: string): void {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track =>
        track.id === trackId ? { ...track, title: trimmed } : track
      )
    }));
  }

  toggleTrackCollapse(boardId: string, trackId: string): void {
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track =>
        track.id === trackId ? { ...track, collapsed: !track.collapsed } : track
      )
    }));
  }

  duplicateTrack(boardId: string, trackId: string): void {
    const board = this._boards().find(b => b.id === boardId);
    const sourceIndex = board?.tracks.findIndex(t => t.id === trackId) ?? -1;
    if (!board || sourceIndex === -1) {
      return;
    }
    const source = board.tracks[sourceIndex];
    const cloned: Track = {
      ...deepClone(source),
      id: createId('track'),
      title: `${source.title} (Copy)`,
      talks: source.talks.map(talk => ({
        ...deepClone(talk),
        id: createId('card'),
        tags: talk.tags.map(tag => ({ ...tag, id: createId('tag') })),
        checklist: talk.checklist.map(item => ({ ...item, id: createId('chk') }))
      }))
    };
    this.updateBoard(boardId, current => {
      const tracks = [...current.tracks];
      tracks.splice(sourceIndex + 1, 0, cloned);
      return { ...current, tracks };
    });
    this.notify(`Duplicated list "${source.title}"`);
  }

  deleteTrack(boardId: string, trackId: string): void {
    const board = this._boards().find(b => b.id === boardId);
    const index = board?.tracks.findIndex(t => t.id === trackId) ?? -1;
    if (!board || index === -1) {
      return;
    }
    const removed = deepClone(board.tracks[index]);
    this.updateBoard(boardId, current => ({
      ...current,
      tracks: current.tracks.filter(t => t.id !== trackId)
    }));
    this.notify(`Deleted list "${removed.title}"`, 'Undo', () => {
      this.updateBoard(boardId, current => {
        const nextTracks = [...current.tracks];
        nextTracks.splice(Math.min(index, nextTracks.length), 0, removed);
        return { ...current, tracks: nextTracks };
      });
    });
  }

  reorderTracks(boardId: string, previousIndex: number, currentIndex: number): void {
    if (previousIndex === currentIndex) {
      return;
    }
    this.updateBoard(boardId, board => {
      if (
        previousIndex < 0 ||
        previousIndex >= board.tracks.length ||
        currentIndex < 0 ||
        currentIndex >= board.tracks.length
      ) {
        return board;
      }
      const tracks = [...board.tracks];
      const [moved] = tracks.splice(previousIndex, 1);
      tracks.splice(currentIndex, 0, moved);
      return { ...board, tracks };
    });
  }

  sortTrackTalks(boardId: string, trackId: string, mode: SortMode): void {
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track => {
        if (track.id !== trackId) {
          return track;
        }
        const sorted = [...track.talks].sort((a, b) => {
          if (mode === 'newest' || mode === 'oldest') {
            const timeA = Number.isNaN(Date.parse(a.createdAt)) ? 0 : Date.parse(a.createdAt);
            const timeB = Number.isNaN(Date.parse(b.createdAt)) ? 0 : Date.parse(b.createdAt);
            return mode === 'newest' ? timeB - timeA : timeA - timeB;
          }
          if (mode === 'title-asc') {
            return a.text.localeCompare(b.text);
          }
          return PRIORITY_META[b.priority].level - PRIORITY_META[a.priority].level;
        });
        return { ...track, talks: sorted };
      })
    }));
    const modeLabels: Record<SortMode, string> = {
      newest: 'newest first',
      oldest: 'oldest first',
      'title-asc': 'title (A → Z)',
      'priority-desc': 'priority (High → Low)'
    };
    this.notify(`Sorted list by ${modeLabels[mode]}`);
  }

  addTalk(boardId: string, trackId: string, talkInput: Partial<Talk> & { text: string }): Talk {
    const trimmedText = talkInput.text.trim() || 'Untitled Card';
    const newTalk: Talk = {
      id: createId('card'),
      text: trimmedText,
      description: talkInput.description?.trim() ?? '',
      speaker: talkInput.speaker?.trim() ?? '',
      image: talkInput.image && isSafeImageUrl(talkInput.image) ? talkInput.image.trim() : '',
      issueType: talkInput.issueType ?? IssueType.Task,
      priority: talkInput.priority ?? 'medium',
      dueDate: talkInput.dueDate ?? '',
      tags: talkInput.tags ? deepClone(talkInput.tags) : [],
      checklist: talkInput.checklist ? deepClone(talkInput.checklist) : [],
      createdAt: talkInput.createdAt || new Date().toISOString()
    };
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track =>
        track.id === trackId ? { ...track, talks: [newTalk, ...track.talks] } : track
      )
    }));
    return newTalk;
  }

  updateTalk(boardId: string, trackId: string, talkId: string, patch: Partial<Talk>): void {
    const sanitizedPatch = deepClone(patch);
    if (typeof sanitizedPatch.image === 'string') {
      sanitizedPatch.image = isSafeImageUrl(sanitizedPatch.image)
        ? sanitizedPatch.image.trim()
        : '';
    }
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track => {
        if (track.id !== trackId) {
          return track;
        }
        return {
          ...track,
          talks: track.talks.map(talk =>
            talk.id === talkId ? { ...talk, ...sanitizedPatch, id: talk.id } : talk
          )
        };
      })
    }));
  }

  toggleChecklistItem(boardId: string, trackId: string, talkId: string, itemId: string): void {
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track => {
        if (track.id !== trackId) {
          return track;
        }
        return {
          ...track,
          talks: track.talks.map(talk => {
            if (talk.id !== talkId) {
              return talk;
            }
            return {
              ...talk,
              checklist: talk.checklist.map(item =>
                item.id === itemId ? { ...item, done: !item.done } : item
              )
            };
          })
        };
      })
    }));
  }

  duplicateTalk(boardId: string, trackId: string, talkId: string): void {
    this.updateBoard(boardId, board => ({
      ...board,
      tracks: board.tracks.map(track => {
        if (track.id !== trackId) {
          return track;
        }
        const index = track.talks.findIndex(t => t.id === talkId);
        if (index === -1) {
          return track;
        }
        const sourceTalk = deepClone(track.talks[index]);
        const copy: Talk = {
          ...sourceTalk,
          id: createId('card'),
          text: `${sourceTalk.text} (Copy)`,
          tags: sourceTalk.tags.map(tag => ({ ...tag, id: createId('tag') })),
          checklist: sourceTalk.checklist.map(item => ({ ...item, id: createId('chk') })),
          createdAt: new Date().toISOString()
        };
        const talks = [...track.talks];
        talks.splice(index + 1, 0, copy);
        return { ...track, talks };
      })
    }));
    this.notify('Card duplicated');
  }

  deleteTalk(boardId: string, trackId: string, talkId: string): void {
    const board = this._boards().find(b => b.id === boardId);
    const track = board?.tracks.find(t => t.id === trackId);
    const index = track?.talks.findIndex(t => t.id === talkId) ?? -1;
    if (!track || index === -1) {
      return;
    }
    const removed = deepClone(track.talks[index]);
    this.updateBoard(boardId, current => ({
      ...current,
      tracks: current.tracks.map(t =>
        t.id === trackId ? { ...t, talks: t.talks.filter(card => card.id !== talkId) } : t
      )
    }));
    this.notify(`Deleted "${removed.text}"`, 'Undo', () => {
      this.updateBoard(boardId, current => ({
        ...current,
        tracks: current.tracks.map(t => {
          if (t.id !== trackId) {
            return t;
          }
          const talks = [...t.talks];
          talks.splice(Math.min(index, talks.length), 0, removed);
          return { ...t, talks };
        })
      }));
    });
  }

  moveTalk(
    boardId: string,
    sourceTrackId: string,
    targetTrackId: string,
    talkId: string,
    targetIndex = 0
  ): void {
    this.updateBoard(boardId, board => {
      const sourceTrack = board.tracks.find(t => t.id === sourceTrackId);
      const targetTrack = board.tracks.find(t => t.id === targetTrackId);
      if (!sourceTrack || !targetTrack) {
        return board;
      }
      const sourceIdx = sourceTrack.talks.findIndex(c => c.id === talkId);
      if (sourceIdx === -1) {
        return board;
      }

      if (sourceTrackId === targetTrackId) {
        const talks = [...sourceTrack.talks];
        const [moved] = talks.splice(sourceIdx, 1);
        const clampedIndex = Math.max(0, Math.min(targetIndex, talks.length));
        talks.splice(clampedIndex, 0, moved);
        return {
          ...board,
          tracks: board.tracks.map(t => (t.id === sourceTrackId ? { ...t, talks } : t))
        };
      }

      const sourceTalks = [...sourceTrack.talks];
      const [moved] = sourceTalks.splice(sourceIdx, 1);
      const targetTalks = [...targetTrack.talks];
      const clampedIndex = Math.max(0, Math.min(targetIndex, targetTalks.length));
      targetTalks.splice(clampedIndex, 0, moved);

      return {
        ...board,
        tracks: board.tracks.map(t => {
          if (t.id === sourceTrackId) {
            return { ...t, talks: sourceTalks };
          }
          if (t.id === targetTrackId) {
            return { ...t, talks: targetTalks };
          }
          return t;
        })
      };
    });
  }

  exportWorkspaceJson(): string {
    return JSON.stringify(this._boards(), null, 2);
  }

  importWorkspaceJson(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson);
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      const hasValidBoardShape = candidates.some(
        item => !!item && typeof item === 'object' && Array.isArray((item as Record<string, unknown>)['tracks'])
      );
      if (!hasValidBoardShape) {
        this.notify('Invalid workspace format. Expected board data with lists.');
        return false;
      }
      const normalized = this.normalizeBoards(candidates);
      if (!normalized.length) {
        this.notify('No valid boards found in the imported file.');
        return false;
      }
      this._boards.set(normalized);
      this._activeBoardId.set(normalized[0].id);
      this.notify(`Imported ${normalized.length} board${normalized.length > 1 ? 's' : ''}`);
      return true;
    } catch {
      this.notify('Invalid JSON file. Could not import workspace.');
      return false;
    }
  }

  resetToDefaults(): void {
    const defaults = this.normalizeBoards(deepClone(seedData));
    this._boards.set(defaults);
    if (defaults.length > 0) {
      this._activeBoardId.set(defaults[0].id);
    }
    this.notify('Workspace reset to default boards');
  }

  dismissToast(): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this._toast.set(null);
  }

  notify(message: string, actionLabel?: string, onAction?: () => void): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    const toast: ToastNotification = {
      id: createId('toast'),
      message,
      actionLabel,
      onAction
    };
    this._toast.set(toast);
    this.toastTimer = setTimeout(() => {
      if (this._toast()?.id === toast.id) {
        this._toast.set(null);
      }
    }, 5000);
  }

  private updateBoard(boardId: string, updater: (board: Board) => Board): void {
    this._boards.update(boards =>
      boards.map(board =>
        board.id === boardId
          ? { ...updater(board), updatedAt: new Date().toISOString() }
          : board
      )
    );
  }

  private loadInitialBoards(): Board[] {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const normalized = this.normalizeBoards(parsed);
        if (normalized.length > 0) {
          return normalized;
        }
      }
    } catch {
      // Fallback to default seed data
    }
    return this.normalizeBoards(deepClone(seedData));
  }

  private loadInitialActiveBoardId(boards: Board[]): string {
    try {
      const storedId = localStorage.getItem(ACTIVE_BOARD_STORAGE_KEY);
      if (storedId && boards.some(b => b.id === storedId)) {
        return storedId;
      }
    } catch {
      // Ignore storage errors
    }
    return boards[0]?.id ?? '';
  }

  private persistBoards(boards: Board[]): void {
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(boards));
    } catch {
      // Ignore storage quota errors
    }
  }

  private normalizeBoards(input: unknown): Board[] {
    if (!Array.isArray(input)) {
      return [];
    }
    const seenBoardIds = new Set<string>();
    return input
      .filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === 'object' && Array.isArray((item as Record<string, unknown>)['tracks'])
      )
      .map((rawBoard, bIndex) => {
        const seenTrackIds = new Set<string>();
        const seenTalkIds = new Set<string>();
        const rawTracks = Array.isArray(rawBoard['tracks']) ? rawBoard['tracks'] : [];
        const tracks: Track[] = rawTracks
          .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
          .map((rawTrack, tIndex) => {
            const rawTalks = Array.isArray(rawTrack['talks']) ? rawTrack['talks'] : [];
            const talks: Talk[] = rawTalks
              .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
              .map(rawTalk => {
                const normalizedTalk = this.normalizeTalk(rawTalk);
                if (seenTalkIds.has(normalizedTalk.id)) {
                  normalizedTalk.id = createId('card');
                }
                seenTalkIds.add(normalizedTalk.id);
                return normalizedTalk;
              });
            const rawTrackId =
              typeof rawTrack['id'] === 'string' && rawTrack['id']
                ? rawTrack['id']
                : createId(`track-${tIndex}`);
            const trackId = seenTrackIds.has(rawTrackId) ? createId(`track-${tIndex}`) : rawTrackId;
            seenTrackIds.add(trackId);
            return {
              id: trackId,
              title: typeof rawTrack['title'] === 'string' && rawTrack['title'].trim() ? rawTrack['title'].trim() : 'Untitled List',
              collapsed: Boolean(rawTrack['collapsed']),
              talks
            };
          });

        const rawBoardId =
          typeof rawBoard['id'] === 'string' && rawBoard['id']
            ? rawBoard['id']
            : createId(`board-${bIndex}`);
        const boardId = seenBoardIds.has(rawBoardId) ? createId(`board-${bIndex}`) : rawBoardId;
        seenBoardIds.add(boardId);

        return {
          id: boardId,
          title: typeof rawBoard['title'] === 'string' && rawBoard['title'].trim() ? rawBoard['title'].trim() : 'Untitled Board',
          description: typeof rawBoard['description'] === 'string' ? rawBoard['description'] : '',
          updatedAt: typeof rawBoard['updatedAt'] === 'string' ? rawBoard['updatedAt'] : new Date().toISOString(),
          tracks
        };
      });
  }

  private normalizeTalk(raw: Record<string, unknown>): Talk {
    const rawIssue = typeof raw['issueType'] === 'string' ? raw['issueType'] : IssueType.Task;
    const issueType = (VALID_ISSUE_TYPES.has(rawIssue) ? rawIssue : IssueType.Task) as IssueType;

    const rawPriority = typeof raw['priority'] === 'string' ? raw['priority'] : 'medium';
    const priority = (VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'medium') as Priority;

    const rawTags = Array.isArray(raw['tags']) ? raw['tags'] : [];
    const seenTagIds = new Set<string>();
    const tags: Tag[] = rawTags
      .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object' && typeof t['name'] === 'string')
      .map(t => {
        const rawTone = typeof t['tone'] === 'string' ? t['tone'] : 'muted';
        const tone = (VALID_TONES.has(rawTone) ? rawTone : 'muted') as TagTone;
        const candidateId = typeof t['id'] === 'string' && t['id'] ? t['id'] : createId('tag');
        const id = seenTagIds.has(candidateId) ? createId('tag') : candidateId;
        seenTagIds.add(id);
        return {
          id,
          name: (t['name'] as string).trim(),
          tone
        };
      })
      .filter(t => t.name.length > 0);

    const rawChecklist = Array.isArray(raw['checklist']) ? raw['checklist'] : [];
    const seenChecklistIds = new Set<string>();
    const checklist: ChecklistItem[] = rawChecklist
      .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object' && typeof c['text'] === 'string')
      .map(c => {
        const candidateId = typeof c['id'] === 'string' && c['id'] ? c['id'] : createId('chk');
        const id = seenChecklistIds.has(candidateId) ? createId('chk') : candidateId;
        seenChecklistIds.add(id);
        return {
          id,
          text: (c['text'] as string).trim(),
          done: Boolean(c['done'])
        };
      })
      .filter(c => c.text.length > 0);

    const rawImage = typeof raw['image'] === 'string' ? raw['image'].trim() : '';
    const image = rawImage && isSafeImageUrl(rawImage) ? rawImage : '';

    return {
      id: typeof raw['id'] === 'string' && raw['id'] ? raw['id'] : createId('card'),
      text: typeof raw['text'] === 'string' && raw['text'].trim() ? raw['text'].trim() : 'Untitled Card',
      description: typeof raw['description'] === 'string' ? raw['description'] : '',
      speaker: typeof raw['speaker'] === 'string' ? raw['speaker'] : '',
      image,
      createdAt: typeof raw['createdAt'] === 'string' ? raw['createdAt'] : new Date().toISOString(),
      dueDate: typeof raw['dueDate'] === 'string' ? raw['dueDate'] : '',
      issueType,
      priority,
      tags,
      checklist
    };
  }
}
