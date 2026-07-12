// Constants & Global State
const STATE = {
    apiKey: localStorage.getItem("gemini_api_key") || "",
    selectedFile: null,
    documentLoaded: false,
    vectorStoreIndexed: false,
    documentName: "",
    chunks: []
};

// DOM Elements
const elements = {
    // Sidebar
    apiKeyInput: document.getElementById("apiKey"),
    toggleKeyBtn: document.getElementById("toggleKeyVisibility"),
    chunkSize: document.getElementById("chunkSize"),
    chunkSizeVal: document.getElementById("chunkSizeVal"),
    chunkOverlap: document.getElementById("chunkOverlap"),
    chunkOverlapVal: document.getElementById("chunkOverlapVal"),
    topK: document.getElementById("topK"),
    topKVal: document.getElementById("topKVal"),
    temperature: document.getElementById("temperature"),
    temperatureVal: document.getElementById("temperatureVal"),
    docStatusDot: document.getElementById("docStatusDot"),
    docStatusText: document.getElementById("docStatusText"),
    dbStatusDot: document.getElementById("dbStatusDot"),
    dbStatusText: document.getElementById("dbStatusText"),

    // Tab buttons and panels
    tabBtnIngest: document.getElementById("tabBtnIngest"),
    tabBtnRetrieve: document.getElementById("tabBtnRetrieve"),
    tabBtnChat: document.getElementById("tabBtnChat"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    tabBtns: document.querySelectorAll(".tab-btn"),

    // Ingest Tab
    dropZone: document.getElementById("dropZone"),
    fileInput: document.getElementById("fileInput"),
    selectedFileInfo: document.getElementById("selectedFileInfo"),
    loadedFileName: document.getElementById("loadedFileName"),
    loadedFileSize: document.getElementById("loadedFileSize"),
    removeFileBtn: document.getElementById("removeFileBtn"),
    processDocBtn: document.getElementById("processDocBtn"),
    indexDocBtn: document.getElementById("indexDocBtn"),
    statChars: document.getElementById("statChars"),
    statChunks: document.getElementById("statChunks"),
    statAvgLen: document.getElementById("statAvgLen"),
    statIndexingStatus: document.getElementById("statIndexingStatus"),
    chunksGrid: document.getElementById("chunksGrid"),

    // Retrieve Tab
    retrieveQueryInput: document.getElementById("retrieveQueryInput"),
    retrieveBtn: document.getElementById("retrieveBtn"),
    retrievalCount: document.getElementById("retrievalCount"),
    retrievalResults: document.getElementById("retrievalResults"),

    // Chat Tab
    chatDocumentName: document.getElementById("chatDocumentName"),
    clearChatBtn: document.getElementById("clearChatBtn"),
    chatMessages: document.getElementById("chatMessages"),
    chatInput: document.getElementById("chatInput"),
    sendChatBtn: document.getElementById("sendChatBtn"),
    pipelineVisualizerContent: document.getElementById("pipelineVisualizerContent"),

    // Global
    toast: document.getElementById("toast")
};

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    initUI();
    setupEventListeners();
});

// Load stored configuration values
function initUI() {
    if (STATE.apiKey) {
        elements.apiKeyInput.value = STATE.apiKey;
    }
    
    // Sync slider indicator text values
    elements.chunkSizeVal.textContent = elements.chunkSize.value;
    elements.chunkOverlapVal.textContent = elements.chunkOverlap.value;
    elements.topKVal.textContent = elements.topK.value;
    elements.temperatureVal.textContent = elements.temperature.value;
}

