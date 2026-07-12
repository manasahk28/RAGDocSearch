// RAG Studio State & Configuration Cache
const STATE = {
    apiKey: localStorage.getItem("gemini_api_key") || "",
    chunkSize: parseInt(localStorage.getItem("rag_chunk_size")) || 500,
    chunkOverlap: parseInt(localStorage.getItem("rag_chunk_overlap")) || 50,
    topK: parseInt(localStorage.getItem("rag_top_k")) || 4,
    temperature: parseFloat(localStorage.getItem("rag_temperature")) || 0.3,
    showDebug: localStorage.getItem("rag_show_debug") === "true",
    
    // Ingestion state
    currentDocName: "",
    documentLoaded: false,
    vectorStoreIndexed: false,
    
    // Citation popover cache
    sourcesCache: {},
    drawerOpen: false
};

// DOM Elements
const elements = {
    // Screens
    welcomeContainer: document.getElementById("welcomeContainer"),
    chatContainer: document.getElementById("chatContainer"),
    
    // Welcome Elements
    dropZone: document.getElementById("dropZone"),
    fileInput: document.getElementById("fileInput"),
    loadingContainer: document.getElementById("loadingContainer"),
    loadingStatus: document.getElementById("loadingStatus"),
    apiKeyAlert: document.getElementById("apiKeyAlert"),
    alertConfigureBtn: document.getElementById("alertConfigureBtn"),
    welcomeSettingsBtn: document.getElementById("welcomeSettingsBtn"),
    welcomeFooter: document.getElementById("welcomeFooter"),
    
    // Chat Header
    activeFileName: document.getElementById("activeFileName"),
    changeDocBtn: document.getElementById("changeDocBtn"),
    debugToggleBtn: document.getElementById("debugToggleBtn"),
    settingsBtn: document.getElementById("settingsBtn"),
    
    // Chat Timeline
    chatMessages: document.getElementById("chatMessages"),
    chatInput: document.getElementById("chatInput"),
    sendChatBtn: document.getElementById("sendChatBtn"),
    
    // Debug Drawer
    debugDrawer: document.getElementById("debugDrawer"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    debugContent: document.getElementById("debugContent"),
    
    // Settings Modal
    settingsModal: document.getElementById("settingsModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    apiKeyInput: document.getElementById("apiKey"),
    toggleKeyBtn: document.getElementById("toggleKeyVisibility"),
    chunkSizeInput: document.getElementById("chunkSize"),
    chunkSizeVal: document.getElementById("chunkSizeVal"),
    chunkOverlapInput: document.getElementById("chunkOverlap"),
    chunkOverlapVal: document.getElementById("chunkOverlapVal"),
    topKInput: document.getElementById("topK"),
    topKVal: document.getElementById("topKVal"),
    temperatureInput: document.getElementById("temperature"),
    temperatureVal: document.getElementById("temperatureVal"),
    showDebugToggle: document.getElementById("showDebugToggle"),
    
    // Citation Modal
    citationModal: document.getElementById("citationModal"),
    closeCitationBtn: document.getElementById("closeCitationBtn"),
    citationTitle: document.getElementById("citationTitle"),
    citationScore: document.getElementById("citationScore"),
    citationDocSource: document.getElementById("citationDocSource"),
    citationRawContent: document.getElementById("citationRawContent"),
    toast: document.getElementById("toast")
};

// Server config check
STATE.serverHasKey = false;

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    syncUIFromState();
    setupEventListeners();
    fetchServerConfig();
    
    // Developer automated mock upload testing hook
    if (new URLSearchParams(window.location.search).get("mock_upload") === "true") {
        setTimeout(() => {
            const file = new File(["LangChain RAG document content."], "test.txt", {type: "text/plain"});
            uploadAndIndexFile(file);
        }, 1500);
    }
});

async function fetchServerConfig() {
    try {
        const res = await fetch("/api/config");
        if (res.ok) {
            const data = await res.json();
            STATE.serverHasKey = !!data.has_api_key;
        }
    } catch (e) {
        console.error("Failed to fetch server config:", e);
    }
    checkApiKeyStatus();
    syncUIFromState();
}

