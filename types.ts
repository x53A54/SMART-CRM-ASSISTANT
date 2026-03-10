export enum LeadStatus {
  NEW = 'new',
  IN_PROGRESS = 'in_progress',
  CLOSED = 'closed',
  LOST = 'lost'
}

export enum LeadPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent'
}

export enum LeadStage {
  NEW = 'new',
  CONTACTED = 'contacted',
  QUALIFIED = 'qualified',
  PROPOSAL = 'proposal',
  CLOSED_WON = 'closed_won',
  CLOSED_LOST = 'closed_lost'
}

export enum UserRole {
  ADMIN = 'admin',
  EXECUTIVE = 'executive'
}

export enum TaskStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  OVERDUE = 'overdue'
}

export interface Activity {
  id: string;
  type: 'note' | 'status_change' | 'call' | 'email' | 'task' | 'system';
  content: string;
  timestamp: string;
  user: string;
}

export interface Task {
  _id?: string;
  id: string;
  leadId?: string;
  leadName?: string;
  title: string;
  description: string;
  assignedTo: string | { _id?: string; name?: string; email?: string };
  dueDate: string;
  status: TaskStatus;
  priority: LeadPriority;
  companyId?: string;
  createdAt?: string;
}

export interface ExecutiveOption {
  _id: string;
  name: string;
  email: string;
}

export interface Lead {
  _id?: string;
  id?: string;
  name: string;
  email?: string;
  phone?: string;
  status: LeadStatus;
  stage?: LeadStage;
  priority: LeadPriority;
  assignedTo?: string;
  createdAt?: string;
  followUpDate?: string;
  value?: number;
  activities?: Activity[];
}
