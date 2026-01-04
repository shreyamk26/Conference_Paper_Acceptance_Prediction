/**
 * Loading Spinner Component
 * Displays a loading indicator with configurable size
 */

import React from 'react';
import { LoadingSpinnerProps } from '../../types/components';
import styles from './LoadingSpinner.module.css';

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ size = 'medium' }) => {
  return (
    <div className={styles.container}>
      <div className={`${styles.spinner} ${styles[size]}`} role="status" aria-label="Loading" />
    </div>
  );
};

export default LoadingSpinner;
