/**
 * Mock API Functions
 * TODO: Replace these with actual API endpoints
 * Simulates backend API calls with realistic delays
 */

import {
  User,
  Submission,
  AnalysisResult,
  LoginCredentials,
  RegisterCredentials,
  AuthResponse,
} from '../types/api';
import { MOCK_USERS, MOCK_SUBMISSIONS, MOCK_ANALYSIS_RESULTS, generateId } from './mockData';

const STORAGE_KEYS = {
  USER: 'rpr_current_user',
  TOKEN: 'rpr_auth_token',
  SUBMISSIONS: 'rpr_submissions',
  ANALYSIS: 'rpr_analysis',
};

/**
 * Simulates API delay
 */
const delay = (ms: number = 800): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Mock Authentication - Login
 * TODO: Replace with actual API endpoint: POST /api/auth/login
 */
export const mockLogin = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  await delay(1000);

  const user = MOCK_USERS.find((u) => u.email === credentials.email);

  if (!user || credentials.password !== 'password') {
    throw new Error('Invalid email or password');
  }

  const token = `mock-token-${Date.now()}`;
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  localStorage.setItem(STORAGE_KEYS.TOKEN, token);

  return { user, token };
};

/**
 * Mock Authentication - Register
 * TODO: Replace with actual API endpoint: POST /api/auth/register
 */
export const mockRegister = async (credentials: RegisterCredentials): Promise<AuthResponse> => {
  await delay(1000);

  // Check if user already exists
  const existingUser = MOCK_USERS.find((u) => u.email === credentials.email);
  if (existingUser) {
    throw new Error('User already exists');
  }

  const newUser: User = {
    id: generateId('user'),
    email: credentials.email,
    name: credentials.name,
    createdAt: new Date().toISOString(),
  };

  const token = `mock-token-${Date.now()}`;
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(newUser));
  localStorage.setItem(STORAGE_KEYS.TOKEN, token);

  return { user: newUser, token };
};

/**
 * Mock Authentication - Logout
 * TODO: Replace with actual API endpoint: POST /api/auth/logout
 */
export const mockLogout = async (): Promise<void> => {
  await delay(300);
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
};

/**
 * Get current user from storage
 */
export const getCurrentUser = (): User | null => {
  const userStr = localStorage.getItem(STORAGE_KEYS.USER);
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
};

/**
 * Mock Paper Management - Get all submissions for current user
 * TODO: Replace with actual API endpoint: GET /api/submissions
 */
export const mockGetSubmissions = async (userId: string): Promise<Submission[]> => {
  await delay(600);

  // Get from localStorage if available, otherwise use mock data
  const stored = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
  let submissions: Submission[] = stored ? JSON.parse(stored) : [...MOCK_SUBMISSIONS];

  return submissions.filter((s) => s.userId === userId);
};

/**
 * Mock Paper Management - Upload new submission
 * TODO: Replace with actual API endpoint: POST /api/submissions
 */
export const mockUploadPaper = async (
  userId: string,
  formData: Omit<Submission, 'id' | 'userId' | 'uploadDate' | 'status'>
): Promise<Submission> => {
  await delay(2000); // Simulate file upload time

  const newSubmission: Submission = {
    ...formData,
    id: generateId('sub'),
    userId,
    uploadDate: new Date().toISOString(),
    status: 'analyzing',
  };

  // Store in localStorage
  const stored = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
  const submissions: Submission[] = stored ? JSON.parse(stored) : [...MOCK_SUBMISSIONS];
  submissions.push(newSubmission);
  localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(submissions));

  // Simulate analysis completion after 3 seconds
  setTimeout(() => {
    const updatedSubmissions = submissions.map((s) =>
      s.id === newSubmission.id ? { ...s, status: 'complete' as const } : s
    );
    localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(updatedSubmissions));

    // Create mock analysis result
    const mockAnalysis: AnalysisResult = {
      submissionId: newSubmission.id,
      plagiarismScore: Math.floor(Math.random() * 35),
      grammarScore: 85 + Math.floor(Math.random() * 15),
      acceptanceResult: ['Accept', 'Reject', 'Major Revisions', 'Minor Revisions'][
        Math.floor(Math.random() * 4)
      ] as any,
      analyzedAt: new Date().toISOString(),
      suggestions: [
        {
          id: generateId('sug'),
          category: 'General',
          severity: 'low',
          text: 'Well-structured paper with clear methodology.',
        },
      ],
    };

    const storedAnalysis = localStorage.getItem(STORAGE_KEYS.ANALYSIS);
    const analyses: AnalysisResult[] = storedAnalysis
      ? JSON.parse(storedAnalysis)
      : [...MOCK_ANALYSIS_RESULTS];
    analyses.push(mockAnalysis);
    localStorage.setItem(STORAGE_KEYS.ANALYSIS, JSON.stringify(analyses));
  }, 3000);

  return newSubmission;
};

/**
 * Mock Paper Management - Delete submission
 * TODO: Replace with actual API endpoint: DELETE /api/submissions/:id
 */
export const mockDeletePaper = async (submissionId: string): Promise<void> => {
  await delay(500);

  const stored = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
  const submissions: Submission[] = stored ? JSON.parse(stored) : [...MOCK_SUBMISSIONS];

  const filtered = submissions.filter((s) => s.id !== submissionId);
  localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(filtered));

  // Also delete associated analysis
  const storedAnalysis = localStorage.getItem(STORAGE_KEYS.ANALYSIS);
  const analyses: AnalysisResult[] = storedAnalysis
    ? JSON.parse(storedAnalysis)
    : [...MOCK_ANALYSIS_RESULTS];
  const filteredAnalyses = analyses.filter((a) => a.submissionId !== submissionId);
  localStorage.setItem(STORAGE_KEYS.ANALYSIS, JSON.stringify(filteredAnalyses));
};

/**
 * Mock Analysis - Get analysis result for submission
 * TODO: Replace with actual API endpoint: GET /api/analysis/:submissionId
 */
export const mockAnalyzePaper = async (submissionId: string): Promise<AnalysisResult | null> => {
  await delay(600);

  const stored = localStorage.getItem(STORAGE_KEYS.ANALYSIS);
  const analyses: AnalysisResult[] = stored ? JSON.parse(stored) : [...MOCK_ANALYSIS_RESULTS];

  return analyses.find((a) => a.submissionId === submissionId) || null;
};
