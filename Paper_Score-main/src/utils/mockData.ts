/**
 * Mock Data Generator
 * Provides realistic mock data for development and testing
 */

import { User, Submission, AnalysisResult, Suggestion, ConferenceSuggestion } from '../types/api';

export const MOCK_USERS: User[] = [
  {
    id: 'user-1',
    email: 'demo@example.com',
    name: 'Dr. Jane Smith',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 'user-2',
    email: 'researcher@example.com',
    name: 'Prof. John Doe',
    createdAt: '2024-02-20T14:30:00Z',
  },
];

export const MOCK_SUBMISSIONS: Submission[] = [
  {
    id: 'sub-1',
    userId: 'user-1',
    title: 'Deep Learning Approaches for Natural Language Processing',
    authors: [
      { id: 'auth-1', name: 'Dr. Jane Smith' },
      { id: 'auth-2', name: 'Dr. Robert Johnson' },
    ],
    pageCount: 24,
    uploadDate: '2024-10-15T09:30:00Z',
    status: 'complete',
  },
  {
    id: 'sub-2',
    userId: 'user-1',
    title: 'Quantum Computing Applications in Cryptography',
    authors: [
      { id: 'auth-3', name: 'Dr. Jane Smith' },
      { id: 'auth-4', name: 'Dr. Emily Chen' },
      { id: 'auth-5', name: 'Dr. Michael Brown' },
    ],
    pageCount: 32,
    uploadDate: '2024-10-10T14:20:00Z',
    status: 'complete',
  },
  {
    id: 'sub-3',
    userId: 'user-1',
    title: 'Machine Learning in Healthcare: A Comprehensive Review',
    authors: [{ id: 'auth-6', name: 'Dr. Jane Smith' }],
    pageCount: 18,
    uploadDate: '2024-10-05T11:15:00Z',
    status: 'complete',
  },
];

