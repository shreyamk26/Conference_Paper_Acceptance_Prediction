import express from 'express';
import { db, dbRun, dbGet, dbAll } from '../database/db.js';
import { 
  upload, 
  handleUploadErrors, 
  ensureUploadsDir,
  UPLOADS_DIR 
} from '../middleware/upload.js';
import { authenticateToken } from '../middleware/auth.js';
import path from 'path';
import fs from 'fs';
import { promises as fsPromises } from 'fs';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';
import FormData from 'form-data';
import { callPaperGradingService as externalPaperGrading } from '../services/paperGradingService.js';
import { callConferenceService as externalConference } from '../services/conferenceService.js';
import { callGrammarService as externalGrammar } from '../services/grammarService.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Flask API URL configuration
// Get Flask API URL from environment or use default
const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5001';

// Simple health-check helper
async function isServiceHealthy(url) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timeoutId);
    return res.ok;
  } catch (err) {
    return false;
  }
}

// ======================
// GET ALL PAPERS (Dashboard)
// ======================

router.get('/', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT 
        p.id,
        p.title,
        p.page_count,
        p.status,
        p.created_at,
        p.file_name,
        GROUP_CONCAT(pa.author_name) as authors,
        ar.plagiarism_score,
        ar.grammar_score,
        ar.overall_result
      FROM papers p
      LEFT JOIN paper_authors pa ON p.id = pa.paper_id
      LEFT JOIN analysis_results ar ON p.id = ar.paper_id
      WHERE p.user_id = ?
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `;

    const papers = await dbAll(query, [req.user.userId]);

    const formattedPapers = papers.map(paper => ({
      // normalize fields for frontend
      ...paper,
      id: String(paper.id),
      authors: paper.authors ? paper.authors.split(',') : [],
      // keep a human-readable created date and an ISO raw timestamp
      created_at: new Date(paper.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
      created_at_iso: paper.created_at,
      page_count: paper.page_count || 0,
      plagiarism_score: paper.plagiarism_score ? parseFloat(paper.plagiarism_score) : null,
      grammar_score: paper.grammar_score ? parseFloat(paper.grammar_score) : null
    }));

    res.json(formattedPapers);

  } catch (error) {
    console.error('Get papers error:', error);
    res.status(500).json({ 
      error: 'Failed to load papers',
      details: 'Please try again later'
    });
  }
});

// ======================
// UPLOAD NEW PAPER (Single Base Paper)
// ======================

router.post('/upload', 
  // 1. Authentication check
  authenticateToken,
  
  // 2. Ensure upload directory exists
  async (req, res, next) => {
    try {
      await ensureUploadsDir();
      console.log('✅ Upload directory ready:', UPLOADS_DIR);
      next();
    } catch (error) {
      console.error('❌ Failed to create upload directory:', error);
      return res.status(500).json({
        error: 'Server configuration error',
        details: 'Failed to initialize upload directory'
      });
    }
  },

  // 3. Handle file upload with proper error handling
  (req, res, next) => {
    const uploadFields = upload.fields([
      { name: 'researchPaper', maxCount: 1 }
    ]);

    uploadFields(req, res, (err) => {
      if (err) {
        console.error('❌ Upload error:', err);
        return handleUploadErrors(err, req, res, next);
      }
      next();
    });
  },

  // 4. Process uploaded files
  async (req, res) => {
    const cleanup = async () => {
      if (req.files) {
        for (const field of Object.values(req.files)) {
          for (const file of field) {
            try {
              await fsPromises.unlink(file.path);
            } catch (err) {
              console.error('Cleanup error:', err);
            }
          }
        }
      }
    };
    
    try {
      // Validate required files and metadata
      if (!req.body || !req.files) {
        await cleanup();
        return res.status(400).json({ 
          error: 'Missing form data',
          code: 'INVALID_REQUEST',
          details: 'Please provide all required fields'
        });
      }

      // Check research paper
      if (!req.files['researchPaper']?.[0]) {
        await cleanup();
        return res.status(400).json({ 
          error: 'Research paper required',
          code: 'MISSING_RESEARCH_PAPER',
          details: 'Please select a research paper PDF file'
        });
      }



      const { title, authors, pageCount, referenceTopic } = req.body;

      if (!title || !authors || !referenceTopic) {
        return res.status(400).json({ 
          error: 'Missing required fields',
          details: 'Title and authors are required'
        });
      }

      // Parse authors from JSON string
      let authorsArray;
      try {
        authorsArray = JSON.parse(authors);
      } catch (e) {
        return res.status(400).json({ 
          error: 'Invalid authors format',
          details: 'Authors must be provided as a valid JSON array'
        });
      }

      if (!Array.isArray(authorsArray) || authorsArray.length === 0) {
        return res.status(400).json({ 
          error: 'Authors required',
          details: 'At least one author is required'
        });
      }

      const researchPaperFile = req.files['researchPaper'][0];
      const researchPaperPath = path.join('uploads', `research_${Date.now()}_${researchPaperFile.originalname}`);
      
      // Save paper to database
      const paperResult = await dbRun(
        `INSERT INTO papers (user_id, title, file_name, file_path, page_count, status) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          req.user.userId,
          title.trim(),
          researchPaperFile.originalname,
          researchPaperPath,
          parseInt(pageCount) || 0,
          'uploaded'
        ]
      );

      const paperId = paperResult.id;

      // Save all authors to paper_authors table
      for (let i = 0; i < authorsArray.length; i++) {
        await dbRun(
          `INSERT INTO paper_authors (paper_id, author_name, author_order) VALUES (?, ?, ?)`,
          [paperId, authorsArray[i].trim(), i]
        );
      }

      // Move uploaded file to permanent location
      await fsPromises.rename(researchPaperFile.path, researchPaperPath);

      // Start analysis in background (include reference topic for plagiarism)
      const refTopic = referenceTopic || '';
      startComprehensiveAnalysis(paperId, researchPaperPath, refTopic).catch(error => {
        console.error(`Background analysis failed for paper ${paperId}:`, error);
      });

      res.json({
        message: 'Paper uploaded and analysis started successfully!',
        paper: {
          id: paperId,
          title: title.trim(),
          authors: authorsArray,
          fileName: researchPaperFile.originalname,
          pageCount: parseInt(pageCount) || 0,
          status: 'analyzing'
        }
      });

    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ 
        error: 'Upload failed',
        details: 'Please try again later'
      });
    }
  }
);

