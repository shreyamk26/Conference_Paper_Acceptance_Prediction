/**
 * PDF Viewer Component
 * Simple PDF viewer with basic controls
 */

import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, FileText, Download } from 'lucide-react';
import { PDFViewerProps } from '../../types/components';
import styles from './PDFViewer.module.css';

const PDFViewer: React.FC<PDFViewerProps> = ({ isOpen, onClose, title, paperId }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(10);
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && paperId) {
      document.body.style.overflow = 'hidden';
      loadPdf();
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, paperId]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleEscape);
      return () => window.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  const loadPdf = async () => {
    if (!paperId) return;
    
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/analytics/${paperId}/file`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setPdfUrl(url);
      } else {
        console.error('Failed to load PDF');
      }
    } catch (error) {
      console.error('Error loading PDF:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (pdfUrl) {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `${title || 'paper'}.pdf`;
      link.click();
    }
  };

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const nextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const prevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  return (
    <div className={styles.overlay} onClick={handleOverlayClick}>
      <div className={styles.viewer}>
        <div className={styles.header}>
          <h3 className={styles.title}>{title}</h3>
          <div className={styles.headerActions}>
            {pdfUrl && (
              <button 
                className={styles.downloadButton} 
                onClick={handleDownload}
                aria-label="Download PDF"
              >
                <Download size={20} />
              </button>
            )}
            <button className={styles.closeButton} onClick={onClose} aria-label="Close PDF viewer">
              <X size={24} />
            </button>
          </div>
        </div>

        <div className={styles.content}>
          {loading ? (
            <div className={styles.placeholder}>
              <p>Loading PDF...</p>
            </div>
          ) : pdfUrl ? (
            <iframe
              src={pdfUrl}
              className={styles.pdfFrame}
              title={title}
              width="100%"
              height="100%"
            />
          ) : (
            <div className={styles.placeholder}>
              <FileText size={64} className={styles.placeholderIcon} />
              <p>PDF Preview</p>
              <p>Page {currentPage} of {totalPages}</p>
              <p style={{ marginTop: '16px', fontSize: '14px' }}>
                PDF content will be displayed here when available.
              </p>
            </div>
          )}
        </div>

        <div className={styles.controls}>
          <button
            className={styles.controlButton}
            onClick={prevPage}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <span className={styles.pageInfo}>
            {currentPage} / {totalPages}
          </span>
          <button
            className={styles.controlButton}
            onClick={nextPage}
            disabled={currentPage === totalPages}
            aria-label="Next page"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PDFViewer;