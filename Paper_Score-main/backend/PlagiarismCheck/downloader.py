import requests
import os
import re
import time
import math
import traceback
import random

# --- Configuration ---
SEMANTIC_SCHOLAR_API_KEY = None
MAX_PAPERS = 10
REQUEST_TIMEOUT = 30
MAX_TOTAL_SEARCH_RESULTS = 15
BATCH_SIZE = 10
MAX_RATE_LIMIT_RETRIES = 3

def sanitize_filename(filename):
    s = re.sub(r'[\\/*?:"<>|]', "", filename)
    return s[:150].strip()

def search_and_download_semantic_scholar(api_key, query, limit=10):
    """
    ULTIMATE downloader - handles all edge cases, same return type
    """
    script_dir = os.path.dirname(os.path.abspath(__file__))
    download_dir = os.path.join(script_dir, "downloaded_semantic_papers")
    print(f"🔍 Searching Semantic Scholar for: '{query}'...")
    
    search_url = "https://api.semanticscholar.org/graph/v1/paper/search"
    headers = {}
    if api_key:
        headers['x-api-key'] = api_key

    # Create download directory if needed
    if not os.path.exists(download_dir):
        os.makedirs(download_dir)
        print(f"📁 Created download directory: {download_dir}")

    downloaded_filepaths = []
    current_offset = 0
    total_checked = 0
    download_count = 0
    skipped_count = 0
    already_exists_count = 0
    rate_limit_retries = 0
    
    # Get existing files first to avoid re-downloads
    existing_files = set()
    if os.path.exists(download_dir):
        for f in os.listdir(download_dir):
            if f.endswith('.pdf'):
                existing_files.add(f.lower())
    
    print(f"📚 Found {len(existing_files)} existing PDF files")

    while (len(downloaded_filepaths) < limit and 
           total_checked < MAX_TOTAL_SEARCH_RESULTS and 
           rate_limit_retries < MAX_RATE_LIMIT_RETRIES):
        
        current_batch_size = min(BATCH_SIZE, limit - len(downloaded_filepaths))
        print(f"\n📦 Batch: Offset {current_offset}, Size {current_batch_size}")
        
        params = {
            'query': query,
            'limit': current_batch_size,
            'offset': current_offset,
            'fields': 'title,isOpenAccess,openAccessPdf,url'
        }

        try:
            response = requests.get(search_url, headers=headers, params=params, timeout=REQUEST_TIMEOUT)

            # Handle Rate Limiting
            if response.status_code == 429:
                rate_limit_retries += 1
                wait_time = 60 + random.randint(10, 30)  # Randomize wait time
                print(f"⏳ Rate limited! Waiting {wait_time} seconds (retry {rate_limit_retries}/{MAX_RATE_LIMIT_RETRIES})...")
                time.sleep(wait_time)
                continue

            response.raise_for_status()
            data = response.json()
            results = data.get("data", [])
            total_api_results = data.get("total", 0)
            
            if not results:
                print("❌ No more results found.")
                break

            print(f"📄 Processing {len(results)} papers...")

            for i, paper in enumerate(results):
                total_checked += 1
                if total_checked > MAX_TOTAL_SEARCH_RESULTS:
                    print(f"📊 Reached max search limit of {MAX_TOTAL_SEARCH_RESULTS} papers.")
                    break
                if len(downloaded_filepaths) >= limit:
                    break

                title = paper.get("title", f"paper_{paper.get('paperId', i)}")
                safe_filename = sanitize_filename(title) + ".pdf"
                filepath = os.path.join(download_dir, safe_filename)

                is_open_access = paper.get("isOpenAccess", False)
                pdf_info = paper.get("openAccessPdf")
                download_url = pdf_info.get("url") if pdf_info else None

                # Download Logic
                if is_open_access and download_url:
                    # Check if file already exists (case-insensitive)
                    if safe_filename.lower() in existing_files:
                        # Find the actual filename with correct case
                        for actual_file in os.listdir(download_dir):
                            if actual_file.lower() == safe_filename.lower():
                                actual_filepath = os.path.join(download_dir, actual_file)
                                if actual_filepath not in downloaded_filepaths:
                                    downloaded_filepaths.append(actual_filepath)
                                    already_exists_count += 1
                                    print(f"  ✅ {total_checked}) Already exists: {actual_file}")
                                break
                    else:
                        try:
                            print(f"  📥 {total_checked}) Downloading: {safe_filename}")
                            pdf_response = requests.get(download_url, timeout=REQUEST_TIMEOUT, stream=True)
                            pdf_response.raise_for_status()

                            # Check content type and file size
                            content_type = pdf_response.headers.get('content-type', '').lower()
                            content_length = pdf_response.headers.get('content-length', '0')
                            
                            if 'application/pdf' in content_type and int(content_length) > 1000:
                                with open(filepath, 'wb') as f:
                                    for chunk in pdf_response.iter_content(chunk_size=8192):
                                        f.write(chunk)
                                downloaded_filepaths.append(filepath)
                                download_count += 1
                                existing_files.add(safe_filename.lower())
                                print(f"    ✅ Success! ({len(downloaded_filepaths)}/{limit})")
                                
                                if len(downloaded_filepaths) >= limit:
                                    break
                            else:
                                print(f"    ❌ Invalid PDF: {content_type}, Size: {content_length}")
                                skipped_count += 1

                            time.sleep(0.3 + random.random())  # Randomized polite delay

                        except requests.exceptions.RequestException as e:
                            print(f"    ❌ Download failed: {str(e)[:100]}")
                            skipped_count += 1
                        except Exception as e:
                            print(f"    ❌ Unexpected error: {str(e)[:100]}")
                            skipped_count += 1
                else:
                    if not is_open_access:
                        print(f"  ❌ {total_checked}) Not Open Access: {title}")
                    else:
                        print(f"  ❌ {total_checked}) No PDF link: {title}")
                    skipped_count += 1

                # Stop if target reached
                if len(downloaded_filepaths) >= limit:
                    break

            # Update offset for next batch
            current_offset += len(results)
            
            # Stop conditions
            if len(downloaded_filepaths) >= limit:
                break
                
            if len(results) < current_batch_size:
                print("📭 Received fewer results than batch size - end of results.")
                break
                
            if current_offset >= total_api_results and total_api_results > 0:
                print("🎯 Processed all available results from API.")
                break

        except requests.exceptions.RequestException as e:
            print(f"🌐 API Error: {str(e)[:100]}")
            if "429" in str(e):
                rate_limit_retries += 1
                if rate_limit_retries < MAX_RATE_LIMIT_RETRIES:
                    wait_time = 120
                    print(f"⏳ Rate limited in main request! Waiting {wait_time} seconds...")
                    time.sleep(wait_time)
                    continue
            break
        except Exception as e:
            print(f"💥 Unexpected error: {str(e)[:100]}")
            break

    # Final summary
    print(f"\n--- 📊 Download Summary ---")
    print(f"✅ Successfully downloaded: {download_count} new papers")
    print(f"📁 Already existed:         {already_exists_count} papers")  
    print(f"❌ Skipped/No OA link:      {skipped_count} papers")
    print(f"📚 Total files available:   {len(downloaded_filepaths)}")
    print(f"🔍 Total papers checked:    {total_checked}")
    
    if downloaded_filepaths:
        print(f"📍 Files location: {download_dir}")
    else:
        print("⚠️ No papers were downloaded")
        # Return any existing PDFs in the directory as fallback
        if os.path.exists(download_dir):
            for file in os.listdir(download_dir):
                if file.endswith('.pdf'):
                    filepath = os.path.join(download_dir, file)
                    if filepath not in downloaded_filepaths:
                        downloaded_filepaths.append(filepath)
            if downloaded_filepaths:
                print(f"🔄 Using {len(downloaded_filepaths)} existing files as fallback")

    return downloaded_filepaths  # SAME RETURN TYPE