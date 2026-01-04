/**
 * Upload Page Component
 * Multi-step form for submitting research papers
 */

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload as UploadIcon, Plus, X } from "lucide-react";
import { useSubmissions } from "../../contexts/SubmissionContext";
import {
  validateTitle,
  validatePageCount,
  validateFile,
} from "../../utils/validation";
import { Author } from "../../types/api";
import styles from "./Upload.module.css";

const Upload: React.FC = () => {
  const navigate = useNavigate();
  const { uploadSubmission } = useSubmissions();

  const [title, setTitle] = useState("");
  const [authors, setAuthors] = useState<Author[]>([{ id: "1", name: "" }]);
  const [pageCount, setPageCount] = useState<number>(1);
  const [paperFile, setPaperFile] = useState<File | null>(null);
  const [referenceTopic, setReferenceTopic] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    const titleValidation = validateTitle(title);
    if (!titleValidation.isValid) {
      newErrors.title = titleValidation.error!;
    }

    const pageCountValidation = validatePageCount(pageCount);
    if (!pageCountValidation.isValid) {
      newErrors.pageCount = pageCountValidation.error!;
    }

    const fileValidation = validateFile(paperFile);
    if (!fileValidation.isValid) {
      newErrors.paperFile = fileValidation.error!;
    }

    if (!referenceTopic || referenceTopic.trim().length === 0) {
      newErrors.referenceTopic = "Reference topic is required";
    }

    const validAuthors = authors.filter((a) => a.name.trim());
    if (validAuthors.length === 0) {
      newErrors.authors = "At least one author is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePaperFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setPaperFile(e.target.files[0]);
    }
  };

  const addAuthor = () => {
    setAuthors([...authors, { id: Date.now().toString(), name: "" }]);
  };

  const removeAuthor = (id: string) => {
    setAuthors(authors.filter((a) => a.id !== id));
  };

  const updateAuthor = (id: string, name: string) => {
    setAuthors(authors.map((a) => (a.id === id ? { ...a, name } : a)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setUploading(true);
    setUploadProgress(0);

    // Simulate upload progress
    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 200);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("No authentication token found");
      }

      // Prepare FormData for backend
      const formData = new FormData();

      // Add files
      if (paperFile) formData.append("researchPaper", paperFile);

      // Add reference topic for plagiarism checking
      formData.append("referenceTopic", referenceTopic);

      // Add metadata
      formData.append("title", title);
      formData.append("pageCount", pageCount.toString());

      // Transform authors to string array and JSON stringify
      const validAuthors = authors.filter((a) => a.name.trim());
      const authorNames = validAuthors.map((a) => a.name.trim());
      formData.append("authors", JSON.stringify(authorNames));

      // Get API URL from environment variable
      const API_URL =
        import.meta.env.VITE_API_URL || "http://localhost:5000/api";

      // Call backend API with proper headers
      const response = await fetch(`${API_URL}/papers/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          // Don't set Content-Type for FormData - browser will set it with boundary
        },
        credentials: "include", // Include credentials for CORS
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.details || errorData.error || "Upload failed"
        );
      }

      const result = await response.json();

      setUploadProgress(100);
      clearInterval(progressInterval);

      // Navigate to analytics page after short delay
      setTimeout(() => {
        if (result.paper?.id) {
          navigate(`/analytics/${result.paper.id}`);
        } else {
          // Fallback to dashboard if we don't have a paper ID
          console.error("No paper ID in response:", result);
          navigate("/dashboard");
        }
      }, 500);
    } catch (error) {
      console.error("Upload failed:", error);
      clearInterval(progressInterval);
      setUploading(false);
      setUploadProgress(0);

      // Show backend error message
      setErrors({
        submit:
          error instanceof Error
            ? error.message
            : "Upload failed. Please try again.",
      });
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Upload Research Paper</h1>
      <p className={styles.subtitle}>
        Submit your paper for automated review and analysis
      </p>

      <form className={styles.form} onSubmit={handleSubmit}>
        {/* Paper File Section */}
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Research Paper</h3>
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Paper PDF <span className={styles.required}>*</span>
            </label>
            <input
              type="file"
              id="paperFile"
              className={styles.fileInput}
              accept=".pdf"
              onChange={handlePaperFileChange}
            />
            <label
              htmlFor="paperFile"
              className={`${styles.fileLabel} ${
                paperFile ? styles.fileLabelActive : ""
              }`}
            >
              <UploadIcon size={32} className={styles.fileIcon} />
              <div className={styles.fileText}>
                <p>Click to upload research paper</p>
                <p style={{ fontSize: "14px", marginTop: "4px" }}>
                  PDF, max 50MB
                </p>
                {paperFile && (
                  <p className={styles.fileName}>{paperFile.name}</p>
                )}
              </div>
            </label>
            {errors.paperFile && (
              <span className={styles.error}>{errors.paperFile}</span>
            )}
          </div>
        </div>

        {/* Metadata Section */}
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Metadata</h3>
          <div className={styles.formGroup}>
            <label htmlFor="title" className={styles.label}>
              Paper Title <span className={styles.required}>*</span>
            </label>
            <input
              id="title"
              type="text"
              className={`${styles.input} ${
                errors.title ? styles.inputError : ""
              }`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter the full title of your research paper"
              maxLength={200}
            />
            {errors.title && (
              <span className={styles.error}>{errors.title}</span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="referenceTopic" className={styles.label}>
              Reference Topic <span className={styles.required}>*</span>
            </label>
            <input
              id="referenceTopic"
              type="text"
              className={`${styles.input} ${
                errors.referenceTopic ? styles.inputError : ""
              }`}
              value={referenceTopic}
              onChange={(e) => setReferenceTopic(e.target.value)}
              placeholder="Enter a short reference topic for plagiarism checking"
              maxLength={200}
            />
            {errors.referenceTopic && (
              <span className={styles.error}>{errors.referenceTopic}</span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              Authors <span className={styles.required}>*</span>
            </label>
            <div className={styles.authorsContainer}>
              {authors.map((author, index) => (
                <div key={author.id} className={styles.authorRow}>
                  <input
                    type="text"
                    className={`${styles.input} ${styles.authorInput}`}
                    value={author.name}
                    onChange={(e) => updateAuthor(author.id, e.target.value)}
                    placeholder={`Author ${index + 1} name`}
                  />
                  {authors.length > 1 && (
                    <button
                      type="button"
                      className={styles.removeButton}
                      onClick={() => removeAuthor(author.id)}
                      aria-label="Remove author"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              {errors.authors && (
                <span className={styles.error}>{errors.authors}</span>
              )}
              <button
                type="button"
                className={styles.addButton}
                onClick={addAuthor}
              >
                <Plus
                  size={16}
                  style={{ verticalAlign: "middle", marginRight: "4px" }}
                />
                Add Author
              </button>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="pageCount" className={styles.label}>
              Page Count <span className={styles.required}>*</span>
            </label>
            <input
              id="pageCount"
              type="number"
              className={`${styles.input} ${
                errors.pageCount ? styles.inputError : ""
              }`}
              value={pageCount}
              onChange={(e) => setPageCount(parseInt(e.target.value) || 1)}
              min={1}
              max={100}
            />
            {errors.pageCount && (
              <span className={styles.error}>{errors.pageCount}</span>
            )}
          </div>
        </div>

        {errors.submit && (
          <div className={styles.errorContainer}>
            <span className={styles.error}>{errors.submit}</span>
          </div>
        )}

        {uploading && (
          <div className={styles.progressContainer}>
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className={styles.progressText}>
              {uploadProgress < 100
                ? "Uploading..."
                : "Upload complete! Redirecting..."}
            </p>
          </div>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.button} ${styles.cancelButton}`}
            onClick={() => navigate("/dashboard")}
            disabled={uploading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`${styles.button} ${styles.submitButton}`}
            disabled={uploading}
          >
            {uploading ? "Uploading..." : "Submit for Review"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Upload;
