import fetch from 'node-fetch';
import path from 'path';
import FormData from 'form-data';
import fs from 'fs';

/**
 * Call Grammar Check Service with minimal error handling
 */
export async function callGrammarService(filePath) {
  const maxRetries = 1; // Only try once
  const timeout = 120000; // 45 seconds
  const baseDelay = 1000; // 1 second base delay
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    let controller;
    let timeoutId;
    let formData;
    let fileStream;
    
    try {
      console.log(`Calling grammar service (attempt ${attempt}/${maxRetries})...`);
      
      // Create new FormData and file stream for each attempt
      formData = new FormData();
      fileStream = fs.createReadStream(filePath);
      formData.append('paper', fileStream, path.basename(filePath));

      // Create abort controller for this attempt
      controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch('http://localhost:5001/check-comprehensive', {
        method: 'POST',
        body: formData,
        headers: {
          'Connection': 'keep-alive',
          'Keep-Alive': 'timeout=45',
          'Accept': 'application/json'
        },
        signal: controller.signal
      });

      // Clear timeout since request completed
      if (timeoutId) clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Grammar check failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      
      // Validate result structure
      if (!result || typeof result.overall_score !== 'number') {
        throw new Error('Invalid grammar check response format');
      }

      console.log('Grammar check succeeded:', {
        overall_score: result.overall_score,
        has_grammar_analysis: !!result.grammar_analysis,
        has_formatting_analysis: !!result.formatting_analysis
      });

      return {
        success: true,
        overall_score: result.overall_score,
        grammar_analysis: result.grammar_analysis || { grammar_score: 0 },
        formatting_analysis: result.formatting_analysis || { formatting_score: 0 },
        formatting_issues: result.formatting_analysis?.formatting_issues || []
      };

    } catch (error) {
      // Clean up timeout if it exists
      if (timeoutId) clearTimeout(timeoutId);
      
      // Clean up file stream
      if (fileStream) fileStream.destroy();
      
      console.error(`Grammar service error (attempt ${attempt}/${maxRetries}):`, error);
      
      if (attempt === maxRetries) {
        console.error('Grammar service failed all retry attempts');
        return {
          success: false,
          overall_score: 0,
          grammar_analysis: { grammar_score: 0 },
          formatting_analysis: { formatting_score: 0 },
          error: error.message
        };
      }
      
      // Exponential backoff between retries
      await new Promise(resolve => setTimeout(resolve, baseDelay * Math.pow(2, attempt - 1)));
    }
  }
  
  // If we get here, all retries failed
  return {
    success: false,
    overall_score: 0,
    grammar_analysis: { grammar_score: 0 },
    formatting_analysis: { formatting_score: 0 },
    error: 'All retry attempts failed'
  };
}