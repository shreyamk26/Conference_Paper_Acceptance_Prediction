/**
 * Form Validation Utilities
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validate email format
 */
export const validateEmail = (email: string): ValidationResult => {
  if (!email) {
    return { isValid: false, error: 'Email is required' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Invalid email format' };
  }

  return { isValid: true };
};

/**
 * Validate password strength
 */
export const validatePassword = (password: string): ValidationResult => {
  if (!password) {
    return { isValid: false, error: 'Password is required' };
  }

  if (password.length < 6) {
    return { isValid: false, error: 'Password must be at least 6 characters' };
  }

  return { isValid: true };
};

/**
 * Validate name
 */
export const validateName = (name: string): ValidationResult => {
  if (!name) {
    return { isValid: false, error: 'Name is required' };
  }

  if (name.length < 2) {
    return { isValid: false, error: 'Name must be at least 2 characters' };
  }

  return { isValid: true };
};

/**
 * Validate title
 */
export const validateTitle = (title: string): ValidationResult => {
  if (!title) {
    return { isValid: false, error: 'Title is required' };
  }

  if (title.length > 200) {
    return { isValid: false, error: 'Title must be 200 characters or less' };
  }

  return { isValid: true };
};

/**
 * Validate page count
 */
export const validatePageCount = (pageCount: number): ValidationResult => {
  if (!pageCount || pageCount < 1) {
    return { isValid: false, error: 'Page count must be at least 1' };
  }

  if (pageCount > 100) {
    return { isValid: false, error: 'Page count must be 100 or less' };
  }

  return { isValid: true };
};

/**
 * Validate file size and type
 */
export const validateFile = (
  file: File | null,
  maxSizeMB: number = 50,
  allowedTypes: string[] = ['application/pdf']
): ValidationResult => {
  if (!file) {
    return { isValid: false, error: 'File is required' };
  }

  if (!allowedTypes.includes(file.type)) {
    return { isValid: false, error: 'Only PDF files are allowed' };
  }

  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return { isValid: false, error: `File size must be less than ${maxSizeMB}MB` };
  }

  return { isValid: true };
};
