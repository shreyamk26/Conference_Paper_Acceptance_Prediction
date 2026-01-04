import google.generativeai as genai
import PyPDF2
import docx
import os
import json
import re
import time

class GrammarChecker:
    def __init__(self, api_key):
        genai.configure(api_key=api_key)
        
        # Try different model naming patterns
        try:
            self.model = genai.GenerativeModel('gemini-2.5-flash')
            print("✅ Using model: gemini-2.5-flash")
        except:
            try:
                self.model = genai.GenerativeModel('models/gemini-pro')
                print("✅ Using model: models/gemini-pro")
            except Exception as e:
                print(f"❌ Model error: {e}")
                raise Exception("No working Gemini model found")
    
    def extract_text_from_pdf(self, file_path):
        try:
            text = ""
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                for page in pdf_reader.pages:
                    text += page.extract_text() + " "
            return text.strip()
        except Exception as e:
            print(f"Error extracting PDF: {e}")
            return ""
    
    def extract_text_from_docx(self, file_path):
        try:
            doc = docx.Document(file_path)
            text = " ".join([paragraph.text for paragraph in doc.paragraphs])
            return text.strip()
        except Exception as e:
            print(f"Error extracting DOCX: {e}")
            return ""
    
    def extract_text(self, file_path):
        ext = file_path.lower().split('.')[-1]
        
        if ext == 'pdf':
            return self.extract_text_from_pdf(file_path)
        elif ext == 'docx':
            return self.extract_text_from_docx(file_path)
        else:
            print(f"Unsupported file type: {ext}")
            return ""
    
    def clean_json_response(self, text):
        """Clean and fix JSON response from Gemini"""
        # Remove markdown code blocks
        text = re.sub(r'```json\s*', '', text)
        text = re.sub(r'```\s*', '', text)
        
        # Remove any non-printable characters
        text = ''.join(char for char in text if char.isprintable() or char in '\n\r\t')
        
        # Fix common JSON issues
        text = text.replace('\\n', ' ')  # Remove escaped newlines
        text = text.replace('\\"', '"')  # Fix escaped quotes
        
        return text.strip()
    
    def check_with_retry(self, prompt, max_retries=1):
        """Generic retry wrapper for model calls"""
        last_error = None
        for attempt in range(max_retries):
            try:
                response = self.model.generate_content(prompt)
                result_text = response.text
                cleaned_text = self.clean_json_response(result_text)
                return json.loads(cleaned_text)
            except Exception as e:
                last_error = e
                if attempt < max_retries - 1:  # Don't sleep on last attempt
                    print(f"Attempt {attempt + 1} failed, retrying...")
                    time.sleep(1)  # Wait 1 second between retries
        
        print(f"All {max_retries} attempts failed: {last_error}")
        return None
    
    def check_grammar(self, text):
        """Check grammar and spelling"""
        try:
            text = text[:8000]  # Limit text length
            
            prompt = """Analyze this text for grammar and spelling errors. Return ONLY valid JSON:

{
    "grammar_score": 85,
    "spelling_errors_count": 2,
    "grammar_errors_count": 3
}

Text: """ + text

            result = self.check_with_retry(prompt)
            if result:
                return result
            return {"grammar_score": 70, "spelling_errors_count": 0, "grammar_errors_count": 0}
            
        except Exception as e:
            print(f"Grammar check failed: {e}")
            return {"grammar_score": 70, "spelling_errors_count": 0, "grammar_errors_count": 0}
    
    def check_formatting(self, text):
        """Check academic paper formatting"""
        try:
            text = text[:10000]
            
            prompt = """Analyze this academic paper for formatting and structure. Return ONLY valid JSON:

{
    "formatting_score": 85,
    "has_abstract": true,
    "has_conclusion": true,
    "section_headings_found": ["Abstract", "Introduction"],
    "missing_sections": ["References"]
}

Paper text: """ + text

            result = self.check_with_retry(prompt)
            if result:
                return result
            return {"formatting_score": 70, "has_abstract": True, "has_conclusion": True}
            
        except Exception as e:
            print(f"Formatting check failed: {e}")
            return {"formatting_score": 70, "has_abstract": True, "has_conclusion": True}
    
    def check_paper_comprehensive(self, file_path):
        """Comprehensive check: Grammar + Formatting = Overall Score"""
        print(f"📄 Extracting text from {file_path}...")
        text = self.extract_text(file_path)
        
        if not text:
            raise Exception("Could not extract text from file")
        
        print(f"📝 Extracted {len(text)} characters")
        print("🔍 Running comprehensive analysis...")
        
        # Run both checks
        grammar_result = self.check_grammar(text)
        formatting_result = self.check_formatting(text)
        
        # Calculate overall score (weighted average)
        grammar_score = grammar_result.get('grammar_score', 70)
        formatting_score = formatting_result.get('formatting_score', 70)
        overall_score = round((grammar_score * 0.7) + (formatting_score * 0.3), 1)
        
        print(f"🎯 Grammar: {grammar_score}, Formatting: {formatting_score}, Overall: {overall_score}")
        
        # Return full result with all scores
        return {
            "success": True,
            "overall_score": overall_score,
            "grammar_analysis": grammar_result,
            "formatting_analysis": formatting_result
        }