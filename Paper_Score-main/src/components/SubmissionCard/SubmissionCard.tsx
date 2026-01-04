/**
 * Submission Card Component
 * Displays a paper submission with metadata and actions
 */

import React from "react";
import { Calendar, FileText, Trash2 } from "lucide-react";
import { SubmissionCardProps } from "../../types/components";
import { formatDate } from "../../utils/mockData";
import styles from "./SubmissionCard.module.css";

const SubmissionCard: React.FC<SubmissionCardProps> = ({
  submission,
  onClick,
  onDelete,
}) => {
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(submission.id);
  };

  const getStatusBadge = () => {
    const statusMap = {
      pending: { label: "Pending", className: styles.badgePending },
      analyzing: { label: "Analyzing", className: styles.badgeAnalyzing },
      complete: { label: "Complete", className: styles.badgeComplete },
      failed: { label: "Failed", className: styles.badgeFailed },
    };

    const status = statusMap[submission.status] || statusMap.pending;
    return (
      <span className={`${styles.badge} ${status.className}`}>
        {status.label}
      </span>
    );
  };

  return (
    <div className={styles.card} onClick={() => onClick(submission.id)}>
      <div className={styles.header}>
        <h3 className={styles.title}>{submission.title}</h3>
        <p className={styles.authors}>
          {submission.authors.map((a) => a.name).join(", ")}
        </p>
      </div>

      <div className={styles.meta}>
        <div className={styles.metaItem}>
          <Calendar size={16} />
          <span>{formatDate(submission.uploadDate)}</span>
        </div>
        <div className={styles.metaItem}>
          <FileText size={16} />
          <span>{submission.pageCount} pages</span>
        </div>
      </div>

      <div className={styles.footer}>
        {getStatusBadge()}
        <button
          className={styles.deleteButton}
          onClick={handleDelete}
          aria-label="Delete submission"
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
};

export default SubmissionCard;