// Load state values into input selectors
function syncUIFromState() {
    if (STATE.apiKey) {
        elements.apiKeyInput.value = STATE.apiKey;
        elements.apiKeyInput.placeholder = "API Key saved locally";
    } else if (STATE.serverHasKey) {
        elements.apiKeyInput.value = "";
        elements.apiKeyInput.placeholder = "Configured on Server (env)";
    } else {
        elements.apiKeyInput.value = "";
        elements.apiKeyInput.placeholder = "Enter Gemini API Key";
    }
    elements.chunkSizeInput.value = STATE.chunkSize;
    elements.chunkSizeVal.textContent = STATE.chunkSize;
    elements.chunkOverlapInput.value = STATE.chunkOverlap;
    elements.chunkOverlapVal.textContent = STATE.chunkOverlap;
    elements.topKInput.value = STATE.topK;
    elements.topKVal.textContent = STATE.topK;
    elements.temperatureInput.value = STATE.temperature;
    elements.temperatureVal.textContent = STATE.temperature;
    elements.showDebugToggle.checked = STATE.showDebug;
    
    // Show/hide debug toggle button based on settings
    toggleDebugElements();
}

function checkApiKeyStatus() {
    if (!STATE.apiKey && !STATE.serverHasKey) {
        elements.apiKeyAlert.classList.remove("hidden");
    } else {
        elements.apiKeyAlert.classList.add("hidden");
    }
}

function toggleDebugElements() {
    if (STATE.showDebug) {
        elements.debugToggleBtn.classList.remove("hidden");
        if (STATE.drawerOpen) {
            elements.debugDrawer.classList.add("open");
            elements.chatContainer.classList.add("drawer-open");
        }
    } else {
        elements.debugToggleBtn.classList.add("hidden");
        elements.debugDrawer.classList.remove("open");
        elements.chatContainer.classList.remove("drawer-open");
    }
}

