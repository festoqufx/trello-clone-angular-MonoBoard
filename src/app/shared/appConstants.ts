import { IssueType, Priority, TagTone } from './models/schema.model';

export interface IssueTypeMeta {
  value: IssueType;
  label: string;
  shortLabel: string;
  badgeTone: TagTone;
}

export interface PriorityMeta {
  value: Priority;
  label: string;
  level: number;
}

export interface TagToneOption {
  value: TagTone;
  label: string;
}

export const ISSUE_TYPE_META: Record<IssueType, IssueTypeMeta> = {
  [IssueType.Epic]: {
    value: IssueType.Epic,
    label: 'Epic',
    shortLabel: 'EPIC',
    badgeTone: 'solid'
  },
  [IssueType.Story]: {
    value: IssueType.Story,
    label: 'Story',
    shortLabel: 'STORY',
    badgeTone: 'charcoal'
  },
  [IssueType.Task]: {
    value: IssueType.Task,
    label: 'Task',
    shortLabel: 'TASK',
    badgeTone: 'muted'
  },
  [IssueType.SubTask]: {
    value: IssueType.SubTask,
    label: 'Sub-task',
    shortLabel: 'SUB',
    badgeTone: 'subtle'
  },
  [IssueType.Bug]: {
    value: IssueType.Bug,
    label: 'Bug',
    shortLabel: 'BUG',
    badgeTone: 'outline'
  }
};

export const ISSUE_TYPES_LIST: IssueTypeMeta[] = [
  ISSUE_TYPE_META[IssueType.Epic],
  ISSUE_TYPE_META[IssueType.Story],
  ISSUE_TYPE_META[IssueType.Task],
  ISSUE_TYPE_META[IssueType.SubTask],
  ISSUE_TYPE_META[IssueType.Bug]
];

export const PRIORITY_META: Record<Priority, PriorityMeta> = {
  high: { value: 'high', label: 'High', level: 3 },
  medium: { value: 'medium', label: 'Medium', level: 2 },
  low: { value: 'low', label: 'Low', level: 1 }
};

export const PRIORITIES_LIST: PriorityMeta[] = [
  PRIORITY_META.high,
  PRIORITY_META.medium,
  PRIORITY_META.low
];

export const TAG_TONES: TagToneOption[] = [
  { value: 'solid', label: 'Ink' },
  { value: 'charcoal', label: 'Charcoal' },
  { value: 'slate', label: 'Slate' },
  { value: 'muted', label: 'Ash' },
  { value: 'outline', label: 'Outline' },
  { value: 'subtle', label: 'Ghost' }
];

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) {
    return true;
  }
  return /^(https?:\/\/|data:image\/|\/(?!\/))/i.test(trimmed);
}
