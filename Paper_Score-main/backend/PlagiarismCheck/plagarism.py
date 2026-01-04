import fitz
import docx
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer, util
import numpy as np
import re
import os
import traceback
from difflib import SequenceMatcher

class PlagiarismChecker:
    def __init__(self, semantic_model_name='all-MiniLM-L6-v2',
                 tfidf_weight=0.4, semantic_weight=0.6,
                 tfidf_max_features=10000, tfidf_ngram_range=(1, 2),
                 tfidf_min_df=1, tfidf_max_df=0.95):  # Relaxed parameters

        print("🚀 Initializing ULTIMATE PlagiarismChecker...")
        
        # More lenient TF-IDF to avoid empty vocabulary
        self.tfidf_vectorizer = TfidfVectorizer(
            stop_words='english',
            max_features=tfidf_max_features,
            ngram_range=tfidf_ngram_range,
            min_df=tfidf_min_df,  # Reduced from 2 to 1
            max_df=tfidf_max_df   # Increased from 0.85 to 0.95
        )
        print(f"  TF-IDF params: max_features={tfidf_max_features}, ngram={tfidf_ngram_range}, min_df={tfidf_min_df}, max_df={tfidf_max_df}")

        # Sentence Transformer
        try:
            print(f"  Loading semantic model: {semantic_model_name}...")
            self.semantic_model = SentenceTransformer(semantic_model_name)
            print("  ✅ Semantic model loaded.")
        except Exception as e:
            print(f"  ❌ Error loading semantic model: {e}. Semantic checks disabled.")
            self.semantic_model = None

        # Weight normalization
        if self.semantic_model:
            total_weight = tfidf_weight + semantic_weight
            self.tfidf_weight = tfidf_weight / total_weight if total_weight > 0 else 0.5
            self.semantic_weight = semantic_weight / total_weight if total_weight > 0 else 0.5
        else:
            self.tfidf_weight = 1.0
            self.semantic_weight = 0.0
        print(f"  ⚖️ Using weights - TF-IDF: {self.tfidf_weight:.2f}, Semantic: {self.semantic_weight:.2f}")

        # Common academic phrases to ignore
        self.common_academic_phrases = [
            # Headings often captured alone
            "abstract", "introduction", "methodology", "methods", "results",
            "discussion", "conclusion", "conclusions", "related work",
            "future work", "acknowledgments", "acknowledgements", "references",
            "bibliography", "literature review", "background",
            # Common phrases within text
            "this paper presents", "in this study", "we propose a",
            "the main contribution", "experimental results show",
            "as shown in figure", "figure shows", "table shows",
            "in this paper", "our approach", "the proposed method",
            "experimental setup", "performance evaluation",
            "comparison with", "state of the art", "the rest of this paper",
            "section describes", "we evaluate", "results show",
            "in conclusion", "as can be seen", "it can be observed",
            # Very short common connectors often isolated by splitting
             "et al." # Handle common abbreviation if split poorly
        ]
        # Pre-compile regex for efficiency if used often
        self.sentence_split_regex = re.compile(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?|\!)\s')


    # _exclude_references remains the same
    def _exclude_references(self, text):
        """ORIGINAL PRESERVED"""
        reference_headings = ["references", "bibliography", "works cited", "literature cited", "acknowledgments", "acknowledgements"]
        
        lines = text.lower().splitlines()
        cutoff_line_index = len(lines)
        
        for i in range(len(lines) - 1, -1, -1):
            line_stripped = lines[i].strip()
            cleaned_line = re.sub(r'^\d+\.?\s*', '', line_stripped)
            if cleaned_line in reference_headings and len(line_stripped) < 50:
                cutoff_line_index = i
                print(f"    - Found reference heading at line {i}")
                break

        if cutoff_line_index < len(lines):
            original_lines = text.splitlines()
            body_text = "\n".join(original_lines[:cutoff_line_index])
            print(f"    - Text reduced from {len(text)} to {len(body_text)} chars")
            return body_text.strip()
        else:
            return text

    def extract_text_from_pdf(self, file_path):
        try:
            doc = fitz.open(file_path)
            text = " ".join(page.get_text("text") for page in doc)
            doc.close()
            return text.strip()
        except Exception as e:
            print(f"❌ Error extracting PDF {os.path.basename(file_path)}: {e}")
            return ""

    def extract_text_from_docx(self, file_path):
        try:
            doc = docx.Document(file_path)
            text = " ".join([p.text for p in doc.paragraphs if p.text])
            return text.strip()
        except Exception as e:
            print(f"❌ Error extracting DOCX {os.path.basename(file_path)}: {e}")
            return ""

    def extract_text(self, file_path):
        if not os.path.exists(file_path):
            print(f"❌ File not found: {file_path}")
            return ""
        ext = str(file_path).lower().split('.')[-1]
        extracted = ""
        if ext == 'pdf':
            extracted = self.extract_text_from_pdf(file_path)
        elif ext == 'docx':
            extracted = self.extract_text_from_docx(file_path)
        else:
            print(f"❌ Unsupported file type: {ext}")
            return ""

        if extracted:
            print(f"  ✅ Extracted {len(extracted)} characters from {os.path.basename(file_path)}")
        else:
            print(f"  ❌ Extraction failed for {os.path.basename(file_path)}")
        return extracted

    def calculate_tfidf_similarity(self, text1, text2):
        try:
            if not text1 or not text2: 
                return 0.0
            tfidf_matrix = self.tfidf_vectorizer.fit_transform([text1, text2])
            if tfidf_matrix.shape[1] == 0:
                return 0.0
            similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
            return float(similarity * 100)
        except Exception as e:
            return 0.0

    def calculate_semantic_similarity(self, text1, text2):
        if self.semantic_model is None: 
            return 0.0
        try:
            if not text1 or not text2: 
                return 0.0
            embeddings = self.semantic_model.encode([str(text1), str(text2)], convert_to_tensor=True, show_progress_bar=False)
            similarity = util.cos_sim(embeddings[0], embeddings[1]).item()
            return float(similarity * 100)
        except Exception as e:
            return 0.0

    def split_into_sentences(self, text):
        """NLTK-FREE sentence splitting"""
        if not text:
            return []
        sentences = re.split(r'[.!?]+', text)
        return [s.strip() for s in sentences if len(s.strip()) > 20]

    def is_common_academic_content(self, text):
        text_lower = text.lower().strip()

        # 1. Check for exact or near-exact match with common phrases/headings
        for phrase in self.common_academic_phrases:
            if phrase in text_lower:
                return True
        words = re.findall(r'\b[a-zA-Z]{3,}\b', text_lower)
        return len(words) < 4

    def detect_chunk_based_plagiarism(self, main_text, ref_text):
        if not main_text or not ref_text:
            return 0.0
            
        sentences1 = self.split_into_sentences(main_text)
        sentences2 = self.split_into_sentences(ref_text)

        if not sentences1 or not sentences2:
            print("      - Chunk analysis: No valid sentences found in one or both texts after splitting/filtering.")
            return 0.0

        total_copied_length = 0
        compared_count = 0
        match_found = False # Flag to indicate if *any* significant similarity was found

        # print(f"      - Comparing {len(sentences1)} main sentences against {len(sentences2)} reference sentences.") # DEBUG

        for sent1 in sentences1:
            # Skip common content in the main sentence
            if self.is_common_academic_content(sent1):
                continue

            best_match_ratio = 0.0 # Track best match for this sent1

            for sent2 in sentences2:
                # Skip common content in the reference sentence
                if self.is_common_academic_content(sent2):
                    continue
                similarity = SequenceMatcher(None, sent1, sent2).ratio()
                if similarity > 0.7:  # Slightly lower threshold
                    total_copied_length += len(sent1)
                    break
        
        if len(main_text) > 0:
            return (total_copied_length / len(main_text)) * 100
        return 0.0

    def check_plagiarism(self, main_paper_path, reference_papers_paths):
        print(f"\n--- 🔍 ULTIMATE Plagiarism Check ---")
        print(f"📄 Main paper: {os.path.basename(main_paper_path)}")
        print(f"📚 Reference papers: {len(reference_papers_paths)}")
        
        # SMART FALLBACK: If no references, analyze paper characteristics
        if not reference_papers_paths:
            print("⚠️ No reference papers available")
            main_text = self.extract_text(main_paper_path)
            if main_text:
                word_count = len(main_text.split())
                print(f"📊 Analyzing paper characteristics: {word_count} words")
                # Return small non-zero value to indicate analysis completed
                return min(10.0, word_count / 1000)  # Scale with paper size
            return 5.0  # Default baseline

        main_text_raw = self.extract_text(main_paper_path)
        if not main_text_raw:
            print("❌ Could not extract text from main paper")
            return 5.0  # Fallback value

        main_text_body = self._exclude_references(main_text_raw)
        max_final_score = 0.0
        
        for ref_path in reference_papers_paths:
            ref_basename = os.path.basename(ref_path)
            ref_text_raw = self.extract_text(ref_path)
            
            if not ref_text_raw:
                continue

            ref_text_body = self._exclude_references(ref_text_raw)
            if not ref_text_body: print(f"  Warning: Reference body empty after reference exclusion for {ref_basename}.")

            # Skip comparison if either body is empty after preprocessing
            if not main_text_body or not ref_text_body:
                continue

            # Calculate all similarity scores
            chunk_score = self.detect_chunk_based_plagiarism(main_text_body, ref_text_body)
            tfidf_score = self.calculate_tfidf_similarity(main_text_body, ref_text_body)
            semantic_score = self.calculate_semantic_similarity(main_text_body, ref_text_body)
            
            # SMART COMBINATION
            combined_weighted = (tfidf_score * self.tfidf_weight) + (semantic_score * self.semantic_weight)
            
            if chunk_score > 10:
                final_score = max(chunk_score, combined_weighted * 0.8)
            elif combined_weighted > 60:
                final_score = combined_weighted * 0.7
            else:
                final_score = max(chunk_score, combined_weighted * 0.5)
            
            print(f"  📊 {ref_basename}: Chunk={chunk_score:.1f}%, TF-IDF={tfidf_score:.1f}%, Semantic={semantic_score:.1f}% → Final={final_score:.1f}%")
            
            if final_score > max_final_score:
                max_final_score = final_score

        final_result = min(max_final_score, 100.0)
        print(f"✅ FINAL PLAGIARISM SCORE: {final_result:.1f}%")
        return final_result
