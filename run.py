import os
import sys
import subprocess
import time
import webbrowser
import threading

def get_venv_bin():
    """Gets the path to the virtual environment binary/script directory."""
    if sys.platform == "win32":
        return os.path.join(".venv", "Scripts")
    return os.path.join(".venv", "bin")

def get_python_exe():
    """Gets the path to the virtual environment python executable."""
    bin_dir = get_venv_bin()
    exe_name = "python.exe" if sys.platform == "win32" else "python"
    return os.path.join(bin_dir, exe_name)

def setup_venv():
    """Creates a virtual environment and installs dependencies if not already setup."""
    print("=== RAG Document Search Chatbot Setup ===")
    
    # 1. Create venv if it doesn't exist
    if not os.path.exists(".venv"):
        print("Creating Python virtual environment (.venv)... This may take a minute.")
        try:
            subprocess.run([sys.executable, "-m", "venv", ".venv"], check=True)
            print("Virtual environment created successfully.")
        except subprocess.CalledProcessError as e:
            print(f"Error creating virtual environment: {e}")
            sys.exit(1)
    else:
        print("Existing virtual environment (.venv) detected.")

    python_exe = get_python_exe()

    # 2. Upgrade pip
    print("Upgrading pip...")
    try:
        subprocess.run([python_exe, "-m", "pip", "install", "--upgrade", "pip"], check=True)
    except subprocess.CalledProcessError:
        print("Failed to upgrade pip. Continuing anyway...")

    # 3. Install requirements
    print("Installing backend dependencies from backend/requirements.txt...")
    req_path = os.path.join("backend", "requirements.txt")
    if not os.path.exists(req_path):
        print(f"Error: Requirements file not found at {req_path}")
        sys.exit(1)
        
    try:
        subprocess.run([python_exe, "-m", "pip", "install", "-r", req_path], check=True)
        print("Dependencies installed successfully.")
    except subprocess.CalledProcessError as e:
        print(f"Error installing dependencies: {e}")
        sys.exit(1)
        
    print("=== Setup Completed Successfully ===\n")

def open_browser():
    """Waits for the server to start, then opens the browser."""
    time.sleep(2.5) # Wait for uvicorn to initialize
    url = "http://127.0.0.1:8000"
    print(f"\nOpening browser to dashboard: {url}")
    webbrowser.open(url)

def run_server():
    """Launches the FastAPI backend server using uvicorn."""
    python_exe = get_python_exe()
    
    # Start browser opener in a background thread
    threading.Thread(target=open_browser, daemon=True).start()
    
    # Start uvicorn server
    print("Starting FastAPI Uvicorn Server on http://127.0.0.1:8000 ...")
    try:
        # We run uvicorn as a module from our venv python
        subprocess.run([
            python_exe, 
            "-m", "uvicorn", 
            "backend.main:app", 
            "--host", "127.0.0.1", 
            "--port", "8000", 
            "--reload"
        ], check=True)
    except KeyboardInterrupt:
        print("\nStopping FastAPI server. Goodbye!")
    except subprocess.CalledProcessError as e:
        print(f"Server exited with error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    setup_venv()
    run_server()