// ======================
// GET PAPER ANALYSIS
// ======================

router.get('/analytics/:id', authenticateToken, async (req, res) => {
  try {
    const paperId = req.params.id;
    
    // Get paper details with authors
    const paper = await dbGet(`
      SELECT 
        p.*,
        GROUP_CONCAT(pa.author_name) as authors
      FROM papers p
      LEFT JOIN paper_authors pa ON p.id = pa.paper_id
      WHERE p.id = ? AND p.user_id = ?
      GROUP BY p.id
    `, [paperId, req.user.userId]);

    if (!paper) {
      return res.status(404).json({
        error: 'Paper not found',
        details: 'Paper not found or you do not have permission to view it'
      });
    }

    // Get analysis results
    const analysisResults = await dbGet(`
      SELECT * FROM analysis_results 
      WHERE paper_id = ?
    `, [paperId]);

    // Get suggestions
    const suggestions = await dbAll(`
      SELECT * FROM analysis_suggestions 
      WHERE analysis_id = ?
      ORDER BY severity DESC
    `, [analysisResults?.id]);

    // Get conference recommendations
    const conferences = await dbAll(`
      SELECT * FROM conference_recommendations
      WHERE paper_id = ?
      ORDER BY match_percentage DESC
    `, [paperId]);

    // Prepare analysis results and enforce plagiarism display rules
    const responseAnalysis = analysisResults || {
      plagiarism_score: 0,
      grammar_score: 0,
      overall_result: 'Pending'
    };

    const plScore = responseAnalysis.plagiarism_score ? parseInt(responseAnalysis.plagiarism_score) : 0;
    if (plScore >= 30) {
      // If high plagiarism, force display of rejection and suppress conference recommendations
      responseAnalysis.acceptance_result = 'Rejected';
      // Clear conferences for this response
      // Provide empty array - frontend will show a message that no recommendations are available
      res.json({
        paper: {
          ...paper,
          // Ensure frontend-friendly fields are present and normalized
          title: paper.title || '',
          authors: paper.authors ? paper.authors.split(',') : [],
          page_count: paper.page_count || 0,
          file_name: paper.file_name || paper.fileName || '',
          // Provide both raw created_at and ISO upload_date for compatibility
          created_at: paper.created_at || new Date().toISOString(),
          upload_date: new Date(paper.created_at).toISOString(),
          analysis_date: new Date(paper.updated_at || paper.created_at).toISOString()
        },
        analysis_results: responseAnalysis,
        suggestions: suggestions.map(s => ({
          category: s.category,
          text: s.suggestion_text,
          severity: s.severity
        })),
        conferences: []
      });
      return;
    }

    res.json({
      paper: {
        ...paper,
        title: paper.title || '',
        authors: paper.authors ? paper.authors.split(',') : [],
        page_count: paper.page_count || 0,
        file_name: paper.file_name || paper.fileName || '',
        created_at: paper.created_at || new Date().toISOString(),
        upload_date: new Date(paper.created_at).toISOString(),
        analysis_date: new Date(paper.updated_at || paper.created_at).toISOString()
      },
      analysis_results: responseAnalysis,
      suggestions: suggestions.map(s => ({
        category: s.category,
        text: s.suggestion_text,
        severity: s.severity
      })),
      conferences: conferences
    });

  } catch (error) {
    console.error('Get analysis error:', error);
    res.status(500).json({
      error: 'Failed to load analysis',
      details: 'Please try again later'
    });
  }
});

