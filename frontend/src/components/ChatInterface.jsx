import React, { useState, useRef, useEffect } from 'react';
import MessageBubble from './MessageBubble';
import { Send, Bot, Sparkles, Heart, Shield, Activity, Menu, X, Paperclip, Mic, MicOff, LogOut, MessageSquare } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const ChatInterface = () => {
    const { user, logout } = useAuth();
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Chat History State
    const [chats, setChats] = useState([]);
    const [currentChatId, setCurrentChatId] = useState(null);

    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const recognitionRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Load user's chats on mount
    useEffect(() => {
        if (user) {
            loadChats();
        } else {
            setChats([]);
            setMessages([]); // Clear messages on logout/switch to guest
        }
    }, [user]);

    const loadChats = async () => {
        try {
            const response = await axios.get('/api/chats');
            setChats(response.data);
        } catch (error) {
            console.error("Error loading chats:", error);
        }
    };

    const loadChatHistory = async (chatId) => {
        try {
            setLoading(true);
            const response = await axios.get(`/api/chats/${chatId}`);
            // Transform backend messages to frontend format
            const formattedMessages = response.data.map(msg => ({
                text: msg.content,
                isUser: msg.is_user
            }));
            setMessages(formattedMessages);
            setCurrentChatId(chatId);
            setSidebarOpen(false); // Close sidebar on mobile after selection
        } catch (error) {
            console.error("Error loading chat history:", error);
        } finally {
            setLoading(false);
        }
    };

    const startNewChat = () => {
        setMessages([{
            text: "Hello! I'm your AI Public Health Assistant. I'm here to help you with health information, symptoms, prevention strategies, and general wellness advice. How can I assist you today?",
            isUser: false
        }]);
        setCurrentChatId(null);
        setSidebarOpen(false);
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
        }
    }, [inputText]);

    const startListening = () => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const recognition = new SpeechRecognition();
            recognition.continuous = false;
            recognition.lang = 'en-US';
            recognition.interimResults = false;

            recognition.onstart = () => {
                setIsListening(true);
            };

            recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                setInputText(prev => prev + (prev ? " " : "") + transcript);
            };

            recognition.onerror = (event) => {
                console.error("Speech recognition error", event.error);
                setIsListening(false);
            };

            recognition.onend = () => {
                setIsListening(false);
            };

            recognitionRef.current = recognition;
            recognition.start();
        } else {
            alert("Speech recognition is not supported in this browser.");
        }
    };

    const stopListening = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
            setIsListening(false);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewUrl(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const clearFile = () => {
        setSelectedFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleSend = async () => {
        if ((!inputText.trim() && !selectedFile) || loading) return;

        const userMessage = {
            text: inputText,
            isUser: true,
            image: previewUrl
        };
        // Optimistic update
        setMessages(prev => [...prev, userMessage]);

        const currentInput = inputText;
        const currentFile = selectedFile;

        setInputText("");
        clearFile();
        setLoading(true);

        try {
            const formData = new FormData();
            formData.append('message', currentInput || (currentFile ? "Analyze this image" : ""));
            if (currentFile) {
                formData.append('file', currentFile);
            }
            if (currentChatId) {
                formData.append('chat_id', currentChatId);
            }

            if (!user) {
                const historyPayload = messages.map(m => ({
                    text: m.text,
                    isUser: m.isUser
                }));
                formData.append('history', JSON.stringify(historyPayload));
            }

            const response = await axios.post('/api/chat', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                }
            });

            const data = response.data;
            const botMessage = { text: data.response, isUser: false };
            setMessages(prev => [...prev, botMessage]);

            // If this was a new chat, update current ID and refresh list
            if (!currentChatId && data.chat_id) {
                setCurrentChatId(data.chat_id);
                loadChats(); // Refresh sidebar to show new chat title
            }

        } catch (error) {
            console.error("Error sending message:", error);
            setMessages(prev => [...prev, {
                text: "I apologize, but I'm having trouble connecting right now. Please check your connection and try again in a moment.",
                isUser: false,
                isError: true
            }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const quickPrompts = [
        { icon: Activity, text: "What are common flu symptoms?" },
        { icon: Shield, text: "How can I boost my immunity?" },
        { icon: Heart, text: "Tips for heart health" },
    ];

    return (
        <div className="flex h-screen bg-white overflow-hidden">
            {/* Sidebar - Mobile */}
            <div className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)}></div>
                <div className={`absolute left-0 top-0 h-full w-64 bg-gradient-to-b from-gray-900 to-gray-800 shadow-2xl transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                    <div className="p-4 border-b border-gray-700 flex justify-between items-center">
                        <h2 className="text-white font-bold text-lg">Menu</h2>
                        <button onClick={() => setSidebarOpen(false)} className="text-gray-400 hover:text-white">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="p-4 space-y-2">
                        <button onClick={startNewChat} className="w-full text-left px-4 py-3 text-white bg-cyan-600 rounded-lg transition-colors flex items-center gap-3">
                            <Sparkles className="w-4 h-4" />
                            <span>New Chat</span>
                        </button>
                        <div className="pt-4">
                            <div className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3 px-2">Recent Chats</div>
                            <div className="space-y-1 max-h-[60vh] overflow-y-auto">
                                {chats.map(chat => (
                                    <button
                                        key={chat.id}
                                        onClick={() => loadChatHistory(chat.id)}
                                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm flex items-center gap-2 ${currentChatId === chat.id ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-700'}`}
                                    >
                                        <MessageSquare className="w-4 h-4 shrink-0" />
                                        <span className="truncate">{chat.title}</span>
                                    </button>
                                ))}
                                {chats.length === 0 && (
                                    <div className="px-3 text-gray-500 text-sm italic">No recent chats</div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-700 bg-gray-900">
                        {user ? (
                            <button onClick={logout} className="w-full text-left px-4 py-2 text-red-400 hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2">
                                <LogOut className="w-4 h-4" />
                                <span>Sign Out</span>
                            </button>
                        ) : (
                            <a href="/login" className="w-full text-left px-4 py-2 text-cyan-400 hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2">
                                <LogOut className="w-4 h-4" />
                                <span>Sign In</span>
                            </a>
                        )}
                    </div>
                </div>
            </div>

            {/* Sidebar - Desktop */}
            <div className="hidden lg:flex w-64 bg-gradient-to-b from-gray-900 to-gray-800 flex-col">
                <div className="p-4 border-b border-gray-700">
                    <button onClick={startNewChat} className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white px-4 py-3 rounded-xl font-medium transition-all duration-200 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl">
                        <Sparkles className="w-4 h-4" />
                        New Chat
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-gray-700">
                    <div className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3 px-2">Recent Chats</div>
                    <div className="space-y-1">
                        {chats.map(chat => (
                            <button
                                key={chat.id}
                                onClick={() => loadChatHistory(chat.id)}
                                className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm flex items-center gap-2 ${currentChatId === chat.id ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-700'}`}
                            >
                                <MessageSquare className="w-4 h-4 shrink-0" />
                                <span className="truncate">{chat.title}</span>
                            </button>
                        ))}
                        {chats.length === 0 && (
                            <div className="px-3 text-gray-500 text-sm italic">No recent chats</div>
                        )}
                    </div>
                </div>
                <div className="p-4 border-t border-gray-700 bg-gray-900">
                    {user ? (
                        <button onClick={logout} className="w-full text-left px-3 py-2 text-red-400 hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2 text-sm">
                            <LogOut className="w-4 h-4" />
                            <span>Sign Out</span>
                        </button>
                    ) : (
                        <div className="space-y-3">
                            <div className="px-3 py-2 bg-gray-800 rounded-lg border border-gray-700">
                                <p className="text-xs text-gray-400 mb-1">Guest Mode</p>
                                <p className="text-[10px] text-gray-500">Chat history is not saved.</p>
                            </div>
                            <a href="/login" className="w-full text-left px-3 py-2 text-cyan-400 hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2 text-sm">
                                <LogOut className="w-4 h-4" />
                                <span>Sign In</span>
                            </a>
                        </div>
                    )}
                    <div className="text-gray-500 text-xs mt-2 text-center">HealthBot AI v2.0</div>
                </div>
            </div>

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col h-screen">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 px-4 py-3 sm:py-4 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                        <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-600 hover:text-gray-900">
                            <Menu className="w-6 h-6" />
                        </button>
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
                                <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                            </div>
                            <div>
                                <h1 className="text-base sm:text-lg font-bold text-gray-900">HealthBot AI</h1>
                                <p className="text-xs sm:text-sm text-gray-500 flex items-center gap-2">
                                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                    Always here to help
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button className="hidden sm:flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                            <Shield className="w-4 h-4" />
                            <span className="hidden md:inline">Secure</span>
                        </button>
                    </div>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto">
                    {messages.length === 0 ? (
                        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
                            <div className="text-center mb-12">
                                <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-full shadow-2xl mb-6">
                                    <Bot className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
                                </div>
                                <h2 className="text-2xl sm:text-4xl font-bold text-gray-900 mb-3">
                                    Welcome to HealthBot AI
                                </h2>
                                <p className="text-sm sm:text-lg text-gray-600 max-w-2xl mx-auto">
                                    Your trusted companion for health information and wellness guidance
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-8">
                                {quickPrompts.map((prompt, index) => (
                                    <button
                                        key={index}
                                        onClick={() => setInputText(prompt.text)}
                                        className="flex flex-col items-start gap-3 p-4 sm:p-5 bg-gradient-to-br from-gray-50 to-gray-100 hover:from-cyan-50 hover:to-blue-50 border border-gray-200 hover:border-cyan-300 rounded-2xl transition-all duration-300 hover:shadow-lg group"
                                    >
                                        <div className="w-8 h-8 bg-white group-hover:bg-gradient-to-br group-hover:from-cyan-500 group-hover:to-blue-600 rounded-lg flex items-center justify-center transition-all duration-300 shadow-sm">
                                            <prompt.icon className="w-4 h-4 text-gray-700 group-hover:text-white transition-colors" />
                                        </div>
                                        <span className="text-sm font-medium text-gray-700 group-hover:text-gray-900 text-left">
                                            {prompt.text}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <>
                            {messages.map((msg, index) => (
                                <MessageBubble key={index} message={msg} loading={loading && index === messages.length - 1} />
                            ))}
                            {loading && <MessageBubble message={{ isUser: false }} isTyping={true} />}
                        </>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-gray-200 bg-white p-4 sm:p-6">
                    <div className="max-w-4xl mx-auto">
                        {previewUrl && (
                            <div className="mb-4 relative inline-block">
                                <img src={previewUrl} alt="Preview" className="h-20 w-auto rounded-lg border border-gray-200" />
                                <button
                                    onClick={clearFile}
                                    className="absolute -top-2 -right-2 bg-gray-900 text-white rounded-full p-1 hover:bg-black"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        )}
                        <div className="flex items-end gap-2 sm:gap-3 bg-gray-50 rounded-2xl sm:rounded-3xl border border-gray-200 focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-100 transition-all duration-200 p-2 sm:p-3">
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileSelect}
                                accept="image/*"
                                className="hidden"
                            />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2 sm:p-3 text-gray-500 hover:text-cyan-600 hover:bg-gray-200 rounded-xl transition-colors"
                                title="Attach image"
                            >
                                <Paperclip className="w-5 h-5" />
                            </button>
                            <button
                                onClick={isListening ? stopListening : startListening}
                                className={`p-2 sm:p-3 rounded-xl transition-colors ${isListening
                                    ? 'text-red-500 bg-red-100 hover:bg-red-200 animate-pulse'
                                    : 'text-gray-500 hover:text-cyan-600 hover:bg-gray-200'
                                    }`}
                                title={isListening ? "Stop listening" : "Voice input"}
                            >
                                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                            </button>
                            <textarea
                                ref={textareaRef}
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="Ask me anything or analyze an image..."
                                rows="1"
                                className="flex-1 resize-none bg-transparent px-2 sm:px-3 py-2 focus:outline-none text-gray-900 placeholder-gray-500 text-sm sm:text-base max-h-[200px]"
                                style={{ minHeight: '40px' }}
                            />
                            <button
                                onClick={handleSend}
                                disabled={loading || (!inputText.trim() && !selectedFile)}
                                className={`flex-shrink-0 p-2 sm:p-3 rounded-xl sm:rounded-2xl transition-all duration-200 ${loading || (!inputText.trim() && !selectedFile)
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95'
                                    }`}
                            >
                                <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                            </button>
                        </div>
                        <p className="text-xs text-gray-500 text-center mt-3 px-2">
                            HealthBot AI can make mistakes. Always verify important health information with healthcare professionals.
                        </p>
                    </div>
                </div>
            </div>
        </div >
    );
}
export default ChatInterface;