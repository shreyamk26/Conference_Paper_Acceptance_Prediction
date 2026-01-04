# Research Paper Analysis & Grading System

An AI-powered platform that automatically analyzes research papers for quality, plagiarism, grammar, and suggests suitable academic conferences.

## 🌟 Features

- **🤖 AI Paper Grading** - Custom hybrid autoencoder model for quality assessment
- **🔍 Plagiarism Detection** - Compare with Semantic Scholar database using TF-IDF + semantic similarity
- **📝 Grammar & Formatting Check** - Powered by Google Gemini AI with comprehensive analysis
- **🎯 Conference Recommendations** - Smart matching with top AI conferences using SciBERT embeddings
- **💡 AI-Powered Suggestions** - Detailed improvement recommendations for each section
- **👤 User Management** - Secure JWT authentication and paper history
- **📄 PDF Processing** - Full support for research paper text extraction

## 🚀 Quick Start

### Prerequisites
- Node.js (v18 or higher)
- Python 3.8+
- SQLite

## Dependencies
```
### Backend Dependencies
- **express** - Web server framework
- **jsonwebtoken** - Authentication tokens  
- **bcryptjs** - Password hashing
- **multer** - File upload handling
- **sqlite3** - Database operations

### AI Services Dependencies
- **torch** - Deep learning framework
- **sentence-transformers** - Text embeddings
- **google-generativeai** - Gemini AI integration
- **scikit-learn** - ML algorithms
- **numpy** - Numerical computations
```

### Installation

#### 1. Backend Setup 
```bash
cd backend
pip install -r requirements.txt
npm install
npm start
```

#### 2.Frontend Setup
```bash
npm install
npm run dev
```
### Environment Setup
Created `.env` file in backend directory:
```
GEMINI_API_KEY=your_gemini_api_key_here
JWT_SECRET=your_jwt_secret
PORT=5000
```
### Project structure
Paper_Score/
├── backend/                 # Main backend directory
│   ├── ConfRecommender/     # Conference recommendation engine
│   ├── database/           # SQLite database configuration
│   ├── GrammarCheck/       # Google Gemini AI integration
│   ├── middleware/         # Auth, file upload middleware
│   ├── node_modules/       # Node.js dependencies
│   ├── PaperGrading/       # AI Paper Grading System
│   ├── PlagiarismCheck/    # Semantic Scholar + similarity
│   ├── routes/             # Express API routes (auth.js, papers.js, analytics.js)
│   ├── services/           # External service integrations
│   ├── shared/             # Shared utilities and models
│   ├── uploads/            # Stored PDF files
│   ├── .env               # Environment variables
│   ├── app.py             # Flask AI services
│   ├── package.json       # Node.js dependencies
│   ├── requirements.txt   # Python dependencies
│   └── server.js          # Express server
├── src/                    # React Frontend (TypeScript)
│   ├── components/         # Reusable React components
│   ├── contexts/           # React context for state management
│   ├── pages/              # Main application pages
│   ├── styles/             # CSS and styling files
│   ├── types/              # TypeScript type definitions
│   ├── utils/              # Utility functions and helpers
│   ├── App.tsx            # Main App component
│   ├── index.css          # Global styles
│   └── main.tsx           # Application entry point
├── docs/                   # Documentation
├── .gitignore
├── index.html             # HTML template
├── package.json           # Root dependencies (frontend)
├── package-lock.json
├── README.md
├── tsconfig.json          # TypeScript configuration
└── vite.config.ts         # Vite build configuration

## Project Architecture
Frontend (React + TypeScript + Vite)
Location: Root directory with src/ folder
Framework: React with TypeScript
Build Tool: Vite
Entry Points: main.tsx and App.tsx
Structure: Components, pages, contexts, and utilities

Backend (Node.js + Express + Python Flask)
Location: backend/
Server: server.js (Express) + app.py (Flask)
Authentication: JWT-based user login/register with bcrypt
File Processing: Multer for PDF uploads
Database: SQLite with user, papers, and analysis tables

AI Services (Python Modules)
PlagiarismCheck/: Semantic Scholar download + similarity algorithms
GrammarCheck/: Google Gemini AI integration
PaperGrading/: Hybrid autoencoder with SciBERT embeddings
ConfRecommender/: Conference matching engine
Services/: External service integrations
```
```
## Running the Application
Open 3 separate terminals:

**Terminal 1 - Backend:**
```bash
cd backend
npm start
```

**Terminal 2 - AI Services:**
```bash
cd backend
python app.py
```
**Terminal 3 - Frontend:**
```bash
npm run dev
```

## How It Works
🔍 Plagiarism Check (PlagiarismCheck/)
Downloads relevant papers from Semantic Scholar API based on topic
Compares using TF-IDF vectorization + sentence transformer embeddings
Calculates weighted similarity score with chunk-based analysis
Auto-rejects papers with >30% similarity

📝 Grammar & Formatting Check (GrammarCheck/)
Uses Google Gemini AI to analyze language quality and academic writing
Extracts text from PDF/DOCX files using PyPDF2 and python-docx
Checks grammar, spelling, formatting consistency, and section structure
Provides JSON-formatted results with specific improvement suggestions

🤖 Paper Grading (PaperGrading/)
Custom hybrid autoencoder trained on academic paper features
Extracts features using SciBERT sentence transformers for section embeddings
Analyzes coherence, abstract quality, and section-wise content
Predicts acceptance/rejection based on reconstruction error threshold

🎯 Conference Recommendations (ConfRecommender/)
Uses SciBERT embeddings to match paper abstract with conference CFPs
Compares with top AI conferences (ICLR, NeurIPS, ACL, ICML)
Calculates cosine similarity scores for relevance matching
Provides match percentages with conference metadata

```
## API Endpoints
Express Backend (server.js)
POST /api/auth/register - User registration
POST /api/auth/login - User login
POST /api/papers/upload - Upload research paper
GET /api/papers/analytics/:id - Get paper analysis

## Flask AI Services (app.py)
POST /check-plagiarism - Plagiarism detection
POST /conference-recommendation - Conference matching
POST /check-comprehensive - Grammar + formatting check
POST /papergrade/predict/:filename - Paper grading prediction

## Tech Stack
Frontend: React, TypeScript, Vite, CSS, Axios
Backend: Node.js, Express, SQLite, JWT, bcrypt
AI Services: Python, Flask, PyTorch, SciBERT, Google Gemini AI
File Processing: Multer, PyPDF2, python-docx, fitz (PyMuPDF)

## Important Notes
File Limits: Single PDF upload, 50MB max
Plagiarism: Papers with >30% similarity are automatically rejected
AI Models: Custom hybrid autoencoder + pre-trained SciBERT
Conference Data: Uses 2026 deadlines and top-tier AI conferences
Development: Frontend runs from root with Vite, Backend runs from backend folder
