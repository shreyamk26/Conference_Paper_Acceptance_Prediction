/**
 * API Type Definitions
 * Defines interfaces for all data structures used in the application
 */

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Author {
  id: string;
  name: string;
}

export interface Submission {
  id: string;
  userId: string;
  title: string;
  authors: Author[];
  pageCount: number;
  uploadDate: string;
  status: 'pending' | 'analyzing' | 'complete' | 'failed';
  paperFile?: File | null;
  referenceTopic?: string;
}

export interface ConferenceSuggestion {
  id: string;
  name: string;
  acronym: string;
  deadline: string;
  location: string;
  matchScore: number;
  tier: 'A*' | 'A' | 'B' | 'C';
  relevance: string;
}

export interface AnalysisResult {
  submissionId: string;
  plagiarismScore: number;
  grammarScore: number;
  acceptanceResult: 'Accept' | 'Reject' | 'Major Revisions' | 'Minor Revisions';
  suggestions: Suggestion[];
  conferenceSuggestions?: ConferenceSuggestion[];
  analyzedAt: string;
}

export interface Suggestion {
  id: string;
  category: 'Abstract' | 'Introduction' | 'Methodology' | 'Conclusion' | 'Plagiarism' | 'Grammar' | 'General';
  severity: 'high' | 'medium' | 'low';
  text: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials extends LoginCredentials {
  name: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}
