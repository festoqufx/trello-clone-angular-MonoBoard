export type TagTone = 'solid' | 'charcoal' | 'slate' | 'muted' | 'outline' | 'subtle';

export interface Tag {
  id: string;
  name: string;
  tone: TagTone;
  /** Legacy support for imported v1 data */
  color?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export enum IssueType {
  Epic = 'epic',
  Story = 'story',
  Task = 'task',
  SubTask = 'sub-task',
  Bug = 'bug'
}

export type Priority = 'high' | 'medium' | 'low';

export interface Talk {
  id: string;
  text: string;
  description?: string;
  speaker?: string;
  tags: Tag[];
  image?: string;
  createdAt: string;
  dueDate?: string;
  issueType: IssueType;
  priority: Priority;
  checklist: ChecklistItem[];
}

export interface Track {
  id: string;
  title: string;
  talks: Talk[];
  collapsed?: boolean;
}

export interface Board {
  id: string;
  title: string;
  description?: string;
  tracks: Track[];
  updatedAt: string;
}

export type SortMode = 'newest' | 'oldest' | 'title-asc' | 'priority-desc';

export interface BoardFilter {
  query: string;
  issueType: IssueType | 'all';
  priority: Priority | 'all';
  tag: string | 'all';
}

export interface ToastNotification {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}
