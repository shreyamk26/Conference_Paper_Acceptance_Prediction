/**
 * Submission Context
 * Manages paper submission state and operations
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Submission, AnalysisResult } from '../types/api';
import { useAuth } from './AuthContext';

interface SubmissionContextType {
  submissions: Submission[];
  loading: boolean;
  refreshSubmissions: () => Promise<void>;
  uploadSubmission: (
    formData: Omit<Submission, 'id' | 'userId' | 'uploadDate' | 'status'>
  ) => Promise<Submission>;
  deleteSubmission: (id: string) => Promise<void>;
  getAnalysis: (submissionId: string) => Promise<AnalysisResult | null>;
}

const SubmissionContext = createContext<SubmissionContextType | undefined>(undefined);

interface SubmissionProviderProps {
  children: ReactNode;
}

export const SubmissionProvider: React.FC<SubmissionProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshSubmissions = async () => {
    if (!user) {
      setSubmissions([]);
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/papers/', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch submissions');
      }

      const data = await response.json();
      setSubmissions(data);
    } catch (error) {
      console.error('Failed to fetch submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSubmissions();
    
    // Set up interval to refresh submissions every 3 seconds to catch status updates
    const interval = setInterval(refreshSubmissions, 3000);
    return () => clearInterval(interval);
  }, [user]);

  const uploadSubmission = async (
    formData: Omit<Submission, 'id' | 'userId' | 'uploadDate' | 'status'>
  ): Promise<Submission> => {
    if (!user) {
      throw new Error('User must be logged in to upload');
    }

    // This function is now handled directly in Upload.tsx
    // Keeping for interface compatibility
    throw new Error('Use direct API call in Upload component');
  };

  const deleteSubmission = async (id: string) => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:5000/api/papers/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete paper');
    }

    await refreshSubmissions();
  };

  const getAnalysis = async (submissionId: string): Promise<AnalysisResult | null> => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/analytics/${submissionId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch analysis');
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to fetch analysis:', error);
      return null;
    }
  };

  return (
    <SubmissionContext.Provider
      value={{
        submissions,
        loading,
        refreshSubmissions,
        uploadSubmission,
        deleteSubmission,
        getAnalysis,
      }}
    >
      {children}
    </SubmissionContext.Provider>
  );
};

export const useSubmissions = (): SubmissionContextType => {
  const context = useContext(SubmissionContext);
  if (!context) {
    throw new Error('useSubmissions must be used within SubmissionProvider');
  }
  return context;
};