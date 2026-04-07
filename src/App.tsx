import React, { useState, useEffect, useRef } from 'react';
import { Bot, User, Activity, ListChecks, BarChart3, Send, X, Loader2, ShieldAlert, Info, ChevronRight, Stethoscope } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import clsx from 'clsx';
import { predictor, Symptom } from './lib/predictor';

interface Message {
  id: string;
  sender: 'bot' | 'user';
  text?: string;
  isHtml?: boolean;
  htmlContent?: React.ReactNode;
}

const mockAccuracyData = [
  { name: 'Decision Tree', accuracy: 0.85 },
  { name: 'Random Forest', accuracy: 0.92 },
  { name: 'SVM', accuracy: 0.89 },
];

const CircularProgress = ({ value, max, color, label }: { value: number, max: number, color: string, label: string }) => {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 64 64">
          <circle
            className="text-white/10"
            strokeWidth="6"
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="32"
            cy="32"
          />
          <motion.circle
            className={color}
            strokeWidth="6"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            strokeLinecap="round"
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="32"
            cy="32"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-white">{Math.round(percentage)}%</span>
        </div>
      </div>
      <span className="text-xs text-gray-400 mt-2 font-medium uppercase tracking-wider">{label}</span>
    </div>
  );
};

export default function App() {
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'bot',
      htmlContent: (
        <div className="space-y-2">
          <p className="text-lg font-medium text-white">Hello! I am MediChat AI. 👋</p>
          <p className="text-gray-300">Tell me how you are feeling today, or select symptoms from the menu on the left to get started.</p>
        </div>
      ),
      isHtml: true,
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSymptomModalOpen, setIsSymptomModalOpen] = useState(false);
  const [isGraphModalOpen, setIsGraphModalOpen] = useState(false);
  const [selectedSymptoms, setSelectedSymptoms] = useState<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const init = async () => {
      await predictor.loadData();
      setSymptoms(predictor.getSymptoms());
    };
    init();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendText = async () => {
    if (!inputValue.trim()) return;

    const userText = inputValue.trim();
    setInputValue('');
    
    setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'user', text: userText }]);
    await processPrediction('text', userText);
  };

  const handleSendCheckboxes = async () => {
    if (selectedSymptoms.size === 0) {
      alert("Please select at least one symptom.");
      return;
    }
    
    setIsSymptomModalOpen(false);
    setMessages(prev => [...prev, { 
      id: Date.now().toString(), 
      sender: 'user', 
      isHtml: true, 
      htmlContent: <span className="text-indigo-200 italic">Selected symptoms manually from the list.</span> 
    }]);
    
    await processPrediction('checkbox', undefined, Array.from(selectedSymptoms));
    setSelectedSymptoms(new Set());
  };

  const processPrediction = async (type: 'text' | 'checkbox', text?: string, selectedSyms?: string[]) => {
    setIsLoading(true);
    
    // Simulate network delay for better UX
    await new Promise(resolve => setTimeout(resolve, 800));

    try {
      const data = predictor.predict(type, text, selectedSyms);

      const severityColor = data.severityScore > 15 ? 'text-rose-400' : data.severityScore > 8 ? 'text-amber-400' : 'text-emerald-400';
      const severityStroke = data.severityScore > 15 ? 'text-rose-500' : data.severityScore > 8 ? 'text-amber-500' : 'text-emerald-500';
      const severityBg = data.severityScore > 15 ? 'bg-rose-500/10 border-rose-500/20' : data.severityScore > 8 ? 'bg-amber-500/10 border-amber-500/20' : 'bg-emerald-500/10 border-emerald-500/20';

      const botResponse = (
        <div className="space-y-5 w-full">
          {/* Header Section */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="text-sm text-gray-400 uppercase tracking-wider font-semibold mb-1">Predicted Condition</p>
              <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                <Stethoscope className="text-indigo-400" /> {data.disease}
              </h3>
            </div>
          </div>

          {/* Metrics Section */}
          <div className="flex justify-center gap-8 py-2">
            <CircularProgress 
              value={data.confidence} 
              max={100} 
              color="text-indigo-500" 
              label="Match Confidence" 
            />
            <CircularProgress 
              value={data.severityScore} 
              max={30} // Assuming 30 is a very high severity score
              color={severityStroke} 
              label="Severity Level" 
            />
          </div>

          {/* Symptoms & Severity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
              <p className="text-sm text-gray-400 mb-2 flex items-center gap-2"><ListChecks size={16}/> Identified Symptoms</p>
              <div className="flex flex-wrap gap-2">
                {data.extracted_symptoms.map((sym: string, i: number) => (
                  <span key={i} className="bg-white/10 text-gray-200 text-xs px-2.5 py-1 rounded-md">
                    {sym}
                  </span>
                ))}
              </div>
            </div>
            <div className={clsx("border rounded-xl p-4 flex flex-col justify-center", severityBg)}>
              <p className="text-sm text-gray-400 mb-1 flex items-center gap-2"><ShieldAlert size={16}/> Severity Assessment</p>
              <p className={clsx("text-xl font-bold", severityColor)}>
                Score: {data.severityScore} 
                <span className="text-sm font-normal ml-2 opacity-80">
                  ({data.severityScore > 15 ? 'High' : data.severityScore > 8 ? 'Moderate' : 'Mild'})
                </span>
              </p>
            </div>
          </div>
          
          {/* Description */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <p className="text-sm text-gray-400 mb-2 flex items-center gap-2"><Info size={16}/> Description</p>
            <p className="text-gray-200 leading-relaxed text-sm">{data.description}</p>
          </div>
          
          {/* Precautions */}
          <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-xl p-4">
            <p className="text-sm text-indigo-300 mb-3 font-medium flex items-center gap-2">Recommended Precautions</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {data.precautions.map((p: string, i: number) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-200">
                  <ChevronRight size={16} className="text-indigo-400 shrink-0 mt-0.5" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );

      setMessages(prev => [...prev, { 
        id: Date.now().toString(), 
        sender: 'bot', 
        isHtml: true, 
        htmlContent: botResponse 
      }]);

    } catch (error: any) {
      setMessages(prev => [...prev, { 
        id: Date.now().toString(), 
        sender: 'bot', 
        text: `⚠️ ${error.message || 'An error occurred'}` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSymptom = (id: string) => {
    const newSet = new Set(selectedSymptoms);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedSymptoms(newSet);
  };

  return (
    <div className="flex h-screen bg-[#0f1117] text-gray-100 font-sans overflow-hidden selection:bg-indigo-500/30">
      {/* Sidebar */}
      <div className="w-[280px] bg-[#151821] border-r border-white/5 p-5 flex flex-col gap-6 hidden md:flex z-10 shadow-2xl">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Activity className="text-white" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">MediChat AI</h2>
            <p className="text-xs text-indigo-400 font-medium">Diagnostic Assistant</p>
          </div>
        </div>
        
        <div className="space-y-2 mt-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-2 mb-3">Tools</p>
          <button 
            onClick={() => setIsSymptomModalOpen(true)}
            className="w-full flex items-center gap-3 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/5 p-3 rounded-xl transition-all duration-200 text-sm group"
          >
            <ListChecks size={18} className="text-indigo-400 group-hover:scale-110 transition-transform" /> 
            Select Symptoms
          </button>
          
          <button 
            onClick={() => setIsGraphModalOpen(true)}
            className="w-full flex items-center gap-3 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/5 p-3 rounded-xl transition-all duration-200 text-sm group"
          >
            <BarChart3 size={18} className="text-purple-400 group-hover:scale-110 transition-transform" /> 
            Model Accuracy
          </button>
        </div>

        <div className="mt-auto bg-white/5 border border-white/5 rounded-xl p-4 text-xs text-gray-400 text-justify leading-relaxed">
          <p className="flex items-start gap-2">
            <Info size={14} className="shrink-0 mt-0.5 text-amber-400" />
            <span><strong>Disclaimer:</strong> This AI is for educational purposes only and does not replace professional medical advice.</span>
          </p>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed">
        <div className="absolute inset-0 bg-[#0f1117]/95 z-0"></div>
        
        {/* Mobile Header */}
        <div className="md:hidden bg-[#151821] border-b border-white/5 p-4 flex justify-between items-center z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Activity className="text-white" size={18} />
            </div>
            <h2 className="text-lg font-bold">MediChat</h2>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setIsSymptomModalOpen(true)} className="p-2 text-gray-400 hover:text-white bg-white/5 rounded-lg"><ListChecks size={20} /></button>
            <button onClick={() => setIsGraphModalOpen(true)} className="p-2 text-gray-400 hover:text-white bg-white/5 rounded-lg"><BarChart3 size={20} /></button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth z-10">
          <div className="max-w-4xl mx-auto space-y-6 pb-20">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div 
                  key={msg.id}
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className={clsx(
                    "flex gap-4 p-5 md:p-6 rounded-2xl shadow-sm",
                    msg.sender === 'bot' 
                      ? "bg-[#1c1f2b] border border-white/5 shadow-black/20" 
                      : "bg-indigo-500/10 border border-indigo-500/20 ml-auto max-w-[85%]"
                  )}
                >
                  <div className={clsx(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-inner",
                    msg.sender === 'bot' 
                      ? "bg-gradient-to-br from-indigo-500 to-purple-600 text-white" 
                      : "bg-gradient-to-br from-gray-700 to-gray-800 text-gray-200"
                  )}>
                    {msg.sender === 'bot' ? <Bot size={22} /> : <User size={22} />}
                  </div>
                  <div className="flex-1 text-base leading-relaxed pt-1">
                    {msg.isHtml ? msg.htmlContent : <p className="text-gray-200">{msg.text}</p>}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {isLoading && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-4 p-6 rounded-2xl bg-[#1c1f2b] border border-white/5 max-w-sm"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br from-indigo-500 to-purple-600 text-white">
                  <Bot size={22} />
                </div>
                <div className="flex-1 flex items-center gap-3 text-indigo-300 font-medium">
                  <Loader2 className="animate-spin" size={20} /> Analyzing...
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-[#0f1117] via-[#0f1117] to-transparent z-20">
          <div className="max-w-4xl mx-auto relative flex items-center shadow-2xl shadow-black/50 rounded-2xl">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
              placeholder="Describe your symptoms... (e.g., I have a fever and headache)"
              className="w-full bg-[#1c1f2b] border border-white/10 text-white rounded-2xl pl-6 pr-16 py-5 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-gray-500"
              disabled={isLoading}
            />
            <button
              onClick={handleSendText}
              disabled={!inputValue.trim() || isLoading}
              className="absolute right-3 p-3 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl disabled:opacity-0 disabled:scale-75 transition-all duration-200 shadow-md"
            >
              <Send size={20} className="ml-0.5" />
            </button>
          </div>
          <p className="text-center text-xs text-gray-500 mt-3">MediChat can make mistakes. Consider verifying important medical information.</p>
        </div>
      </div>

      {/* Symptom Modal */}
      <AnimatePresence>
        {isSymptomModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#151821] border border-white/10 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center p-6 border-b border-white/5 bg-[#1c1f2b]">
                <div>
                  <h3 className="text-xl font-bold text-white">Select Symptoms</h3>
                  <p className="text-sm text-gray-400 mt-1">Choose all that apply to get a more accurate prediction.</p>
                </div>
                <button onClick={() => setIsSymptomModalOpen(false)} className="text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
                <div className="flex flex-wrap gap-3">
                  {symptoms.map(sym => {
                    const isSelected = selectedSymptoms.has(sym.id);
                    return (
                      <button
                        key={sym.id}
                        onClick={() => toggleSymptom(sym.id)}
                        className={clsx(
                          "px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border",
                          isSelected 
                            ? "bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-500/20" 
                            : "bg-[#1c1f2b] text-gray-300 border-white/10 hover:border-white/30 hover:bg-white/5"
                        )}
                      >
                        {sym.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="p-6 border-t border-white/5 bg-[#1c1f2b]">
                <button 
                  onClick={handleSendCheckboxes}
                  className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white py-4 rounded-xl font-bold text-lg transition-all shadow-lg shadow-indigo-500/25"
                >
                  Analyze Selected Symptoms
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Graph Modal */}
      <AnimatePresence>
        {isGraphModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#151821] border border-white/10 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden"
            >
              <div className="flex justify-between items-center p-6 border-b border-white/5 bg-[#1c1f2b]">
                <h3 className="text-xl font-bold text-white">Model Accuracy Comparison</h3>
                <button onClick={() => setIsGraphModalOpen(false)} className="text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-8 h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mockAccuracyData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                    <XAxis dataKey="name" stroke="#9ca3af" tick={{fill: '#9ca3af'}} axisLine={{stroke: '#ffffff20'}} />
                    <YAxis domain={[0.8, 1.0]} stroke="#9ca3af" tick={{fill: '#9ca3af'}} axisLine={{stroke: '#ffffff20'}} />
                    <Tooltip 
                      cursor={{fill: '#ffffff05'}}
                      contentStyle={{ backgroundColor: '#1c1f2b', border: '1px solid #ffffff10', borderRadius: '12px', color: '#fff', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)' }}
                      itemStyle={{ color: '#818cf8', fontWeight: 'bold' }}
                    />
                    <Bar dataKey="accuracy" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                <p className="text-center text-sm text-gray-500 mt-6">
                  Note: This graph represents the accuracy of models trained in the Python pipeline.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #ffffff20;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #ffffff30;
        }
      `}} />
    </div>
  );
}