// Bind clicks & updates
function setupEventListeners() {
    // API Mask Toggle
    elements.toggleKeyBtn.addEventListener("click", () => {
        const type = elements.apiKeyInput.type === "password" ? "text" : "password";
        elements.apiKeyInput.type = type;
        const icon = elements.toggleKeyBtn.querySelector("i");
        icon.className = type === "password" ? "fa-solid fa-eye" : "fa-solid fa-eye-slash";
    });

    // Slider syncing
    elements.chunkSizeInput.addEventListener("input", (e) => { elements.chunkSizeVal.textContent = e.target.value; });
    elements.chunkOverlapInput.addEventListener("input", (e) => { elements.chunkOverlapVal.textContent = e.target.value; });
    elements.topKInput.addEventListener("input", (e) => { elements.topKVal.textContent = e.target.value; });
    elements.temperatureInput.addEventListener("input", (e) => { elements.temperatureVal.textContent = e.target.value; });

    // Modals Open triggers
    const openSettings = () => {
        elements.apiKeyInput.value = STATE.apiKey;
        elements.settingsModal.classList.remove("hidden");
    };
    elements.settingsBtn.addEventListener("click", openSettings);
    elements.welcomeSettingsBtn.addEventListener("click", openSettings);
    elements.alertConfigureBtn.addEventListener("click", openSettings);

    // Modal Close triggers
    elements.closeModalBtn.addEventListener("click", () => elements.settingsModal.classList.add("hidden"));
    elements.settingsModal.addEventListener("click", (e) => {
        if (e.target === elements.settingsModal) elements.settingsModal.classList.add("hidden");
    });

    // Save configuration settings
    elements.saveSettingsBtn.addEventListener("click", () => {
        STATE.apiKey = elements.apiKeyInput.value.trim();
        STATE.chunkSize = parseInt(elements.chunkSizeInput.value);
        STATE.chunkOverlap = parseInt(elements.chunkOverlapInput.value);
        STATE.topK = parseInt(elements.topKInput.value);
        STATE.temperature = parseFloat(elements.temperatureInput.value);
        STATE.showDebug = elements.showDebugToggle.checked;
        
        localStorage.setItem("gemini_api_key", STATE.apiKey);
        localStorage.setItem("rag_chunk_size", STATE.chunkSize);
        localStorage.setItem("rag_chunk_overlap", STATE.chunkOverlap);
        localStorage.setItem("rag_top_k", STATE.topK);
        localStorage.setItem("rag_temperature", STATE.temperature);
        localStorage.setItem("rag_show_debug", STATE.showDebug);
        
        elements.settingsModal.classList.add("hidden");
        checkApiKeyStatus();
        toggleDebugElements();
        showToast("Configurations saved successfully!", "success");
    });

    // Drag-and-drop File Upload
    elements.dropZone.addEventListener("click", () => elements.fileInput.click());
    elements.fileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) uploadAndIndexFile(e.target.files[0]);
    });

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
            uploadAndIndexFile(e.dataTransfer.files[0]);
        }
    });

    // Reset Chat Target Document
    elements.changeDocBtn.addEventListener("click", resetToWelcome);

    // Chat events
    elements.sendChatBtn.addEventListener("click", sendChatMessage);
    elements.chatInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendChatMessage();
        }
    });

    // Debug Drawer Open/Close
    elements.debugToggleBtn.addEventListener("click", () => {
        STATE.drawerOpen = !STATE.drawerOpen;
        if (STATE.drawerOpen) {
            elements.debugDrawer.classList.add("open");
            elements.chatContainer.classList.add("drawer-open");
        } else {
            elements.debugDrawer.classList.remove("open");
            elements.chatContainer.classList.remove("drawer-open");
        }
    });
    elements.closeDrawerBtn.addEventListener("click", () => {
        STATE.drawerOpen = false;
        elements.debugDrawer.classList.remove("open");
        elements.chatContainer.classList.remove("drawer-open");
    });

    // Close Citations modal
    elements.closeCitationBtn.addEventListener("click", () => {
        elements.citationModal.classList.add("hidden");
    });
    elements.citationModal.addEventListener("click", (e) => {
        if (e.target === elements.citationModal) elements.citationModal.classList.add("hidden");
    });
}

// --- Background RAG Pipeline Execution ---
async function uploadAndIndexFile(file) {
    if (!STATE.apiKey && !STATE.serverHasKey) {
        showToast("Gemini API Key is required. Please set it in Settings first.", "error");
        openSettings();
        return;
    }

    // Prepare transitions
    elements.dropZone.classList.add("hidden");
    elements.welcomeFooter.classList.add("hidden");
    elements.apiKeyAlert.classList.add("hidden");
    elements.loadingContainer.classList.remove("hidden");
    
    // 1. Upload & Chunk
    elements.loadingStatus.textContent = "Uploading & chunking document...";
    
    const formData = new FormData();
    formData.append("file", file);
    formData.append("chunk_size", STATE.chunkSize);
    formData.append("chunk_overlap", STATE.chunkOverlap);

    try {
        const uploadRes = await fetch("/api/upload", {
            method: "POST",
            body: formData
        });

        if (!uploadRes.ok) {
            const err = await uploadRes.json();
            throw new Error(err.detail || "Failed parsing/chunking document.");
        }

        const uploadData = await uploadRes.json();
        const chunksCount = uploadData.chunks_count;
        
        // 2. Vector Store Indexing
        elements.loadingStatus.textContent = `Indexing ${chunksCount} chunks into vector database...`;
        
        const indexRes = await fetch("/api/index", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: STATE.apiKey || null })
        });

        if (!indexRes.ok) {
            const err = await indexRes.json();
            throw new Error(err.detail || "Failed compiling vector store.");
        }

        // Setup Complete
        STATE.documentLoaded = true;
        STATE.vectorStoreIndexed = true;
        STATE.currentDocName = file.name;
        
        // Switch Screen displays
        elements.welcomeContainer.classList.add("hidden");
        elements.chatContainer.classList.remove("hidden");
        
        // Set Header active name
        elements.activeFileName.textContent = file.name;
        
        // Initialize conversational messages
        clearChatTimeline();
        appendSystemMessage(`Hello! I have loaded and indexed **${escapeHTML(file.name)}** into the local vector store (divided into ${chunksCount} chunks). Ask me anything about the content!`);
        
        showToast("RAG database created successfully!", "success");
        elements.chatInput.focus();

    } catch (e) {
        showToast(e.message, "error");
        restoreWelcomeUI();
    }
}