// Event bindings
function setupEventListeners() {
    // API Key toggle mask
    elements.toggleKeyBtn.addEventListener("click", () => {
        const type = elements.apiKeyInput.type === "password" ? "text" : "password";
        elements.apiKeyInput.type = type;
        const icon = elements.toggleKeyBtn.querySelector("i");
        icon.className = type === "password" ? "fa-solid fa-eye" : "fa-solid fa-eye-slash";
    });

    elements.apiKeyInput.addEventListener("input", (e) => {
        STATE.apiKey = e.target.value.trim();
        localStorage.setItem("gemini_api_key", STATE.apiKey);
    });

    // Slider inputs
    elements.chunkSize.addEventListener("input", (e) => {
        elements.chunkSizeVal.textContent = e.target.value;
    });
    elements.chunkOverlap.addEventListener("input", (e) => {
        elements.chunkOverlapVal.textContent = e.target.value;
    });
    elements.topK.addEventListener("input", (e) => {
        elements.topKVal.textContent = e.target.value;
    });
    elements.temperature.addEventListener("input", (e) => {
        elements.temperatureVal.textContent = e.target.value;
    });

    // Tabs switching
    elements.tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const targetTab = btn.getAttribute("data-tab");
            
            // Switch tabs styling
            elements.tabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            // Switch panel display
            elements.tabPanels.forEach(panel => {
                if (panel.id === targetTab) {
                    panel.classList.add("active");
                } else {
                    panel.classList.remove("active");
                }
            });
        });
    });

    // Drag and Drop Ingestion listeners
    elements.dropZone.addEventListener("click", () => elements.fileInput.click());
    elements.fileInput.addEventListener("change", handleFileSelection);

    elements.dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        elements.dropZone.classList.add("dragover");
    });
    elements.dropZone.addEventListener("dragleave", () => {
        elements.dropZone.classList.remove("dragover");
    });
    elements.dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        elements.dropZone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
            setFile(e.dataTransfer.files[0]);
        }
    });

    elements.removeFileBtn.addEventListener("click", resetFileState);

    // Document Ingestion actions
    elements.processDocBtn.addEventListener("click", processDocument);
    elements.indexDocBtn.addEventListener("click", indexDocument);

    // Vector retrieval
    elements.retrieveBtn.addEventListener("click", retrieveSemanticChunks);
    elements.retrieveQueryInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") retrieveSemanticChunks();
    });

    // Chatbot listeners
    elements.sendChatBtn.addEventListener("click", sendChatMessage);
    elements.chatInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendChatMessage();
        }
    });
    elements.clearChatBtn.addEventListener("click", clearChatHistory);
}

// --- File Handling Functions ---
function handleFileSelection(e) {
    if (e.target.files.length > 0) {
        setFile(e.target.files[0]);
    }
}

function setFile(file) {
    const validExtensions = [".txt", ".md", ".pdf"];
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    
    if (!validExtensions.includes(ext)) {
        showToast("Invalid file type. Please upload a .txt, .md, or .pdf document.", "error");
        return;
    }

    STATE.selectedFile = file;
    elements.loadedFileName.textContent = file.name;
    elements.loadedFileSize.textContent = formatBytes(file.size);
    
    elements.dropZone.classList.add("hidden");
    elements.selectedFileInfo.classList.remove("hidden");
    
    elements.processDocBtn.disabled = false;
    
    // Enable state changes reset
    resetRAGState();
}

function resetFileState() {
    STATE.selectedFile = null;
    elements.fileInput.value = "";
    
    elements.dropZone.classList.remove("hidden");
    elements.selectedFileInfo.classList.add("hidden");
    
    elements.processDocBtn.disabled = true;
    resetRAGState();
}

function resetRAGState() {
    STATE.documentLoaded = false;
    STATE.vectorStoreIndexed = false;
    STATE.chunks = [];
    
    // Reset buttons
    elements.indexDocBtn.disabled = true;
    elements.tabBtnRetrieve.disabled = true;
    elements.tabBtnChat.disabled = true;
    
    // Reset Status indicators
    elements.docStatusDot.classList.remove("active");
    elements.docStatusText.textContent = "No Document Loaded";
    elements.dbStatusDot.classList.remove("active");
    elements.dbStatusText.textContent = "Vector Store Empty";
    
    // Reset Stats
    elements.statChars.textContent = "-";
    elements.statChunks.textContent = "-";
    elements.statAvgLen.textContent = "-";
    elements.statIndexingStatus.textContent = "Empty";
    elements.statIndexingStatus.className = "stat-val";
    
    // Reset display grids
    elements.chunksGrid.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-border-all empty-icon"></i>
            <p>No document processed yet. Settings from the sidebar will control how characters are partitioned.</p>
        </div>
    `;
    elements.retrievalResults.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-bezier-curve empty-icon"></i>
            <p>Enter a query above to retrieve the most semantically similar context nodes.</p>
        </div>
    `;
    elements.retrievalCount.textContent = "0 results";
    
    // Reset pipeline view
    elements.pipelineVisualizerContent.innerHTML = `
        <div class="empty-state-small">
            <i class="fa-solid fa-code empty-icon"></i>
            <p>Ask a question in the chat to inspect the generated prompt and raw retrieval parameters.</p>
        </div>
    `;
}

