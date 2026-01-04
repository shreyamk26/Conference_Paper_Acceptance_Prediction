/**
 * Analytics Page Component
 * Displays analysis results for submissions
 */

import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileText } from "lucide-react";
import { AnalysisResult } from "../../types/api";
import { formatDate, getPlagiarismColor } from "../../utils/mockData";
import PDFViewer from "../../components/PDFViewer/PDFViewer";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import styles from "./Analytics.module.css";

const Analytics: React.FC = () => {
  const navigate = useNavigate();
  const params = useParams();
  const [selectedId, setSelectedId] = useState<string>("");
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedPaperData, setSelectedPaperData] = useState<any>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [pdfViewerOpen, setPdfViewerOpen] = useState(false);

  // Load submissions for dropdown
  useEffect(() => {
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
        }
      } catch (error) {
        console.error("Failed to load submissions:", error);
      }
    };

    loadSubmissions();
  }, []);

  useEffect(() => {
    // Primary source: route param (params.id)
    const idFromUrl = params.id;

    // If the submissions list contains the id, select it. Otherwise if submissions exist
    // and no id provided, default to the most recent (first) submission.
    if (
      idFromUrl &&
      submissions.some((s) => String(s.id) === String(idFromUrl))
    ) {
      setSelectedId(String(idFromUrl));
    } else if (submissions.length > 0 && !selectedId) {
      // If no id param provided, default to first submission
      setSelectedId(submissions[0].id);
      // reflect selection in URL to keep things consistent
      navigate(`/analytics/${submissions[0].id}`, { replace: true });
    }
  }, [params?.id, submissions]);

  useEffect(() => {
    if (selectedId) {
      loadAnalysis(selectedId);
    }
  }, [selectedId]);

  const loadAnalysis = async (submissionId: string) => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:5000/api/papers/analytics/${submissionId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to load analysis");
      }

      const backendData = await response.json();

      // Normalize and store selected paper data separately to ensure metadata
      // displays correctly even if submissions list hasn't been updated yet.
      if (backendData.paper) {
        const paper = backendData.paper;
        const normalizedPaper = {
          ...paper,
          id: paper.id ? String(paper.id) : submissionId,
          title:
            paper.title ||
            submissions.find((s) => String(s.id) === String(submissionId))
              ?.title ||
            "",
          authors:
            paper.authors ||
            submissions.find((s) => String(s.id) === String(submissionId))
              ?.authors ||
            [],
          page_count:
            paper.page_count ||
            paper.pageCount ||
            submissions.find((s) => String(s.id) === String(submissionId))
              ?.page_count ||
            0,
          created_at_iso:
            paper.upload_date ||
            paper.created_at ||
            submissions.find((s) => String(s.id) === String(submissionId))
              ?.created_at_iso ||
            submissions.find((s) => String(s.id) === String(submissionId))
              ?.created_at,
        };
        setSelectedPaperData(normalizedPaper);
      }

      // Update submissions with the latest paper data from analysis endpoint
      if (backendData.paper) {
        setSubmissions((prev) =>
          prev.map((sub) =>
            sub.id === submissionId
              ? {
                  ...sub,
                  title: backendData.paper.title || sub.title,
                  authors: backendData.paper.authors || sub.authors,
                  page_count: backendData.paper.page_count || sub.page_count,
                  created_at: backendData.paper.created_at || sub.created_at,
                }
              : sub
          )
        );
      }

      const plagiarismScore =
        backendData.analysis_results.plagiarism_score || 0;

      // If plagiarism is high, force rejection in UI regardless of acceptance_result
      const status =
        plagiarismScore >= 30
          ? "Rejected"
          : backendData.analysis_results.acceptance_result ||
            backendData.analysis_results.overall_result ||
            "Pending";

      const transformedAnalysis: AnalysisResult = {
        submissionId: submissionId,
        plagiarismScore,
        grammarScore: backendData.analysis_results.grammar_score || 0,
        acceptanceResult: status,
        analyzedAt:
          backendData.paper.analysis_date || backendData.paper.upload_date,
        suggestions: (backendData.suggestions || [])
          .filter((s: any) => {
            // Only include plagiarism suggestions when plagiarism >= 30
            if ((s.category || "").toLowerCase() === "plagiarism") {
              return plagiarismScore >= 30;
            }
            return true;
          })
          .map((s: any, index: number) => ({
            id: `suggestion-${index}`,
            category: s.category,
            text: s.text,
            severity: s.severity,
          })),
        conferenceSuggestions: backendData.conferences.map(
          (c: any, index: number) => ({
            id: `conference-${index}`,
            name: c.conference_name,
            acronym: c.conference_full_name,
            matchScore: c.match_percentage || 0,
            tier: c.tier || "N/A",
            deadline: c.deadline || "N/A",
            location: c.location || "N/A",
            relevance: c.description || "No description available",
          })
        ),
      };

      setAnalysis(transformedAnalysis);
    } catch (error) {
      console.error("Failed to load analysis:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = e.target.value;
    setSelectedId(newId);
    // Navigate to the new path so the URL always reflects the selected id
    navigate(`/analytics/${newId}`);
  };

  const getAcceptanceBadgeClass = (result: string) => {
    switch (result) {
      case "Accept":
      case "Accepted":
        return styles.badgeAccept;
      case "Reject":
      case "Rejected":
        return styles.badgeReject;
      case "Major Revisions":
        return styles.badgeMajorRevisions;
      case "Minor Revisions":
        return styles.badgeMinorRevisions;
      default:
        return styles.badgeAccept;
    }
  };

  const getSuggestionClass = (severity: string) => {
    switch (severity) {
      case "high":
      case "critical":
        return styles.suggestionHigh;
      case "medium":
        return styles.suggestionMedium;
      case "low":
        return styles.suggestionLow;
      default:
        return styles.suggestionLow;
    }
  };

  const getSeverityBadgeClass = (severity: string) => {
    switch (severity) {
      case "high":
      case "critical":
        return styles.severityHigh;
      case "medium":
        return styles.severityMedium;
      case "low":
        return styles.severityLow;
      default:
        return styles.severityLow;
    }
  };

  const getTierClass = (tier: string) => {
    // Handle A* tier by replacing * with Star for CSS class
    const tierClass = tier.replace("*", "Star");
    return styles[`tier${tierClass}`] || styles.tierNA;
  };

  if (submissions.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.noSelection}>
          <p>No submissions available. Please upload a paper first.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Analytics</h1>
        <select
          className={styles.selector}
          value={selectedId}
          onChange={handleSelectionChange}
          aria-label="Select submission"
        >
          <option value="">Select a submission</option>
          {submissions.map((submission) => (
            <option key={submission.id} value={submission.id}>
              {submission.title}
            </option>
          ))}
        </select>
      </div>

      {!selectedId ? (
        <div className={styles.noSelection}>
          <p>Please select a submission to view analytics</p>
        </div>
      ) : loading ? (
        <div className={styles.loading}>
          <LoadingSpinner size="large" />
        </div>
      ) : !analysis ? (
        <div className={styles.noSelection}>
          <p>
            Analysis not available yet. Please wait while we process your
            submission.
          </p>
        </div>
      ) : (
        <div className={styles.content}>
          {/* Metadata Card */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Submission Details</h3>
            <table className={styles.metadataTable}>
              <tbody>
                {(() => {
                  const sel =
                    selectedPaperData ||
                    submissions.find(
                      (s) => String(s.id) === String(selectedId)
                    );
                  return (
                    <>
                      <tr>
                        <td>Title</td>
                        <td>{sel?.title || "N/A"}</td>
                      </tr>
                      <tr>
                        <td>Authors</td>
                        <td>{sel?.authors?.join(", ") || "N/A"}</td>
                      </tr>
                      <tr>
                        <td>Page Count</td>
                        <td>{sel?.page_count ?? "N/A"}</td>
                      </tr>
                      <tr>
                        <td>Upload Date</td>
                        <td>
                          {formatDate(sel?.created_at_iso || sel?.created_at) ||
                            "N/A"}
                        </td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>
          </div>

          {/* Scores Card */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Analysis Results</h3>
            <div className={styles.scoreGrid}>
              <div className={styles.scoreCard}>
                <p className={styles.scoreLabel}>Plagiarism Score</p>
                <h2
                  className={styles.scoreValue}
                  style={{
                    color:
                      analysis.plagiarismScore > 0
                        ? getPlagiarismColor(analysis.plagiarismScore)
                        : "#9E9E9E",
                  }}
                >
                  {analysis.plagiarismScore !== null &&
                  analysis.plagiarismScore !== undefined
                    ? `${analysis.plagiarismScore}%`
                    : "N/A"}
                </h2>
              </div>
              <div className={styles.scoreCard}>
                <p className={styles.scoreLabel}>Grammar Score</p>
                <h2 className={styles.scoreValue}>{analysis.grammarScore}%</h2>
              </div>
              <div className={styles.scoreCard}>
                <p className={styles.scoreLabel}>Acceptance Result</p>
                <span
                  className={`${
                    styles.acceptanceBadge
                  } ${getAcceptanceBadgeClass(analysis.acceptanceResult)}`}
                >
                  {analysis.acceptanceResult}
                </span>
              </div>
            </div>
          </div>

          {/* Suggestions Card */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>Suggestions & Recommendations</h3>
            {analysis.suggestions.length > 0 ? (
              <ul className={styles.suggestionsList}>
                {analysis.suggestions.map((suggestion) => (
                  <li
                    key={suggestion.id}
                    className={`${styles.suggestionItem} ${getSuggestionClass(
                      suggestion.severity
                    )}`}
                  >
                    <div className={styles.suggestionHeader}>
                      <h4 className={styles.suggestionCategory}>
                        {suggestion.category.charAt(0).toUpperCase() +
                          suggestion.category.slice(1)}
                      </h4>
                      <span
                        className={`${
                          styles.severityBadge
                        } ${getSeverityBadgeClass(suggestion.severity)}`}
                      >
                        {suggestion.severity}
                      </span>
                    </div>
                    <p className={styles.suggestionText}>{suggestion.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ color: "#9E9E9E" }}>
                No additional suggestions at this time.
              </p>
            )}
          </div>

          {/* Conference Suggestions Card */}
          {analysis.conferenceSuggestions &&
            analysis.conferenceSuggestions.length > 0 && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Recommended Conferences</h3>
                <p style={{ color: "#9E9E9E", marginBottom: "16px" }}>
                  Based on your paper's topic and quality metrics, here are
                  suitable conferences for submission:
                </p>
                <div className={styles.conferenceList}>
                  {analysis.conferenceSuggestions.map((conference) => (
                    <div key={conference.id} className={styles.conferenceItem}>
                      <div className={styles.conferenceHeader}>
                        <div>
                          <h4 className={styles.conferenceName}>
                            {conference.acronym}
                          </h4>
                          <p className={styles.conferenceFullName}>
                            {conference.name}
                          </p>
                        </div>
                        <div className={styles.conferenceScore}>
                          <span className={styles.matchScore}>
                            {conference.matchScore}%
                          </span>
                          <span className={styles.matchLabel}>Match</span>
                        </div>
                      </div>
                      <div className={styles.conferenceDetails}>
                        <div className={styles.conferenceDetail}>
                          <span className={styles.detailLabel}>Tier:</span>
                          <span
                            className={`${styles.tierBadge} ${getTierClass(
                              conference.tier
                            )}`}
                          >
                            {conference.tier}
                          </span>
                        </div>
                        <div className={styles.conferenceDetail}>
                          <span className={styles.detailLabel}>Deadline:</span>
                          <span>{conference.deadline}</span>
                        </div>
                        <div className={styles.conferenceDetail}>
                          <span className={styles.detailLabel}>Location:</span>
                          <span>{conference.location}</span>
                        </div>
                      </div>
                      <p className={styles.conferenceRelevance}>
                        {conference.relevance}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* PDF Viewer Button */}
          <div className={styles.card}>
            <button
              className={styles.viewPdfButton}
              onClick={() => setPdfViewerOpen(true)}
            >
              <FileText size={20} />
              View Paper PDF
            </button>
          </div>
        </div>
      )}

      <PDFViewer
        isOpen={pdfViewerOpen}
        onClose={() => setPdfViewerOpen(false)}
        title={
          submissions.find((s) => s.id === selectedId)?.title ||
          "Research Paper"
        }
        paperId={selectedId}
      />
    </div>
  );
};

export default Analytics;