function restoreWelcomeUI() {
    elements.loadingContainer.classList.add("hidden");
    elements.dropZone.classList.remove("hidden");
    elements.welcomeFooter.classList.remove("hidden");
    checkApiKeyStatus();
}

function resetToWelcome() {
    STATE.documentLoaded = false;
    STATE.vectorStoreIndexed = false;
    STATE.currentDocName = "";
    STATE.sourcesCache = {};
    
    elements.chatContainer.classList.add("hidden");
    elements.welcomeContainer.classList.remove("hidden");
    restoreWelcomeUI();
    
    // Clear logs
    elements.debugContent.innerHTML = `
        <div class="empty-debug">
            <i class="fa-solid fa-code"></i>
            <p>Send a chat message to inspect the prompt structure, variables, and similarity contexts in real-time.</p>
        </div>
    `;
}

// --- Conversational QA Chat Logic ---
async function sendChatMessage() {
    if (!STATE.vectorStoreIndexed) return;
    
    const query = elements.chatInput.value.trim();
    if (!query) return;
    
    if (!STATE.apiKey && !STATE.serverHasKey) {
        showToast("API Key is missing. Add it in settings.", "error");
        return;
    }

    // Render User message
    appendChatBubble("user", query);
    elements.chatInput.value = "";
    elements.chatInput.style.height = "auto";
    
    // Add loader bubble
    const loadId = appendLoadingBubble();
    
    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: query,
                api_key: STATE.apiKey || null,
                temperature: STATE.temperature,
                top_k: STATE.topK
            })
        });

        removeBubble(loadId);

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.detail || "Chat generation failed");
        }

        const data = await response.json();
        
        // Render Bot response
        appendChatBubble("assistant", data.answer, data.sources);
        
        // Render debug log context in drawer
        renderDebugLogs(query, data);

    } catch (e) {
        removeBubble(loadId);
        appendChatBubble("assistant", `❌ Error during chatbot generation: ${e.message}`);
        showToast(e.message, "error");
    }
}

