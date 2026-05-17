// DOM Elements
const micBtn = document.getElementById('micBtn');
const statusText = document.getElementById('statusText');
const originalTextEl = document.getElementById('originalText');
const translatedTextEl = document.getElementById('translatedText');
const sourceLangSelect = document.getElementById('sourceLang');
const ttsToggle = document.getElementById('ttsToggle');

// State
let isListening = false;
let recognition;
let currentTranscript = '';
let translateTimeout;

// Initialize Speech Recognition
function initSpeechRecognition() {
    window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!window.SpeechRecognition) {
        alert("Tu navegador no soporta la API de reconocimiento de voz. Por favor usa Google Chrome.");
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = sourceLangSelect.value; // Default

    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add('listening');
        statusText.textContent = "Escuchando...";
        statusText.classList.add('active');
        originalTextEl.classList.remove('placeholder');
        translatedTextEl.classList.remove('placeholder');
        if (originalTextEl.textContent === 'Esperando a que hables...') {
            originalTextEl.textContent = '';
            translatedTextEl.textContent = '';
        }
    };

    recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        // Display interim and final results
        currentTranscript = finalTranscript + interimTranscript;
        originalTextEl.textContent = currentTranscript;

        // Debounce translation to avoid spamming the API on every interim word
        clearTimeout(translateTimeout);
        if (currentTranscript.trim().length > 0) {
            translateTimeout = setTimeout(() => {
                translateText(currentTranscript);
            }, 800); // Translate after 800ms of pause
        }
        
        // If we got a final phrase, let's trigger translation immediately and speak it
        if (finalTranscript.trim().length > 0) {
            clearTimeout(translateTimeout);
            translateText(finalTranscript, true);
        }
    };

    recognition.onerror = (event) => {
        console.error("Error de reconocimiento de voz:", event.error);
        // Si el error NO es 'not-allowed' (permiso denegado), intentamos seguir escuchando
        if (event.error === 'not-allowed') {
            stopListening();
            statusText.textContent = "Permiso de micrófono denegado.";
        }
    };

    recognition.onend = () => {
        // If it stopped but we still want to listen, aggressively restart it
        if (isListening) {
            setTimeout(() => {
                if (isListening) {
                    try {
                        recognition.start();
                    } catch (e) {
                        console.error("Error al reiniciar reconocimiento:", e);
                    }
                }
            }, 250); // Pequeña pausa para evitar que el navegador colapse
        } else {
            micBtn.classList.remove('listening');
            statusText.textContent = "Presiona el micrófono para comenzar";
            statusText.classList.remove('active');
        }
    };
}

// Translation API (MyMemory Free Endpoint)
async function translateText(text, isFinal = false) {
    const sl = sourceLangSelect.value.substring(0, 2); // e.g. 'en', 'fr', 'pt'
    const tl = 'es'; // Target is always Spanish
    
    try {
        // Mostrar indicador visual de carga
        translatedTextEl.style.opacity = '0.5';
        
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sl}|${tl}`;
        const response = await fetch(url);
        const data = await response.json();
        
        translatedTextEl.style.opacity = '1';

        if (data && data.responseData && data.responseData.translatedText) {
            const translatedPhrase = data.responseData.translatedText;
            translatedTextEl.textContent = translatedPhrase;
            
            // If it's a final phrase and TTS is enabled, speak it
            if (isFinal && ttsToggle.checked) {
                speakText(translatedPhrase);
            }
        } else {
            translatedTextEl.textContent = "No se pudo traducir...";
        }
    } catch (error) {
        translatedTextEl.style.opacity = '1';
        console.error("Error al traducir:", error);
        translatedTextEl.textContent = "Error de red: " + error.message;
    }
}

// Text to Speech
function speakText(text) {
    if (!window.speechSynthesis) return;

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES'; // Spanish pronunciation
    
    // Try to find a good Spanish voice
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find(voice => voice.lang.startsWith('es'));
    if (spanishVoice) {
        utterance.voice = spanishVoice;
    }

    utterance.rate = 1.0; // Normal speed
    utterance.pitch = 1.0;

    window.speechSynthesis.speak(utterance);
}

// Event Listeners
micBtn.addEventListener('click', () => {
    // Desbloquear audio en iOS (debe hacerse en una acción del usuario)
    if (window.speechSynthesis) {
        const unlockAudio = new SpeechSynthesisUtterance('');
        window.speechSynthesis.speak(unlockAudio);
    }

    if (isListening) {
        stopListening();
    } else {
        startListening();
    }
});

sourceLangSelect.addEventListener('change', () => {
    if (recognition) {
        recognition.lang = sourceLangSelect.value;
        if (isListening) {
            // Restart with new language
            stopListening();
            setTimeout(startListening, 500);
        }
    }
});

function startListening() {
    if (!recognition) initSpeechRecognition();
    
    if (recognition) {
        try {
            recognition.start();
        } catch (e) {
            console.error(e);
        }
    }
}

function stopListening() {
    isListening = false;
    if (recognition) {
        recognition.stop();
    }
    window.speechSynthesis.cancel(); // Stop talking if it is
}

// Initialize voices early so they are loaded when needed
if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
    };
}