// --- Ingestion & Splitting Logic (Step 1) ---
async function processDocument() {
    if (!STATE.selectedFile) return;

    elements.processDocBtn.disabled = true;
    elements.processDocBtn.innerHTML = '<div class="spinner"></div> Processing...';
    
    const formData = new FormData();
    formData.append("file", STATE.selectedFile);
    formData.append("chunk_size", elements.chunkSize.value);
    formData.append("chunk_overlap", elements.chunkOverlap.value);

    try {
        const response = await fetch("/api/upload", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Failed to split document");
        }

        const data = await response.json();
        
        STATE.documentLoaded = true;
        STATE.documentName = data.filename;
        STATE.chunks = data.chunks;
        
        // Update dashboard statistics
        elements.statChars.textContent = data.text_length.toLocaleString();
        elements.statChunks.textContent = data.chunks_count;
        
        const avg = data.chunks_count > 0 ? Math.round(data.chunks.reduce((sum, c) => sum + c.length, 0) / data.chunks_count) : 0;
        elements.statAvgLen.textContent = avg + " chars";
        elements.statIndexingStatus.textContent = "Splitting Complete";
        elements.statIndexingStatus.className = "stat-val text-warning";
        
        // Update sidebar status
        elements.docStatusDot.classList.add("active");
        elements.docStatusText.textContent = `Loaded: ${data.filename}`;
        
        // Render chunk visualizer grid
        renderChunks(data.chunks);
        
        // Enable indexing
        elements.indexDocBtn.disabled = false;
        showToast("Document loaded and partitioned into chunks successfully!", "success");

    } catch (e) {
        showToast(e.message, "error");
        resetRAGState();
    } finally {
        elements.processDocBtn.disabled = false;
        elements.processDocBtn.innerHTML = '<i class="fa-solid fa-gears"></i> Load & Split Document';
    }
}

// Draw chunks as dashboard cards
function renderChunks(chunks) {
    if (chunks.length === 0) {
        elements.chunksGrid.innerHTML = '<div class="empty-state"><p>No chunks returned.</p></div>';
        return;
    }

    elements.chunksGrid.innerHTML = chunks.map(chunk => `
        <div class="chunk-card">
            <div class="chunk-card-header">
                <span class="chunk-badge">Chunk #${chunk.index}</span>
                <span class="chunk-size-badge"><i class="fa-solid fa-arrow-down-up-across-line"></i> ${chunk.length} chars</span>
            </div>
            <div class="chunk-text">${escapeHTML(chunk.content)}</div>
            <div class="chunk-footer">
                <span>Start char: ${chunk.start_index}</span>
                <span>End char: ${chunk.start_index + chunk.length}</span>
            </div>
        </div>
    `).join("");
}

// --- Embed & Index Vector Database (Step 2) ---
async function indexDocument() {
    if (!STATE.documentLoaded) return;
    
    if (!STATE.apiKey) {
        showToast("Gemini API Key is required. Please obtain one from Google AI Studio and configure it in the sidebar.", "error");
        elements.apiKeyInput.focus();
        return;
    }

    elements.indexDocBtn.disabled = true;
    elements.indexDocBtn.innerHTML = '<div class="spinner"></div> Indexing Chunks...';
    
    try {
        const response = await fetch("/api/index", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: STATE.apiKey })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Failed to index vectors");
        }

        STATE.vectorStoreIndexed = true;
        
        // Update stats
        elements.statIndexingStatus.textContent = "Vector DB Indexed";
        elements.statIndexingStatus.className = "stat-val text-success";
        
        // Update sidebar status
        elements.dbStatusDot.classList.add("active");
        elements.dbStatusText.textContent = "Indexed in InMemory DB";
        
        // Enable remaining tabs for search and chat
        elements.tabBtnRetrieve.disabled = false;
        elements.tabBtnChat.disabled = false;
        
        // Set chatbot target name
        elements.chatDocumentName.textContent = STATE.documentName;
        
        showToast("Vector embeddings generated! Vector database is now online.", "success");
        
        // Auto navigate to Semantic Search tab
        elements.tabBtnRetrieve.click();

    } catch (e) {
        showToast(e.message, "error");
        elements.statIndexingStatus.textContent = "Indexing Failed";
        elements.statIndexingStatus.className = "stat-val text-danger";
    } finally {
        elements.indexDocBtn.disabled = false;
        elements.indexDocBtn.innerHTML = '<i class="fa-solid fa-database"></i> Generate Vector Index';
    }
}

