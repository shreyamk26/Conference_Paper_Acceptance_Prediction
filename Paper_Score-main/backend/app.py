from flask import Flask, request, jsonify
from flask_cors import CORS
from PaperGrading.autoencoder import model_predict
from PaperGrading.extractor import process_files
import numpy as np
import os
import uuid
from werkzeug.utils import secure_filename
from ConfRecommender.ConfRecommend import ConfRecommender
from GrammarCheck.grammarchecker import GrammarChecker
from PlagiarismCheck.plagarism import PlagiarismChecker
from PlagiarismCheck.downloader import search_and_download_semantic_scholar
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Configure CORS with proper settings
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:3000", "http://127.0.0.1:3000"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"],
        "supports_credentials": True,
        "max_age": 600  # Cache preflight requests for 10 minutes
    }
})

# Initialize the classes
checker = PlagiarismChecker()
conf_recommender = ConfRecommender()
grammar_checker = GrammarChecker(api_key=os.getenv('GEMINI_API_KEY'))

# Use the same uploads directory as Express server
UPLOAD_FOLDER = os.path.join('backend', 'uploads')
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

@app.route("/check-plagiarism", methods=['POST'])
def check_plagiarism():
    try:
        print("Received plagiarism check request")

        if 'topic' not in request.form:
            print("No topic name in request form data") 
            return jsonify({"success": False, "error": "No topic name provided"}), 400
        
        topic_name = request.form['topic']
        
        if 'main_paper' not in request.files:
            print("No main paper in request")
            return jsonify({"success": False, "error": "No main paper provided"}), 400
        
        main_file = request.files['main_paper']
        reference_path = search_and_download_semantic_scholar(None, topic_name, 10)

        print(f"Main file: {main_file.filename}")
        
        # Save main paper
        main_filename = secure_filename(f"main_{uuid.uuid4()}.pdf")
        main_filepath = os.path.join(app.config['UPLOAD_FOLDER'], main_filename)
        main_file.save(main_filepath)
        print(f"Saved main paper to: {main_filepath}")
        
        # # Save reference papers
        # reference_paths = []
        # for ref_file in reference_files:
        #     if ref_file and ref_file.filename != '':
        #         ref_filename = secure_filename(f"ref_{uuid.uuid4()}.pdf")
        #         ref_filepath = os.path.join(app.config['UPLOAD_FOLDER'], ref_filename)
        #         ref_file.save(ref_filepath)
        #         reference_paths.append(ref_filepath)
        #         print(f"Saved reference to: {ref_filepath}")
        
        # Run plagiarism check
        result = checker.check_plagiarism(main_filepath, reference_path)
        print(result)
        
        # Cleanup
        try:
            os.remove(main_filepath)
            for ref_path in reference_path:
                os.remove(ref_path)
            print("Cleaned up temporary files")
        except Exception as e:
            print(f"Cleanup warning: {e}")
        
        return jsonify({
            "success": True,
            "plagiarism_result": result
        })
        
    except Exception as e:
        print(f"Server error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/conference-recommendation", methods=['POST'])
