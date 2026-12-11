import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { IssueType, Talk, Track } from '../shared/models/schema.model';
import { ISSUE_TYPE_META, PRIORITY_META } from '../shared/appConstants';

interface PopoverPosition {
  top: number;
  right: number;
  openUpward: boolean;
}

function parseDueDateLocal(due: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(due.trim());
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(due);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [],
  templateUrl: './card.component.html',
  styleUrls: ['./card.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CardComponent {
  readonly talk = input.required<Talk>();
  readonly currentTrackId = input.required<string>();
  readonly tracks = input<Track[]>([]);
  readonly moveMenuOpen = input<boolean>(false);

  readonly edit = output<void>();
  readonly delete = output<void>();
  readonly duplicate = output<void>();
  readonly moveToTrack = output<string>();
  readonly moveMenuToggle = output<void>();

  readonly failedImageUrl = signal<string | null>(null);
  readonly popoverPos = signal<PopoverPosition | null>(null);

  readonly showCoverImage = computed(() => {
    const img = this.talk().image;
    return !!img && this.failedImageUrl() !== img;
  });

  readonly issueMeta = computed(() => {
    const type = this.talk().issueType ?? IssueType.Task;
    return ISSUE_TYPE_META[type] ?? ISSUE_TYPE_META[IssueType.Task];
  });

  readonly priorityMeta = computed(() => {
    const p = this.talk().priority ?? 'medium';
    return PRIORITY_META[p] ?? PRIORITY_META.medium;
  });

  readonly checklistStats = computed(() => {
    const items = this.talk().checklist ?? [];
    const total = items.length;
    const completed = items.filter(i => i.done).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, percent };
  });

  readonly speakerInitials = computed(() => {
    const name = (this.talk().speaker ?? '').trim();
    if (!name) {
      return '';
    }
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  });

  readonly dueStatus = computed<'none' | 'overdue' | 'today' | 'soon' | 'upcoming'>(() => {
    const due = this.talk().dueDate;
    if (!due) {
      return 'none';
    }
    const parsed = parseDueDateLocal(due);
    if (!parsed) {
      return 'none';
    }
    const today = new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const dueUtc = Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    const diffDays = Math.round((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return 'overdue';
    }
    if (diffDays === 0) {
      return 'today';
    }
    if (diffDays <= 2) {
      return 'soon';
    }
    return 'upcoming';
  });

  readonly dueTooltip = computed(() => {
    const status = this.dueStatus();
    if (status === 'overdue') return 'Overdue';
    if (status === 'today') return 'Due today';
    if (status === 'soon') return 'Due soon';
    return 'Due date';
  });

  readonly formattedDueDate = computed(() => {
    const due = this.talk().dueDate;
    if (!due) {
      return '';
    }
    const parsed = parseDueDateLocal(due);
    if (!parsed) {
      return due;
    }
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });

  readonly otherTracks = computed(() =>
    this.tracks().filter(track => track.id !== this.currentTrackId())
  );

  onCardKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.edit.emit();
    }
  }

  onImageError(): void {
    this.failedImageUrl.set(this.talk().image ?? null);
  }

  toggleMoveMenu(event: Event): void {
    event.stopPropagation();
    const trigger = event.currentTarget as HTMLElement | null;
    if (trigger && typeof window !== 'undefined') {
      const rect = trigger.getBoundingClientRect();
      const estimatedHeight = Math.min(260, 44 + this.otherTracks().length * 34);
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
      this.popoverPos.set({
        top: openUpward ? Math.max(8, rect.top - 4) : Math.min(window.innerHeight - 8, rect.bottom + 4),
        right: Math.max(8, window.innerWidth - rect.right),
        openUpward
      });
    }
    this.moveMenuToggle.emit();
  }

  selectMoveTarget(trackId: string, event: Event): void {
    event.stopPropagation();
    this.moveToTrack.emit(trackId);
  }

  onActionClick(action: 'edit' | 'duplicate' | 'delete', event: Event): void {
    event.stopPropagation();
    if (action === 'edit') {
      this.edit.emit();
    } else if (action === 'duplicate') {
      this.duplicate.emit();
    } else {
      this.delete.emit();
    }
  }
}
