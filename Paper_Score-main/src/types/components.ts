/**
 * Component Props Type Definitions
 */

import { Submission, AnalysisResult, User } from './api';

export interface HeaderProps {
  user: User | null;
  onLogout: () => void;
}

export interface SubmissionCardProps {
  submission: Submission;
  onClick: (id: string) => void;
  onDelete: (id: string) => void;
}

export interface AnalyticsCardProps {
  analysis: AnalysisResult;
  submission: Submission;
}

export interface AuthFormProps {
  mode: 'login' | 'register';
  onSubmit: (email: string, password: string, name?: string) => Promise<void>;
  onToggleMode: () => void;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  disabled?: boolean;
}

export interface PDFViewerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  paperId?: string; // Add paperId for backend integration
}

export interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
}