def conference_recommendation():
    """Get conference recommendations based on paper abstract"""
    try:
        if 'paper' not in request.files:
            return jsonify({"success": False, "error": "No paper provided"}), 400
        
        paper_file = request.files['paper']
        
        if paper_file.filename == '':
            return jsonify({"success": False, "error": "No file selected"}), 400
        
        # Save the uploaded file temporarily
        filename = secure_filename(f"conf_rec_{uuid.uuid4()}.pdf")
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        paper_file.save(filepath)
        
        # Extract abstract and get recommendations
        conf_recommender.get_abstract_content(filepath)
        scores = conf_recommender.get_recommend_scores()
        
        # Clean up
        try:
            os.remove(filepath)
        except:
            pass
        
        return jsonify({
            "success": True,
            "conference_scores": scores,
            "recommended_conference": max(scores, key=scores.get)
        })
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/check-grammar", methods=['POST'])
def check_grammar():
    """Check grammar and spelling of uploaded paper"""
    try:
        if 'paper' not in request.files:
            return jsonify({"success": False, "error": "No paper provided"}), 400
        
        paper_file = request.files['paper']
        
        if paper_file.filename == '':
            return jsonify({"success": False, "error": "No file selected"}), 400
        
        # Save the uploaded file temporarily
        filename = secure_filename(f"grammar_{uuid.uuid4()}.pdf")
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        paper_file.save(filepath)
        
        # Check grammar
        result = grammar_checker.check_paper(filepath)
        
        # Clean up
        try:
            os.remove(filepath)
        except:
            pass
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/check-comprehensive", methods=['POST'])
def check_comprehensive():
    """Comprehensive check including grammar AND formatting"""
    try:
        if 'paper' not in request.files:
            return jsonify({"success": False, "error": "No paper provided"}), 400
        
        paper_file = request.files['paper']
        
        if paper_file.filename == '':
            return jsonify({"success": False, "error": "No file selected"}), 400
        
        # Save the uploaded file temporarily
        filename = secure_filename(f"comp_{uuid.uuid4()}.pdf")
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        paper_file.save(filepath)
        
        # Run comprehensive check
        result = grammar_checker.check_paper_comprehensive(filepath)
        
        # Clean up
        try:
            os.remove(filepath)
        except:
            pass
        
        # Ensure we return a proper response structure
        if isinstance(result, (int, float)):
            # Handle old return type for backward compatibility
            response = {
                "success": True,
                "overall_score": result,
                "grammar_analysis": {
                    "grammar_score": result
                },
                "formatting_analysis": {
                    "formatting_score": result
                }
            }
        else:
            # Use new response structure
            response = result
            
        return jsonify(response)
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/health", methods=['GET'])
def health_check():
    return jsonify({"status": "All services are running"})

@app.route("/papergrade/predict/<filename>", methods=['POST'])
def predict(filename:str):
    threshold = 0.00935
    try:
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        if not os.path.exists(file_path):
            return jsonify({
                "success": False,
                "error": "File not found",
                "code": "FILE_NOT_FOUND"
            }), 404
            
        features = process_files(file_path)
        if features is None:
            return jsonify({
                "success": False,
                "error": "Failed to extract features from the paper",
                "code": "FEATURE_EXTRACTION_FAILED"
            }), 400
            
        avg_loss, scalar_loss, vector_loss = model_predict(feature_vector=features)
        prediction_result = "Rejected" if avg_loss > threshold else "Accepted"
        
        response = {
            "success": True,
            "prediction": prediction_result,
            "coherenceScore": float(scalar_loss[0]),
            "abstractScore": float(scalar_loss[1]),
            "abstractError": float(np.mean(vector_loss[0])),
            "introductionError": float(np.mean(vector_loss[1])),
            "methodologyError": float(np.mean(vector_loss[2])),
            "conclusionResultError": float(np.mean(vector_loss[3])),
            "threshold": threshold,
            "acceptance_result": prediction_result  # Added this explicitly for frontend
        }
        
        print(f"Prediction complete for {filename}")
        print(f"Result: {prediction_result}")
        return jsonify(response)

    except ValueError as e:
        return jsonify({
            "success": False,
            "error": str(e),
            "code": "INVALID_INPUT"
        }), 400
    except Exception as e:
        print(f"Error processing {filename}:", e)
        return jsonify({
            "success": False,
            "error": "Internal server error",
            "code": "SERVER_ERROR",
            "details": str(e)
        }), 500

if __name__ == '__main__':
    # Ensure uploads directory exists
    os.makedirs(UPLOAD_FOLDER, exist_ok=True)
    print("All services running on http://localhost:5001")
    print("Available endpoints:")
    print("  POST /conference-recommendation - Get conference recommendations") 
    print("  POST /check-grammar            - Grammar check only")
    print("  POST /check-comprehensive      - Grammar + Formatting check")
    print("  POST /papergrade/predict/<file>- Paper grading prediction")
    print("  GET  /health                   - Health check")
    app.run(port=5001, debug=True)