function appendChatBubble(sender, text, sources = []) {
    const bubbleDiv = document.createElement("div");
    bubbleDiv.className = `message ${sender}-msg`;
    const name = sender === "user" ? "You" : "RAG Assistant";
    
    // Generate pill citations
    let citationsHTML = "";
    if (sources && sources.length > 0) {
        const msgId = "msg-" + Math.random().toString(36).substr(2, 9);
        const pills = sources.map((src, index) => {
            const citId = `${msgId}-cit-${index}`;
            STATE.sourcesCache[citId] = src; // cache details
            return `<button class="citation-pill" onclick="openCitationModal('${citId}')"><i class="fa-solid fa-quote-left"></i> Chunk ${src.index}</button>`;
        }).join("");
        citationsHTML = `<div class="citations-wrapper">${pills}</div>`;
    }

    bubbleDiv.innerHTML = `
        <span class="msg-sender">${name}</span>
        <div class="msg-bubble">
            <div class="msg-text">${formatMarkdown(text)}</div>
            ${citationsHTML}
        </div>
    `;
    elements.chatMessages.appendChild(bubbleDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function appendLoadingBubble() {
    const id = "load-" + Date.now();
    const loadDiv = document.createElement("div");
    loadDiv.className = "message assistant-msg loading-msg";
    loadDiv.id = id;
    loadDiv.innerHTML = `
        <span class="msg-sender">RAG Assistant</span>
        <div class="msg-bubble">
            <div class="spinner-large" style="width:16px;height:16px;border-width:2px;margin-right:8px;display:inline-block;vertical-align:middle;"></div>
            <span>Generating answer from document context...</span>
        </div>
    `;
    elements.chatMessages.appendChild(loadDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
    return id;
}

function appendSystemMessage(text) {
    const sysDiv = document.createElement("div");
    sysDiv.className = "message system-msg";
    sysDiv.innerHTML = `
        <i class="fa-solid fa-circle-info"></i>
        <span>${text}</span>
    `;
    elements.chatMessages.appendChild(sysDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

function removeBubble(id) {
    const bubble = document.getElementById(id);
    if (bubble) bubble.remove();
}

function clearChatTimeline() {
    elements.chatMessages.innerHTML = "";
}

// --- Citation Modal Display ---
window.openCitationModal = function(citId) {
    const source = STATE.sourcesCache[citId];
    if (!source) return;

    elements.citationTitle.textContent = `Source Chunk #${source.index}`;
    elements.citationScore.textContent = `Similarity Score: ${source.score.toFixed(4)}`;
    elements.citationDocSource.textContent = `Document: ${source.source}`;
    elements.citationRawContent.textContent = source.content;
    
    elements.citationModal.classList.remove("hidden");
};

// --- Debug Drawer Rendering ---
function renderDebugLogs(query, data) {
    elements.debugContent.innerHTML = `
        <div class="debug-section">
            <div class="debug-title"><i class="fa-solid fa-gears"></i> Retrieval Parameters</div>
            <div class="debug-body">Model: gemini-1.5-flash
Embeddings: models/text-embedding-004
Chunk Size: ${STATE.chunkSize} chars
Chunk Overlap: ${STATE.chunkOverlap} chars
Retrieve Count (K): ${STATE.topK}
Temperature: ${STATE.temperature}</div>
        </div>

        <div class="debug-section">
            <div class="debug-title"><i class="fa-solid fa-magnifying-glass"></i> Input Query</div>
            <div class="debug-body">${escapeHTML(query)}</div>
        </div>

        <div class="debug-section">
            <div class="debug-title"><i class="fa-solid fa-bezier-curve"></i> Context Node Matches</div>
            <div class="debug-body">${data.sources.map(src => `[Chunk #${src.index} - Match Score: ${src.score.toFixed(4)}]\n${src.content}`).join("\n\n---\n\n")}</div>
        </div>

        <div class="debug-section">
            <div class="debug-title"><i class="fa-solid fa-terminal"></i> Injected Prompt</div>
            <div class="debug-body">${escapeHTML(data.prompt)}</div>
        </div>
    `;
}

// --- Utilities ---
function showToast(message, type = "info") {
    elements.toast.textContent = message;
    elements.toast.className = `toast show ${type}`;
    elements.toast.classList.remove("hidden");
    
    setTimeout(() => {
        elements.toast.classList.remove("show");
        setTimeout(() => {
            elements.toast.classList.add("hidden");
        }, 300);
    }, 4000);
}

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

function formatMarkdown(text) {
    let formatted = escapeHTML(text);
    
    // Headers
    formatted = formatted.replace(/^### (.*?)$/gm, '<h4>$1</h4>');
    formatted = formatted.replace(/^## (.*?)$/gm, '<h3>$1</h3>');
    formatted = formatted.replace(/^# (.*?)$/gm, '<h2>$1</h2>');
    
    // Bold & Italics
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Codes
    formatted = formatted.replace(/`(.*?)`/g, '<code class="inline-code">$1</code>');
    
    // Lists
    formatted = formatted.replace(/^\s*-\s+(.*?)$/gm, '<li>$1</li>');
    formatted = formatted.replace(/(<li>.*?<\/li>)+/gs, '<ul>$&</ul>');

    // Paragraph breaks
    formatted = formatted.replace(/\n\n/g, '<br><br>');
    return formatted;
}