// ======================
// DELETE PAPER
// ======================

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const paperId = req.params.id;

    const paper = await dbGet(
      'SELECT id, file_path FROM papers WHERE id = ? AND user_id = ?',
      [paperId, req.user.userId]
    );

    if (!paper) {
      return res.status(404).json({ 
        error: 'Paper not found',
        details: 'Paper not found or you do not have permission to delete it'
      });
    }

    // Delete the file from storage
    try {
      if (paper.file_path) {
        try {
          await fsPromises.access(paper.file_path);
          await fsPromises.unlink(paper.file_path);
        } catch (err) {
          // File doesn't exist, that's okay
        }
      }
    } catch (fileError) {
      console.warn('Could not delete paper file:', fileError);
    }

    // Delete the paper - CASCADE DELETE will handle related records
    await dbRun('DELETE FROM papers WHERE id = ?', [paperId]);

    res.json({ 
      message: 'Paper deleted successfully',
      details: 'Paper and all related data have been permanently deleted',
      deletedId: paperId
    });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ 
      error: 'Delete failed',
      details: 'Please try again later'
    });
  }
});

// ======================
// UPDATED CONFERENCE METADATA (2026/Upcoming)
// ======================

const CONFERENCE_METADATA = {
  'ICLR Suggestion Score': {
    name: 'ICLR',
    fullName: 'International Conference on Learning Representations',
    tier: 'A*',
    deadline: '2026-04-25',
    location: 'Vienna, Austria',
    description: 'Premier conference for deep learning representation research'
  },
  'NeurIPS Suggestion Score': {
    name: 'NeurIPS', 
    fullName: 'Annual Conference on Neural Information Processing Systems',
    tier: 'A*',
    deadline: '2026-05-17',
    location: 'Vancouver, Canada',
    description: 'Leading conference in neural networks and machine learning'
  },
  'ACL Suggestion Score': {
    name: 'ACL',
    fullName: 'Association for Computational Linguistics', 
    tier: 'A*',
    deadline: '2026-02-15',
    location: 'Bangkok, Thailand',
    description: 'Top conference for computational linguistics and NLP'
  },
  'ICML': {
    name: 'ICML',
    fullName: 'International Conference on Machine Learning',
    tier: 'A*',
    deadline: '2026-01-20',
    location: 'Vienna, Austria',
    description: 'Premier international machine learning conference'
  }
};

