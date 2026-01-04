import express from 'express';
import { db, dbGet, dbAll } from '../database/db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// ======================
// GET DETAILED ANALYSIS FOR SPECIFIC PAPER
// ======================

router.get('/:paperId', authenticateToken, async (req, res) => {
  try {
    const paperId = req.params.paperId;

    // Verify paper belongs to user and get complete analysis
    const query = `
      SELECT 
        p.id as paper_id,
        p.title,
        p.page_count,
        p.created_at as upload_date,
        p.file_name,
        p.file_path,
        p.status,
        GROUP_CONCAT(pa.author_name) as authors,
        ar.grammar_score,
        ar.overall_result,
        ar.analyzed_at,
        ar.id as analysis_id
      FROM papers p
      LEFT JOIN paper_authors pa ON p.id = pa.paper_id
      LEFT JOIN analysis_results ar ON p.id = ar.paper_id
      WHERE p.id = ? AND p.user_id = ?
      GROUP BY p.id
    `;

    const result = await dbGet(query, [paperId, req.user.userId]);

    if (!result) {
      return res.status(404).json({ 
        error: 'Paper not found',
        details: 'The requested paper was not found or you do not have access to it'
      });
    }

    // Get all suggestions for this analysis
    const suggestions = await dbAll(
      `SELECT category, suggestion_text, severity 
       FROM analysis_suggestions 
       WHERE analysis_id = ? 
       ORDER BY 
         CASE severity 
           WHEN 'critical' THEN 1
           WHEN 'high' THEN 2
           WHEN 'medium' THEN 3
           WHEN 'low' THEN 4
         END`,
      [result.analysis_id]
    );

    // Get conference recommendations
    const conferences = await dbAll(
      `SELECT conference_name, conference_full_name, match_percentage, tier, deadline, location, description
       FROM conference_recommendations 
       WHERE paper_id = ? 
       ORDER BY match_percentage DESC`,
      [paperId]
    );

    // Format dates for better display
    const formatDate = (dateString) => {
      if (!dateString || dateString === 'N/A') return 'N/A';
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    };

    // Prepare response matching frontend structure
    const response = {
      paper: {
        id: result.paper_id,
        title: result.title,
        authors: result.authors ? result.authors.split(',') : [],
        page_count: result.page_count,
        file_name: result.file_name,
        file_path: result.file_path, // For "View Paper PDF" functionality
        upload_date: formatDate(result.upload_date),
        analysis_date: formatDate(result.analyzed_at)
      },
      analysis_results: {
        grammar_score: result.grammar_score || 0,
        acceptance_result: result.overall_result || 'Pending'
      },
      suggestions: suggestions.map(suggestion => ({
        category: suggestion.category,
        text: suggestion.suggestion_text,
        severity: suggestion.severity
      })).filter(suggestion => 
        // Only include abstract, introduction, methodology, conclusion (exclude plagiarism)
        ['abstract', 'introduction', 'methodology', 'conclusion'].includes(suggestion.category)
      ),
      conferences: conferences
        .filter(conf => conf.conference_name !== 'None' && conf.match_percentage > 0)
        .map(conf => ({
          name: conf.conference_name,
          full_name: conf.conference_full_name,
          match_percentage: parseFloat(conf.match_percentage || 0),
          tier: conf.tier,
          deadline: formatDate(conf.deadline),
          location: conf.location,
          description: conf.description
        }))
    };

    // If paper is still analyzing, add status info
    if (result.status === 'analyzing') {
      response.analysis_status = 'analyzing';
      response.message = 'Paper analysis is in progress. Please check back later.';
    }

    // If analysis failed, add error info
    if (result.status === 'error') {
      response.analysis_status = 'error';
      response.message = 'Analysis failed to complete. Please try uploading the paper again.';
    }

    res.json(response);

  } catch (error) {
    console.error('Analytics fetch error:', error);
    res.status(500).json({ 
      error: 'Failed to load analysis',
      details: 'Please try again later'
    });
  }
});

// ======================
// GET ALL PAPERS FOR DASHBOARD
// ======================

router.get('/', authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT 
        p.id,
        p.title,
        p.created_at,
        p.status,
        p.page_count,
        p.file_name,
        GROUP_CONCAT(pa.author_name) as authors,
        ar.grammar_score,
        ar.overall_result
      FROM papers p
      LEFT JOIN paper_authors pa ON p.id = pa.paper_id
      LEFT JOIN analysis_results ar ON p.id = ar.paper_id
      WHERE p.user_id = ?
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `;

    const results = await dbAll(query, [req.user.userId]);

    // Format authors as arrays and format dates
    const formattedResults = results.map(item => ({
      id: item.id,
      title: item.title,
      authors: item.authors ? item.authors.split(',') : [],
      page_count: item.page_count,
      file_name: item.file_name,
      created_at: new Date(item.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
      status: item.status || 'uploaded',
      grammar_score: item.grammar_score ? parseFloat(item.grammar_score) : null,
      overall_result: item.overall_result || 'Pending'
    }));

    res.json(formattedResults);

  } catch (error) {
    console.error('Dashboard data fetch error:', error);
    res.status(500).json({ 
      error: 'Failed to load dashboard data',
      details: 'Please try again later'
    });
  }
});

// ======================
// GET PAPER FILE CONTENT FOR VIEWING
// ======================

router.get('/:paperId/file', authenticateToken, async (req, res) => {
  try {
    const paperId = req.params.paperId;

    // Verify paper belongs to user and get file path
    const paper = await dbGet(
      `SELECT p.file_path, p.file_name 
       FROM papers p 
       WHERE p.id = ? AND p.user_id = ?`,
      [paperId, req.user.userId]
    );

    if (!paper) {
      return res.status(404).json({ 
        error: 'Paper not found',
        details: 'The requested paper was not found or you do not have access to it'
      });
    }

    if (!paper.file_path) {
      return res.status(404).json({ 
        error: 'File not found',
        details: 'The PDF file for this paper is not available'
      });
    }

    // Send the PDF file
    res.sendFile(paper.file_path, { 
      root: '.',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${paper.file_name}"`
      }
    }, (err) => {
      if (err) {
        console.error('File send error:', err);
        res.status(500).json({ 
          error: 'Failed to load PDF file',
          details: 'The paper file could not be retrieved'
        });
      }
    });

  } catch (error) {
    console.error('File fetch error:', error);
    res.status(500).json({ 
      error: 'Failed to load paper file',
      details: 'Please try again later'
    });
  }
});

export default router;