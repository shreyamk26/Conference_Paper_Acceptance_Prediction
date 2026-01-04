import fetch from 'node-fetch';
import path from 'path';
import FormData from 'form-data';
import fs from 'fs';

/**
 * Call Conference Recommendation Service with improved error handling
 */
export async function callConferenceService(filePath) {
  const maxRetries = 3;
  const timeout = 30000;
  const baseDelay = 1000;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    let controller;
    let timeoutId;
    
    try {
      console.log(`Calling conference service (attempt ${attempt}/${maxRetries})...`);
      
      const formData = new FormData();
      const fileStream = fs.createReadStream(filePath);
      formData.append('paper', fileStream, path.basename(filePath));

      // Create abort controller for this attempt
      controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch('http://localhost:5001/conference-recommendation', {
        method: 'POST',
        body: formData,
        headers: {
          'Connection': 'keep-alive',
          'Keep-Alive': 'timeout=30',
          'Accept': 'application/json'
        },
        signal: controller.signal
      });

      // Clear timeout since request completed
      if (timeoutId) clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Conference recommendation failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('Conference recommendation succeeded:', result);
      return { success: true, ...result };

    } catch (error) {
      // Clean up timeout if it exists
      if (timeoutId) clearTimeout(timeoutId);
      
      console.error(`Conference service error (attempt ${attempt}/${maxRetries}):`, error);
      
      if (attempt === maxRetries) {
        return {
          success: false,
          conference_scores: {},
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
    conference_scores: {},
    error: 'All retry attempts failed'
  };
}