// ======================
// REAL ML SERVICE INTEGRATION WITH PLAGIARISM REJECTION LOGIC
// ======================

/**
 * Start comprehensive analysis using exact app.py service endpoints
 */
async function startComprehensiveAnalysis(paperId, researchPaperPath, referenceTopic) {
  try {
    console.log(`Starting comprehensive analysis for paper ${paperId}`);

    // Update status to analyzing
    await dbRun(
      'UPDATE papers SET status = ? WHERE id = ?',
      ['analyzing', paperId]
    );

    // 1. CALL PLAGIARISM CHECK SERVICE FIRST (critical check)
    let plagiarismResult;
    try {
      plagiarismResult = await callPlagiarismService(researchPaperPath, referenceTopic);
      console.log('Plagiarism check completed successfully');
    } catch (error) {
      console.error('Plagiarism service failed:', error);
      plagiarismResult = { success: false, plagiarism_result: 0 };
    }

    const plagiarismScore = plagiarismResult.success ? 
      Math.round(plagiarismResult.plagiarism_result || 0) : 0;

    // 2. CHECK PLAGIARISM REJECTION CONDITION
    if (plagiarismScore >= 30) {
      console.log(`Paper ${paperId} automatically rejected due to high plagiarism: ${plagiarismScore}%`);
      await savePlagiarismRejection(paperId, plagiarismScore);
      return;
    }

    // 3. CONTINUE WITH OTHER SERVICES IF PLAGIARISM IS ACCEPTABLE
    let gradingResult;
    try {
      gradingResult = await externalPaperGrading(researchPaperPath);
      if (!gradingResult || !gradingResult.success) {
        console.warn('Paper grading returned failure or invalid result:', gradingResult);
        gradingResult = gradingResult || { success: false };
      } else {
        console.log('Paper grading completed successfully');
      }
    } catch (error) {
      console.error('Paper grading service threw an error:', error);
      gradingResult = {
        success: false,
        prediction: 'Error',
        coherenceScore: 0,
        abstractScore: 0,
        abstractError: 0,
        introductionError: 0,
        methodologyError: 0,
        conclusionResultError: 0
      };
    }

    let grammarResult;
    try {
      grammarResult = await externalGrammar(researchPaperPath);
      if (!grammarResult || !grammarResult.success) {
        console.warn('Grammar check returned failure or invalid result:', grammarResult);
        grammarResult = grammarResult || { success: false, overall_score: 0, grammar_analysis: { grammar_score: 0 }, formatting_analysis: { formatting_score: 0 } };
      } else {
        console.log('Grammar check completed successfully');
      }
    } catch (error) {
      console.error('Grammar service threw an error:', error);
      grammarResult = {
        success: false,
        overall_score: 0,
        grammar_analysis: { grammar_score: 0 },
        formatting_analysis: { formatting_score: 0 }
      };
    }

    let conferenceResult;
    try {
      conferenceResult = await externalConference(researchPaperPath);
      if (!conferenceResult || !conferenceResult.success) {
        console.warn('Conference service returned failure or invalid result:', conferenceResult);
        conferenceResult = conferenceResult || { success: false, conference_scores: {} };
      } else {
        console.log('Conference recommendations completed successfully');
      }
    } catch (error) {
      console.error('Conference service threw an error:', error);
      conferenceResult = {
        success: false,
        conference_scores: {}
      };
    }

    // 4. Save all results to database
    await saveAllAnalysisResults(paperId, gradingResult, plagiarismResult, grammarResult, conferenceResult);

    // 5. Update paper status to analyzed
    await dbRun(
      'UPDATE papers SET status = ? WHERE id = ?',
      ['analyzed', paperId]
    );

    console.log(`Analysis completed for paper ${paperId}`);

  } catch (error) {
    console.error(`Comprehensive analysis failed for paper ${paperId}:`, error);
    
    // Update paper status to error
    await dbRun(
      'UPDATE papers SET status = ? WHERE id = ?',
      ['error', paperId]
    );
  }
}



