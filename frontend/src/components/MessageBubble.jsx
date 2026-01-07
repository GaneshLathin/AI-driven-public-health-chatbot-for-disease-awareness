import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { User, Bot, Volume2, Square } from 'lucide-react';

const MessageBubble = ({ message, isTyping }) => {
    const isUser = message.isUser;
    const isError = message.isError;
    const [isSpeaking, setIsSpeaking] = React.useState(false);
    const [voices, setVoices] = React.useState([]);

    React.useEffect(() => {
        const loadVoices = () => {
            const availableVoices = window.speechSynthesis.getVoices();
            setVoices(availableVoices);
        };

        loadVoices();

        // Some browsers load voices asynchronously
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
            window.speechSynthesis.onvoiceschanged = loadVoices;
        }
    }, []);

    const handleSpeak = async () => {
        const { stripMarkdown } = await import('../utils/textUtils');

        if (isSpeaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
        } else {
            // Strip markdown for cleaner speech
            const cleanText = stripMarkdown(message.text);
            const utterance = new SpeechSynthesisUtterance(cleanText);

            // Try to find a good English voice
            const preferredVoice = voices.find(voice =>
                voice.name.includes("Google US English") ||
                voice.name.includes("Microsoft Zira") ||
                (voice.lang.startsWith('en') && !voice.name.includes("Microsoft David")) // Avoid David if possible, Zira is often clearer
            ) || voices.find(voice => voice.lang.startsWith('en'));

            if (preferredVoice) {
                utterance.voice = preferredVoice;
            }

            utterance.onend = () => setIsSpeaking(false);
            utterance.onerror = (e) => {
                console.error("Speech synthesis error:", e);
                setIsSpeaking(false);
            };

            window.speechSynthesis.speak(utterance);
            setIsSpeaking(true);
        }
    };

    return (
        <div className={`flex gap-4 px-4 sm:px-6 md:px-8 lg:px-12 py-6 ${isUser ? 'bg-white' : 'bg-gradient-to-r from-cyan-50/50 to-blue-50/50'
            } transition-all duration-300`}>
            <div className="w-full max-w-4xl mx-auto flex gap-4">
                {/* Avatar */}
                <div className={`flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center ${isUser
                    ? 'bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg'
                    : 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg'
                    }`}>
                    {isUser ? (
                        <User className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                    ) : (
                        <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                    )}
                </div>

                {/* Message Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                        <div className="font-semibold text-gray-800 text-sm sm:text-base">
                            {isUser ? 'You' : 'HealthBot AI'}
                        </div>
                        {!isUser && !isTyping && !isError && (
                            <button
                                onClick={handleSpeak}
                                className={`p-1 rounded-full transition-colors ${isSpeaking ? 'text-cyan-600 bg-cyan-100' : 'text-gray-400 hover:text-cyan-600 hover:bg-gray-100'}`}
                                title={isSpeaking ? "Stop reading" : "Read aloud"}
                            >
                                {isSpeaking ? <Square className="w-4 h-4 fill-current" /> : <Volume2 className="w-4 h-4" />}
                            </button>
                        )}
                    </div>
                    <div className={`prose prose-sm sm:prose-base max-w-none ${isError ? 'text-red-600' : 'text-gray-800'
                        }`}>
                        {message.image && (
                            <img src={message.image} alt="Uploaded attachment" className="max-w-xs rounded-lg mb-2 border border-gray-200" />
                        )}
                        {isTyping ? (
                            <div className="flex items-center gap-1">
                                <span className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                <span className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                <span className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                            </div>
                        ) : (
                            <div className="leading-relaxed">
                                {isUser ? (
                                    <p className="whitespace-pre-wrap">{message.text}</p>
                                ) : (
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {message.text}
                                    </ReactMarkdown>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div >
    );
};

export default MessageBubble;