export const MOCK_ANALYSIS_RESULTS: AnalysisResult[] = [
  {
    submissionId: 'sub-1',
    plagiarismScore: 12,
    grammarScore: 94,
    acceptanceResult: 'Accept',
    analyzedAt: '2024-10-15T10:00:00Z',
    suggestions: [
      {
        id: 'sug-1',
        category: 'Abstract',
        severity: 'low',
        text: 'Consider adding more specific quantitative results in the abstract.',
      },
      {
        id: 'sug-2',
        category: 'Introduction',
        severity: 'medium',
        text: 'The literature review could benefit from more recent citations (2023-2024).',
      },
      {
        id: 'sug-3',
        category: 'Methodology',
        severity: 'low',
        text: 'Include more details about the dataset preprocessing steps.',
      },
    ],
    conferenceSuggestions: [
      {
        id: 'conf-1',
        name: 'Annual Conference on Neural Information Processing Systems',
        acronym: 'NeurIPS',
        deadline: '2025-05-17',
        location: 'Vancouver, Canada',
        matchScore: 95,
        tier: 'A*',
        relevance: 'Highly relevant for deep learning and NLP research',
      },
      {
        id: 'conf-2',
        name: 'Association for Computational Linguistics',
        acronym: 'ACL',
        deadline: '2025-02-15',
        location: 'Bangkok, Thailand',
        matchScore: 92,
        tier: 'A*',
        relevance: 'Perfect match for natural language processing topics',
      },
      {
        id: 'conf-3',
        name: 'Conference on Empirical Methods in Natural Language Processing',
        acronym: 'EMNLP',
        deadline: '2025-06-15',
        location: 'Miami, USA',
        matchScore: 89,
        tier: 'A',
        relevance: 'Strong fit for empirical NLP research',
      },
      {
        id: 'conf-4',
        name: 'International Conference on Machine Learning',
        acronym: 'ICML',
        deadline: '2025-02-02',
        location: 'Vienna, Austria',
        matchScore: 85,
        tier: 'A*',
        relevance: 'Suitable for machine learning applications in NLP',
      },
    ],
  },
  {
    submissionId: 'sub-2',
    plagiarismScore: 28,
    grammarScore: 87,
    acceptanceResult: 'Major Revisions',
    analyzedAt: '2024-10-10T15:00:00Z',
    suggestions: [
      {
        id: 'sug-4',
        category: 'Plagiarism',
        severity: 'high',
        text: 'Sections 3.2 and 4.1 show high similarity to existing publications. Please paraphrase and add proper citations.',
      },
      {
        id: 'sug-5',
        category: 'Methodology',
        severity: 'high',
        text: 'The experimental setup needs more detailed description and justification.',
      },
      {
        id: 'sug-6',
        category: 'Conclusion',
        severity: 'medium',
        text: 'Conclusions should be more strongly supported by the experimental results.',
      },
    ],
    conferenceSuggestions: [
      {
        id: 'conf-5',
        name: 'International Conference on Quantum Computing and Engineering',
        acronym: 'QCE',
        deadline: '2025-04-30',
        location: 'Chicago, USA',
        matchScore: 93,
        tier: 'A',
        relevance: 'Excellent match for quantum computing applications',
      },
      {
        id: 'conf-6',
        name: 'Conference on Theory of Quantum Computation, Communication and Cryptography',
        acronym: 'TQC',
        deadline: '2025-03-20',
        location: 'Kyoto, Japan',
        matchScore: 90,
        tier: 'A',
        relevance: 'Ideal for quantum cryptography research',
      },
      {
        id: 'conf-7',
        name: 'International Cryptology Conference',
        acronym: 'CRYPTO',
        deadline: '2025-02-13',
        location: 'Santa Barbara, USA',
        matchScore: 87,
        tier: 'A*',
        relevance: 'Top venue for cryptography research',
      },
    ],
  },
  {
    submissionId: 'sub-3',
    plagiarismScore: 8,
    grammarScore: 96,
    acceptanceResult: 'Minor Revisions',
    analyzedAt: '2024-10-05T12:00:00Z',
    suggestions: [
      {
        id: 'sug-7',
        category: 'Introduction',
        severity: 'low',
        text: 'Consider expanding the motivation section with real-world use cases.',
      },
      {
        id: 'sug-8',
        category: 'Grammar',
        severity: 'low',
        text: 'Minor grammatical improvements needed in Section 2.',
      },
    ],
    conferenceSuggestions: [
      {
        id: 'conf-8',
        name: 'Machine Learning for Healthcare',
        acronym: 'ML4H',
        deadline: '2025-08-10',
        location: 'Boston, USA',
        matchScore: 96,
        tier: 'A',
        relevance: 'Perfect fit for ML in healthcare applications',
      },
      {
        id: 'conf-9',
        name: 'American Medical Informatics Association Annual Symposium',
        acronym: 'AMIA',
        deadline: '2025-03-25',
        location: 'San Francisco, USA',
        matchScore: 91,
        tier: 'A',
        relevance: 'Strong match for medical informatics and ML',
      },
      {
        id: 'conf-10',
        name: 'Conference on Health, Inference, and Learning',
        acronym: 'CHIL',
        deadline: '2025-01-15',
        location: 'New York, USA',
        matchScore: 88,
        tier: 'B',
        relevance: 'Good venue for healthcare ML research',
      },
      {
        id: 'conf-11',
        name: 'International Conference on Medical Image Computing and Computer-Assisted Intervention',
        acronym: 'MICCAI',
        deadline: '2025-03-07',
        location: 'Marrakech, Morocco',
        matchScore: 84,
        tier: 'A*',
        relevance: 'Relevant for medical AI applications',
      },
    ],
  },
];

/**
 * Generate a unique ID for new entities
 */
export const generateId = (prefix: string): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Format date for display
 */
export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Get color code for plagiarism score
 */
export const getPlagiarismColor = (score: number): string => {
  if (score < 15) return '#4CAF50'; // Green
  if (score < 30) return '#FF9800'; // Orange
  return '#F44336'; // Red
};