/**
 * Call Paper Grading Service - /papergrade/predict/<filename>
 */
async function callPaperGradingService(filePath) {
  const maxRetries = 3;
  const perAttemptTimeout = 60000; // 60s per attempt
  const baseDelay = 1000;

  const fileName = path.basename(filePath);
  const gradingFilePath = path.join('backend', 'uploads', fileName);

  try {
    console.log('Preparing file for paper grading service...');
    await fsPromises.mkdir(path.dirname(gradingFilePath), { recursive: true });
    await fsPromises.copyFile(filePath, gradingFilePath);

    // Pre-flight health check to avoid socket hang-up when service is down
    const healthUrl = 'http://localhost:5001/health';
    const healthy = await isServiceHealthy(healthUrl).catch(() => false);
    if (!healthy) {
      console.warn('Paper grading service appears to be down (health check failed). Skipping call.');
      return { success: false, error: 'Service unavailable' };
    }

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), perAttemptTimeout);

      try {
        console.log(`Paper grading attempt ${attempt}/${maxRetries}...`);

        const response = await fetch(`http://localhost:5001/papergrade/predict/${encodeURIComponent(fileName)}`, {
          method: 'POST',
          headers: {
            'Connection': 'keep-alive',
            'Accept': 'application/json'
          },
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Paper grading failed: ${response.status} ${response.statusText}`);
        }

        const result = await response.json();
        console.log('Paper grading result:', result);
        return result;
      } catch (err) {
        clearTimeout(timeoutId);
        console.warn(`Paper grading attempt ${attempt} error:`, err.message || err);
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, baseDelay * Math.pow(2, attempt - 1)));
          continue;
        }
        return { success: false, error: err.message || 'Unknown error' };
      }
    }
  } finally {
    try {
      await fsPromises.unlink(gradingFilePath);
    } catch (unlinkErr) {
      // ignore
    }
  }
}


/**
 * Call Plagiarism Check Service - send research paper and reference topic string
 */
async function callPlagiarismService(researchPaperPath, referenceTopic) {
  try {
    console.log('Calling plagiarism service with reference topic...');
    const formData = new FormData();

    // Add main research paper
    const mainFileStream = fs.createReadStream(researchPaperPath);
    formData.append('main_paper', mainFileStream, path.basename(researchPaperPath));

    // Add reference topic string
    formData.append('topic', referenceTopic || '');

    const response = await fetch(`${FLASK_API_URL}/check-plagiarism`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error(`Plagiarism check failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Plagiarism result:', result);
    return result;

  } catch (error) {
    console.error('Plagiarism service error:', error);
    return {
      success: false,
      plagiarism_result: 0
    };
  }
}


/**
 * Save plagiarism rejection - paper automatically rejected due to high plagiarism
 */
async function savePlagiarismRejection(paperId, plagiarismScore) {
  // Format plagiarism score as integer
  const formattedScore = Math.round(plagiarismScore);
  
  // Save to analysis_results table with rejection
  let analysisId;
  try {
    const analysisResult = await dbRun(
      `INSERT INTO analysis_results (paper_id, plagiarism_score, grammar_score, overall_result, acceptance_result)
       VALUES (?, ?, ?, ?, ?)`,
      [paperId, formattedScore, 0, 'Rejected', 'Rejected']
    );
    analysisId = analysisResult.id;
  } catch (error) {
    console.error('Failed to save analysis results:', error);
    throw error;
  }

  // Save ONLY plagiarism suggestion (no other suggestions)
  await dbRun(
    `INSERT INTO analysis_suggestions (analysis_id, category, suggestion_text, severity)
     VALUES (?, ?, ?, ?)`,
    [analysisId, 'Plagiarism', `Paper automatically rejected due to high plagiarism similarity: ${plagiarismScore}%. This exceeds the acceptable threshold of 30%. Consider extensive rewriting and proper citation.`, 'critical']
  );

  // Save default conference recommendation (no conferences suggested)
  await dbRun(
    `INSERT INTO conference_recommendations 
     (paper_id, conference_name, conference_full_name, match_percentage, tier, deadline, location, description) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      paperId,
      'None',
      'No Conference Recommendations',
      0,
      'N/A',
      'N/A',
      'N/A',
      'No conference suggestions available due to high plagiarism score. Address plagiarism issues first.'
    ]
  );

  // Update paper status to analyzed (but rejected)
  await dbRun(
    'UPDATE papers SET status = ? WHERE id = ?',
    ['analyzed', paperId]
  );
}



// Grammar service is imported from grammarService.js

/**
 * Call Conference Recommendation Service - /conference-recommendation
 */
async function callConferenceService(filePath) {
  try {
    console.log('Calling conference service...');
    
    const formData = new FormData();
    const fileStream = fs.createReadStream(filePath);
    formData.append('paper', fileStream, path.basename(filePath));

    const response = await fetch('http://localhost:5003/conference/recommend', {
      method: 'POST',
      body: formData,
      timeout: 30000,
      keepalive: true,
      headers: {
        'Connection': 'keep-alive'
      }
    });

    if (!response.ok) {
      throw new Error(`Conference recommendation failed: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Conference result:', result);
    return result;

  } catch (error) {
    console.error('Conference service error:', error);
    return {
      success: false,
      conference_scores: {}
    };
  }
}

/**
 * Save all analysis results to database tables (only called if plagiarism < 30%)
 */
async function saveAllAnalysisResults(paperId, gradingResult, plagiarismResult, grammarResult, conferenceResult) {
  try {
    // Extract scores from results and format as integers
    const plagiarismScore = plagiarismResult.success ? 
      Math.round(plagiarismResult.plagiarism_result || 0) : 0;
    const grammarScore = grammarResult.success ?
      Math.round(grammarResult.overall_score || grammarResult.grammar_analysis?.grammar_score || 0) : 0;

    // Calculate overall result based on available services
    let overallResult = 'Pending Review';
    let statusDetails = [];

    // Track which services failed
    if (!gradingResult.success) statusDetails.push('Paper grading unavailable');
    if (!grammarResult.success) statusDetails.push('Grammar check unavailable');
    if (!conferenceResult.success) statusDetails.push('Conference recommendations unavailable');

    // Determine overall result from paper grading service first
    if (gradingResult.success) {
      // Use the explicit acceptance_result from grading service if available
      if (gradingResult.acceptance_result) {
        overallResult = gradingResult.acceptance_result;
      } else if (gradingResult.prediction === 'Rejected') {
        overallResult = 'Rejected';
      }
    } 
    
    // If no explicit rejection from grading, check grammar
    if (overallResult !== 'Rejected' && grammarResult.success) {
      if (grammarScore < 60) {
        overallResult = 'Rejected';
      } else if (grammarScore < 75) {
        overallResult = 'Major Revisions';
      } else {
        overallResult = 'Accepted';
      }
    }

      // Check if there's an existing result first
    const existingResult = await dbGet(
      'SELECT id FROM analysis_results WHERE paper_id = ?',
      [paperId]
    );

    let analysisResult;
    if (existingResult) {
      // Update existing result
      await dbRun(
        `UPDATE analysis_results 
         SET plagiarism_score = ?,
             grammar_score = ?,
             overall_result = ?,
             service_status = ?,
             acceptance_result = ?,
             analyzed_at = CURRENT_TIMESTAMP
         WHERE paper_id = ?`,
        [
          plagiarismScore,
          grammarScore,
          overallResult,
          statusDetails.length > 0 ? statusDetails.join('; ') : 'All services completed',
          gradingResult.success ? (gradingResult.acceptance_result || gradingResult.prediction || 'Pending') : 'Pending',
          paperId
        ]
      );
      analysisResult = { id: existingResult.id };
    } else {
      // Insert new result
      analysisResult = await dbRun(
        `INSERT INTO analysis_results 
         (paper_id, plagiarism_score, grammar_score, overall_result, service_status, acceptance_result)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          paperId,
          plagiarismScore,
          grammarScore,
          overallResult,
          statusDetails.length > 0 ? statusDetails.join('; ') : 'All services completed',
          gradingResult.success ? (gradingResult.acceptance_result || gradingResult.prediction || 'Pending') : 'Pending'
        ]
      );
    }

    // Save any available suggestions
    await saveAnalysisSuggestions(analysisResult.id, gradingResult, plagiarismResult, grammarResult);

    // Save any available conference recommendations
    await saveConferenceRecommendations(paperId, conferenceResult);

  } catch (error) {
    console.error('Error saving analysis results:', error);
      // Save minimal results in case of error
    await dbRun(
      `INSERT INTO analysis_results 
       (paper_id, grammar_score, overall_result, service_status)
       VALUES (?, ?, ?, ?)`,
      [
        paperId,
        0,
        'Error',
        'Error saving analysis results'
      ]
    );
  }
}


/**
 * Save analysis suggestions from ALL services with proper categories
 */
async function saveAnalysisSuggestions(analysisId, gradingResult, plagiarismResult, grammarResult) {
  const suggestions = [];

  // PLAGIARISM SUGGESTIONS (if any)
  const plagiarismScore = plagiarismResult.success ? 
    (plagiarismResult.plagiarism_result || 0) : 0;
  if (plagiarismScore >= 30) {
    suggestions.push({
      category: 'Plagiarism',
      suggestion_text: `Paper automatically rejected due to high plagiarism similarity: ${Math.round(plagiarismScore)}%. This exceeds the acceptable threshold of 30%. Consider extensive rewriting and proper citation.`,
      severity: 'critical'
    });
  }

  // 2. GRAMMAR & FORMATTING SUGGESTIONS (from comprehensive grammar check)
  const grammarScore = grammarResult.success ?
    (grammarResult.overall_score || grammarResult.grammar_analysis?.grammar_score || 0) : 0;
  
  if (grammarScore > 0) {
    suggestions.push({
      category: 'Grammar',
      suggestion_text: `Grammar and writing quality score: ${grammarScore}%. ${grammarScore < 75 ? 'Review grammar, spelling, and sentence structure for better readability.' : 'Good writing quality with minor improvements needed.'}`,
      severity: grammarScore < 60 ? 'high' : grammarScore < 75 ? 'medium' : 'low'
    });

    // Formatting suggestions from comprehensive check
    if (grammarResult.formatting_analysis) {
      const formatting = grammarResult.formatting_analysis;
      if (formatting.formatting_issues && formatting.formatting_issues.length > 0) {
        suggestions.push({
          category: 'Formatting',
          suggestion_text: `Formatting issues: ${formatting.formatting_issues.join(', ')}. Consider improving paper structure and formatting.`,
          severity: 'medium'
        });
      }
    }
  }

  // 3. PAPER STRUCTURE SUGGESTIONS (from paper grading service)
  if (gradingResult.success) {
    // Overall prediction
      if (gradingResult.prediction === 'Rejected') {
      suggestions.push({
        category: 'Structure',
        suggestion_text: 'Paper structure needs significant improvement. Review overall organization and coherence.',
        severity: 'high'
      });
    }

    // Section-specific suggestions using thresholds from paper grading
    const thresholds = {
      abstract: 0.00392831,
      introduction: 0.00647630, 
      methodology: 0.00465493,
      conclusion: 0.00392594
    };

    // Abstract suggestions
    if (gradingResult.abstractError > thresholds.abstract) {
      suggestions.push({
        category: 'abstract',
        suggestion_text: 'Abstract could be more concise and impactful. Include specific quantitative results and clear objectives.',
        severity: gradingResult.abstractError > thresholds.abstract * 1.5 ? 'high' : 'medium'
      });
    }

    // Introduction suggestions
    if (gradingResult.introductionError > thresholds.introduction) {
      suggestions.push({
        category: 'introduction',
        suggestion_text: 'Improve introduction with better context, problem statement, and literature review. Clearly state research gap.',
        severity: gradingResult.introductionError > thresholds.introduction * 1.5 ? 'high' : 'medium'
      });
    }

    // Methodology suggestions
    if (gradingResult.methodologyError > thresholds.methodology) {
      suggestions.push({
        category: 'methodology',
        suggestion_text: 'Methodology section needs clearer explanation of methods, experiments, and reproducibility details.',
        severity: gradingResult.methodologyError > thresholds.methodology * 1.5 ? 'high' : 'medium'
      });
    }

    // Conclusion suggestions
    if (gradingResult.conclusionResultError > thresholds.conclusion) {
      suggestions.push({
        category: 'conclusion',
        suggestion_text: 'Strengthen conclusion with specific findings, limitations, and future work suggestions.',
        severity: gradingResult.conclusionResultError > thresholds.conclusion * 1.5 ? 'high' : 'medium'
      });
    }

    // Coherence score suggestion
    if (gradingResult.coherenceScore < 0.5) {
      suggestions.push({
        category: 'coherence',
        suggestion_text: 'Improve overall paper coherence and flow between sections. Ensure logical progression of ideas.',
        severity: 'medium'
      });
    }
  }



  // Save suggestions from ALL services
  for (const suggestion of suggestions) {
    await dbRun(
      `INSERT INTO analysis_suggestions (analysis_id, category, suggestion_text, severity)
       VALUES (?, ?, ?, ?)`,
      [analysisId, suggestion.category, suggestion.suggestion_text, suggestion.severity]
    );
  }
}

/**
 * Save conference recommendations to database with real metadata
 */
async function saveConferenceRecommendations(paperId, conferenceResult) {
  try {
    let hasValidConferences = false;

    if (conferenceResult.success && conferenceResult.conference_scores) {
      const conferenceScores = conferenceResult.conference_scores;
      
      // Convert scores to percentages (0-100) for display and save valid conferences
      for (const [scoreKey, matchScore] of Object.entries(conferenceScores)) {
        const conferenceMeta = CONFERENCE_METADATA[scoreKey];
        
        if (conferenceMeta && matchScore > 0) {
          const matchPercentage = Math.min(100, Math.max(0, matchScore * 100)); // Convert to percentage
          
          await dbRun(
            `INSERT INTO conference_recommendations 
             (paper_id, conference_name, conference_full_name, match_percentage, tier, deadline, location, description) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              paperId,
              conferenceMeta.name,
              conferenceMeta.fullName,
              parseFloat(matchPercentage.toFixed(1)),
              conferenceMeta.tier,
              conferenceMeta.deadline,
              conferenceMeta.location,
              conferenceMeta.description
            ]
          );
          hasValidConferences = true;
        }
      }
    }

    // If service failed or no recommendations found
    if (!hasValidConferences) {
      await dbRun(
        `INSERT INTO conference_recommendations 
         (paper_id, conference_name, conference_full_name, match_percentage, tier, deadline, location, description) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          paperId,
          'Service Unavailable',
          'Conference Recommendations Temporarily Unavailable',
          0,
          'N/A',
          'N/A',
          'N/A',
          conferenceResult.success ? 
            'No matching conferences found. Try improving paper quality and relevance.' :
            'Conference recommendation service is currently unavailable. Please check back later for recommendations.'
        ]
      );
    }
  } catch (error) {
    console.error('Error saving conference recommendations:', error);
    // Save error state
    await dbRun(
      `INSERT INTO conference_recommendations 
       (paper_id, conference_name, conference_full_name, match_percentage, tier, deadline, location, description) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paperId,
        'Error',
        'Error Retrieving Recommendations',
        0,
        'N/A',
        'N/A',
        'N/A',
        'An error occurred while processing conference recommendations. Please try again later.'
      ]
    );
  }
}

export default router;