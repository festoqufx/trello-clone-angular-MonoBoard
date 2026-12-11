import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import {
  ChecklistItem,
  IssueType,
  Priority,
  Tag,
  TagTone,
  Talk,
  Track
} from '../shared/models/schema.model';
import { ISSUE_TYPES_LIST, PRIORITIES_LIST, TAG_TONES, isSafeImageUrl } from '../shared/appConstants';

function nonWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  return value.trim().length > 0 ? null : { required: true };
}

function safeImageUrlValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  return isSafeImageUrl(value) ? null : { unsafeUrl: true };
}

export interface EditTalkResult {
  talk: Partial<Talk> & { text: string };
  targetTrackId: string;
}

@Component({
  selector: 'app-edit-talk',
  standalone: true,
  imports: [ReactiveFormsModule, A11yModule],
  templateUrl: './edit-talk.component.html',
  styleUrls: ['./edit-talk.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EditTalkComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly talk = input<Talk | null>(null);
  readonly editMode = input<boolean>(false);
  readonly currentTrackId = input.required<string>();
  readonly tracks = input<Track[]>([]);

  readonly save = output<EditTalkResult>();
  readonly cancel = output<void>();

  readonly issueTypes = ISSUE_TYPES_LIST;
  readonly priorities = PRIORITIES_LIST;
  readonly tagTones = TAG_TONES;

  readonly tags = signal<Tag[]>([]);
  readonly checklist = signal<ChecklistItem[]>([]);
  readonly selectedTagTone = signal<TagTone>('solid');
  readonly newTagName = signal<string>('');
  readonly newChecklistText = signal<string>('');
  readonly imagePreviewError = signal<boolean>(false);

  formGroup!: FormGroup;

  ngOnInit(): void {
    const existing = this.talk();
    this.tags.set(existing?.tags ? existing.tags.map(t => ({ ...t })) : []);
    this.checklist.set(existing?.checklist ? existing.checklist.map(c => ({ ...c })) : []);

    this.formGroup = this.fb.group({
      text: [existing?.text ?? '', [nonWhitespaceValidator, Validators.maxLength(220)]],
      description: [existing?.description ?? '', [Validators.maxLength(1200)]],
      speaker: [existing?.speaker ?? '', [Validators.maxLength(120)]],
      image: [existing?.image ?? '', [safeImageUrlValidator]],
      issueType: [existing?.issueType ?? IssueType.Task],
      priority: [existing?.priority ?? ('medium' as Priority)],
      dueDate: [existing?.dueDate ?? ''],
      trackId: [this.currentTrackId()]
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel.emit();
    }
  }

  selectIssueType(type: IssueType): void {
    this.formGroup.get('issueType')?.setValue(type);
  }

  selectPriority(priority: Priority): void {
    this.formGroup.get('priority')?.setValue(priority);
  }

  onImageUrlInput(): void {
    this.imagePreviewError.set(false);
  }

  addTag(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const trimmed = this.newTagName().trim();
    if (!trimmed) {
      return;
    }
    const duplicate = this.tags().some(t => t.name.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) {
      this.newTagName.set('');
      return;
    }
    const newTag: Tag = {
      id: `tag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      tone: this.selectedTagTone()
    };
    this.tags.update(list => [...list, newTag]);
    this.newTagName.set('');
  }

  cycleTagTone(tagId: string): void {
    const tones = this.tagTones.map(t => t.value);
    this.tags.update(list =>
      list.map(tag => {
        if (tag.id !== tagId) {
          return tag;
        }
        const nextIndex = (tones.indexOf(tag.tone) + 1) % tones.length;
        return { ...tag, tone: tones[nextIndex] };
      })
    );
  }

  removeTag(tagId: string): void {
    this.tags.update(list => list.filter(t => t.id !== tagId));
  }

  addChecklistItem(event?: Event): void {
    if (event) {
      event.preventDefault();
    }
    const trimmed = this.newChecklistText().trim();
    if (!trimmed) {
      return;
    }
    const item: ChecklistItem = {
      id: `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      done: false
    };
    this.checklist.update(list => [...list, item]);
    this.newChecklistText.set('');
  }

  toggleChecklistItem(itemId: string): void {
    this.checklist.update(list =>
      list.map(item => (item.id === itemId ? { ...item, done: !item.done } : item))
    );
  }

  removeChecklistItem(itemId: string): void {
    this.checklist.update(list => list.filter(item => item.id !== itemId));
  }

  onSubmit(): void {
    if (this.formGroup.invalid) {
      this.formGroup.markAllAsTouched();
      return;
    }
    const raw = this.formGroup.getRawValue();
    this.save.emit({
      targetTrackId: raw.trackId || this.currentTrackId(),
      talk: {
        text: (raw.text as string).trim(),
        description: (raw.description as string).trim(),
        speaker: (raw.speaker as string).trim(),
        image: (raw.image as string).trim(),
        issueType: raw.issueType as IssueType,
        priority: raw.priority as Priority,
        dueDate: raw.dueDate as string,
        tags: this.tags(),
        checklist: this.checklist(),
        createdAt: this.talk()?.createdAt ?? new Date().toISOString()
      }
    });
  }
}