// --- Semantic Search Tab Inquiries ---
async function retrieveSemanticChunks() {
    if (!STATE.vectorStoreIndexed) return;
    
    const query = elements.retrieveQueryInput.value.trim();
    if (!query) {
        showToast("Please enter a query to run similarity search.", "warning");
        return;
    }

    elements.retrieveBtn.disabled = true;
    elements.retrieveBtn.innerHTML = '<div class="spinner"></div> Searching...';
    elements.retrievalResults.innerHTML = `
        <div class="spinner-container">
            <div class="spinner"></div>
            <p>Querying vectors and running similarity ranking...</p>
        </div>
    `;

    try {
        const response = await fetch("/api/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: query,
                top_k: parseInt(elements.topK.value)
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Search query failed");
        }

        const data = await response.json();
        
        elements.retrievalCount.textContent = `${data.results_count} matched nodes`;
        
        if (data.results.length === 0) {
            elements.retrievalResults.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-bezier-curve empty-icon"></i>
                    <p>No chunks matched your search. Try adjusting the query wording.</p>
                </div>
            `;
            return;
        }

        // Render search matching results
        elements.retrievalResults.innerHTML = data.results.map((res, i) => {
            // InMemoryVectorStore scores are similarity metrics (closer to 1 is closer).
            // Let's express it as a percentage
            const scorePercent = Math.max(0, Math.min(100, Math.round(res.score * 100)));
            return `
                <div class="retrieval-result-card">
                    <div class="result-card-header">
                        <span class="chunk-badge">Match #${i+1} — Chunk #${res.index}</span>
                        <div class="score-container">
                            <span class="score-badge"><i class="fa-solid fa-gauge-simple"></i> Sim: ${res.score.toFixed(4)}</span>
                            <div class="score-bar">
                                <div class="score-fill" style="width: ${scorePercent}%"></div>
                            </div>
                        </div>
                    </div>
                    <div class="result-content">${escapeHTML(res.content)}</div>
                </div>
            `;
        }).join("");

    } catch (e) {
        showToast(e.message, "error");
        elements.retrievalResults.innerHTML = `<div class="empty-state"><p class="text-danger">${e.message}</p></div>`;
    } finally {
        elements.retrieveBtn.disabled = false;
        elements.retrieveBtn.innerHTML = '<i class="fa-solid fa-search"></i> Search';
    }
}

// --- Chatbot Tab Logic (Step 3) ---
async function sendChatMessage() {
    if (!STATE.vectorStoreIndexed) return;
    
    const message = elements.chatInput.value.trim();
    if (!message) return;
    
    if (!STATE.apiKey) {
        showToast("Gemini API Key is required. Configure it in the sidebar config.", "error");
        return;
    }

    // Append User message bubble
    appendMessage("user", message);
    
    // Clear & collapse input
    elements.chatInput.value = "";
    elements.chatInput.style.height = "auto";
    
    // Append loading placeholder
    const loadId = appendLoadingBubble();
    
    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: message,
                api_key: STATE.apiKey,
                temperature: parseFloat(elements.temperature.value),
                top_k: parseInt(elements.topK.value)
            })
        });

        // Remove loading placeholder
        removeBubble(loadId);

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Chat generation failed");
        }

        const data = await response.json();
        
        // Append response
        appendMessage("assistant", data.answer, data.sources);
        
        // Update right side "Under the hood" pipeline panel
        renderPipelineDetails(message, data);

    } catch (e) {
        removeBubble(loadId);
        appendMessage("assistant", `❌ Error generating response: ${e.message}`);
        showToast(e.message, "error");
    }
}

function appendMessage(sender, text, sources = []) {
    const msgDiv = document.createElement("div");
    msgDiv.className = `message ${sender}-msg`;
    
    const senderName = sender === "user" ? "You" : "RAG Assistant";
    
    let citationsHTML = "";
    if (sources && sources.length > 0) {
        const uniqueId = "cit-" + Math.random().toString(36).substr(2, 9);
        citationsHTML = `
            <div class="source-citations">
                <div class="citation-header" onclick="toggleCitations('${uniqueId}')" id="hdr-${uniqueId}">
                    <i class="fa-solid fa-chevron-right"></i> Sources Cited (${sources.length} chunks)
                </div>
                <div class="citations-list" id="${uniqueId}">
                    ${sources.map(src => `
                        <div class="citation-item">
                            <strong>Chunk #${src.index}</strong> (Cosine Similarity: ${src.score.toFixed(4)})<br>
                            <em>"${escapeHTML(src.content.substring(0, 120))}..."</em>
                        </div>
                    `).join("")}
                </div>
            </div>
        `;
    }

    msgDiv.innerHTML = `
        <span class="msg-sender">${senderName}</span>
        <div class="msg-bubble">
            <div class="msg-text">${formatMarkdown(text)}</div>
            ${citationsHTML}
        </div>
    `;
    
    elements.chatMessages.appendChild(msgDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function appendLoadingBubble() {
    const id = "load-" + Date.now();
    const msgDiv = document.createElement("div");
    msgDiv.className = "message assistant-msg loading-msg";
    msgDiv.id = id;
    msgDiv.innerHTML = `
        <span class="msg-sender">RAG Assistant</span>
        <div class="msg-bubble">
            <div class="spinner"></div> Retrieving context & generating answer...
        </div>
    `;
    elements.chatMessages.appendChild(msgDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
    return id;
}

function removeBubble(id) {
    const bubble = document.getElementById(id);
    if (bubble) bubble.remove();
}

function clearChatHistory() {
    elements.chatMessages.innerHTML = `
        <div class="message system-msg">
            <i class="fa-solid fa-circle-info"></i>
            <span>Chat history cleared. Send a message to start a new context session.</span>
        </div>
    `;
    elements.pipelineVisualizerContent.innerHTML = `
        <div class="empty-state-small">
            <i class="fa-solid fa-code empty-icon"></i>
            <p>Ask a question in the chat to inspect the generated prompt and raw retrieval parameters.</p>
        </div>
    `;
}

// Toggle citations lists open/close click handler
window.toggleCitations = function(id) {
    const list = document.getElementById(id);
    const header = document.getElementById("hdr-" + id);
    if (list.classList.contains("open")) {
        list.classList.remove("open");
        header.classList.remove("open");
    } else {
        list.classList.add("open");
        header.classList.add("open");
    }
};

// Render prompt visualizer in sidebar
function renderPipelineDetails(query, data) {
    elements.pipelineVisualizerContent.innerHTML = `
        <div class="pipeline-section">
            <div class="pipeline-section-title"><i class="fa-solid fa-sliders"></i> Parameters</div>
            <div class="pipeline-section-body">Model: gemini-1.5-flash
Embeddings: models/text-embedding-004
Retrieve Count (K): ${elements.topK.value}
Temperature: ${elements.temperature.value}</div>
        </div>

        <div class="pipeline-section">
            <div class="pipeline-section-title"><i class="fa-solid fa-magnifying-glass"></i> Vector Query</div>
            <div class="pipeline-section-body">${escapeHTML(query)}</div>
        </div>

        <div class="pipeline-section">
            <div class="pipeline-section-title"><i class="fa-solid fa-bezier-curve"></i> Context Injected</div>
            <div class="pipeline-section-body">${data.sources.map(src => `[Chunk ${src.index} - Score: ${src.score.toFixed(4)}]\n${src.content}`).join("\n\n---\n\n")}</div>
        </div>

        <div class="pipeline-section">
            <div class="pipeline-section-title"><i class="fa-solid fa-terminal"></i> Final Compiled Prompt</div>
            <div class="pipeline-section-body">${escapeHTML(data.prompt)}</div>
        </div>
    `;
}

// --- Utility Helpers ---

// Toast Notifications
function showToast(message, type = "info") {
    elements.toast.textContent = message;
    elements.toast.className = `toast show ${type}`;
    elements.toast.classList.remove("hidden");
    
    // Auto hide after 4s
    setTimeout(() => {
        elements.toast.classList.remove("show");
        setTimeout(() => {
            elements.toast.classList.add("hidden");
        }, 300);
    }, 4000);
}

// Convert byte size to readable filesizes
function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Sanitize inputs
function escapeHTML(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

// Custom Markdown formatting parser for chatbot answers
function formatMarkdown(text) {
    let formatted = escapeHTML(text);
    
    // Format headers (e.g. ### Header)
    formatted = formatted.replace(/^### (.*?)$/gme, '<h4>$1</h4>');
    formatted = formatted.replace(/^## (.*?)$/gme, '<h3>$1</h3>');
    formatted = formatted.replace(/^# (.*?)$/gme, '<h2>$1</h2>');
    
    // Format Bold (**bold**)
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Format Italic (*italic*)
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Format inline code (`code`)
    formatted = formatted.replace(/`(.*?)`/g, '<code class="inline-code">$1</code>');
    
    // Format list items
    formatted = formatted.replace(/^\s*-\s+(.*?)$/gme, '<li>$1</li>');
    
    // Wrap consecutive list items in <ul>
    formatted = formatted.replace(/(<li>.*?<\/li>)+/gs, '<ul>$&</ul>');

    // Replace linebreaks with paragraph breaks
    formatted = formatted.replace(/\n\n/g, '<br><br>');
    
    return formatted;
}
