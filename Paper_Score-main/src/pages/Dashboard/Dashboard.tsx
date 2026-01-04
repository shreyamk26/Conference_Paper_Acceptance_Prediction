/**
 * Dashboard Page Component
 * Displays grid of user submissions with real backend data
 */

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FileText } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import SubmissionCard from "../../components/SubmissionCard/SubmissionCard";
import Modal from "../../components/common/Modal";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import styles from "./Dashboard.module.css";

interface BackendPaper {
  id: string;
  title: string;
  page_count: number;
  status: "uploaded" | "analyzing" | "analyzed" | "error";
  created_at: string;
  file_name: string;
  authors: string[];
  plagiarism_score: number | null;
  grammar_score: number | null;
  overall_result: string | null;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<BackendPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [submissionToDelete, setSubmissionToDelete] = useState<string | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Load submissions from backend
  const loadSubmissions = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:5000/api/papers/", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setSubmissions(data);
      } else {
        console.error("Failed to load submissions");
      }
    } catch (error) {
      console.error("Error loading submissions:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();

    // Set up interval to refresh submissions every 3 seconds to catch status updates
    const interval = setInterval(loadSubmissions, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleCardClick = (id: string) => {
    // Navigate using a path parameter for deterministic routing
    // e.g. /analytics/123 so Analytics can read useParams() reliably
    navigate(`/analytics/${id}`);
  };

  const handleDeleteClick = (id: string) => {
    setSubmissionToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (submissionToDelete) {
      setDeleting(true);
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `http://localhost:5000/api/papers/${submissionToDelete}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.ok) {
          // Remove from local state
          setSubmissions(
            submissions.filter((s) => s.id !== submissionToDelete)
          );
        } else {
          const errorData = await response.json();
          console.error(
            "Failed to delete submission:",
            errorData.details || errorData.error
          );
          alert(`Delete failed: ${errorData.details || errorData.error}`);
        }
      } catch (error) {
        console.error("Error deleting submission:", error);
        alert("Delete failed. Please try again.");
      } finally {
        setDeleting(false);
        setDeleteModalOpen(false);
        setSubmissionToDelete(null);
      }
    }
  };

  const cancelDelete = () => {
    setDeleteModalOpen(false);
    setSubmissionToDelete(null);
  };

  // Transform backend data to frontend format for SubmissionCard
  const transformSubmission = (backendPaper: BackendPaper) => {
    // Map the backend status to our frontend status
    const mapStatus = (
      status: "uploaded" | "analyzing" | "analyzed" | "error"
    ): "pending" | "analyzing" | "complete" | "failed" => {
      switch (status) {
        case "uploaded":
          return "pending";
        case "analyzing":
          return "analyzing";
        case "analyzed":
          return "complete";
        case "error":
          return "failed";
        default:
          return "pending";
      }
    };

    return {
      id: backendPaper.id,
      userId: user?.id || "", // Add userId from auth context
      title: backendPaper.title,
      authors: backendPaper.authors.map((name, index) => ({
        id: `${backendPaper.id}-author-${index}`,
        name: name,
      })),
      pageCount: backendPaper.page_count,
      uploadDate: backendPaper.created_at,
      status: mapStatus(backendPaper.status),
      paperFile: null, // Add required paperFile field
    };
  };

  if (loading && submissions.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>
            Manage your research paper submissions
          </p>
        </div>
        <div className={styles.skeletonGrid}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={styles.skeleton} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Dashboard</h1>
        <p className={styles.subtitle}>
          {user
            ? `Welcome back, ${user.name}`
            : "Manage your research paper submissions"}
        </p>
      </div>

      {submissions.length === 0 ? (
        <div className={styles.emptyState}>
          <FileText size={64} className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>No submissions yet</h3>
          <p className={styles.emptyText}>
            Get started by uploading your first research paper for review.
          </p>
          <a href="/upload" className={styles.emptyButton}>
            Upload Paper
          </a>
        </div>
      ) : (
        <div className={styles.grid}>
          {submissions.map((submission) => (
            <SubmissionCard
              key={submission.id}
              submission={transformSubmission(submission)}
              onClick={handleCardClick}
              onDelete={handleDeleteClick}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={deleteModalOpen}
        onClose={cancelDelete}
        onConfirm={confirmDelete}
        title="Delete Submission"
        message="Are you sure you want to delete this submission? This action cannot be undone."
        confirmText={deleting ? "Deleting..." : "Delete"}
        cancelText="Cancel"
        disabled={deleting}
      />
    </div>
  );
};

export default Dashboard;
