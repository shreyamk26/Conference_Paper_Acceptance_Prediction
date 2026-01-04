import fetch from 'node-fetch';
import path from 'path';
import fs from 'fs';
import { promises as fsPromises } from 'fs';

/**
 * Call Paper Grading Service with improved error handling and retries
 */
export async function callPaperGradingService(filePath) {
  const maxRetries = 3;
  const maxTimeout = 90000; // 90 seconds total timeout
  const baseDelay = 1000; // 1 second base delay between retries
  
  let fileName = path.basename(filePath);
  let gradingFilePath = path.join('backend', 'uploads', fileName);
  
  try {
    console.log('Setting up paper grading service...');
    
    // Ensure directory exists and copy file
    await fsPromises.mkdir(path.dirname(gradingFilePath), { recursive: true });
    await fsPromises.copyFile(filePath, gradingFilePath);
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      let controller;
      let timeoutId;
      
      try {
        console.log(`Paper grading attempt ${attempt}/${maxRetries}...`);
        
        // Create abort controller for this attempt
        controller = new AbortController();
        timeoutId = setTimeout(() => controller.abort(), maxTimeout / maxRetries);
        
        const response = await fetch(`http://localhost:5001/papergrade/predict/${encodeURIComponent(fileName)}`, {
          method: 'POST',
          headers: {
            'Connection': 'keep-alive',
            'Keep-Alive': 'timeout=90',
            'Accept': 'application/json'
          },
          signal: controller.signal
        });

        // Clear timeout since request completed
        if (timeoutId) clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Paper grading failed: ${response.status} ${response.statusText}`);
        }

        const result = await response.json();
        console.log('Paper grading succeeded:', result);
        return { success: true, ...result };

      } catch (error) {
        // Clean up timeout if it exists
        if (timeoutId) clearTimeout(timeoutId);
        
        if (attempt === maxRetries) {
          throw error; // Re-throw on last attempt
        }
        console.warn(`Paper grading attempt ${attempt} failed:`, error);
        // Exponential backoff for retries
        await new Promise(resolve => setTimeout(resolve, baseDelay * Math.pow(2, attempt - 1)));
      }
    }
  } catch (error) {
    console.error('Paper grading service failed all retries:', error);
    return {
      success: false,
      prediction: 'Error',
      coherenceScore: 0,
      abstractScore: 0,
      abstractError: 0,
      introductionError: 0,
      methodologyError: 0,
      conclusionResultError: 0
    };
  } finally {
    // Always try to clean up the temp file
    try {
      await fsPromises.unlink(gradingFilePath);
    } catch (err) {
      console.warn('Could not cleanup grading file:', err);
    }
  }
}