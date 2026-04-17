'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { extractTextFromPDF } from '@/lib/pdf-extractor';
import { processPDFTextWithGroq } from '@/app/actions';
import { FileUp, Loader2, FileText, CheckCircle2, Copy } from 'lucide-react';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'extracting' | 'processing' | 'done' | 'error'>('idle');
  const [result, setResult] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setStatus('extracting');
    setErrorMsg('');
    setResult('');
    
    try {
      // 1. Extract text
      const extracted = await extractTextFromPDF(selectedFile);
      setPageCount(extracted.pages);

      // 2. Decide next steps based on page count
      if (!extracted.text.trim()) {
        setResult("⚠️ No readable text could be extracted from this PDF. It might be a scanned document or an image-based PDF without a text layer.");
        setStatus('done');
      } else if (extracted.pages <= 20) {
        setStatus('processing');
        const groqResponse = await processPDFTextWithGroq(extracted.text);
        
        if (groqResponse.success) {
          setResult(groqResponse.result || 'No result generated.');
          setStatus('done');
        } else {
          throw new Error(groqResponse.error);
        }
      } else {
        // Just return the raw raw text and skip groq
        setResult(`**⚠️ Note:** PDF has ${extracted.pages} pages (Limit is 20 for AI Processing).\nHere is the raw extracted text instead:\n\n---\n\n${extracted.text}`);
        setStatus('done');
      }

    } catch (err: any) {
      setStatus('error');
      setErrorMsg(err.message || 'An unexpected error occurred.');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    maxFiles: 1
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col items-center">
      
      {/* Header section */}
      <div className="text-center mb-12 animate-fade-in max-w-2xl">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary mb-4 drop-shadow-sm">
          Intelligent PDF Extractor
        </h1>
        <p className="text-lg text-slate-300">
          Upload any PDF to extract text magically. Documents under 20 pages get AI-powered context and perfectly formatted outputs.
        </p>
      </div>

      {/* Main Upload / Processor Area */}
      <div className="w-full max-w-4xl glass-panel rounded-3xl p-8 md:p-12 animate-fade-in relative transition-all shadow-2xl">
        
        {status === 'idle' && (
          <div 
            {...getRootProps()} 
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 ease-in-out group ${
              isDragActive 
                ? 'border-primary bg-primary/10 scale-[1.02]' 
                : 'border-slate-700 hover:border-primary/50 hover:bg-slate-800/30'
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <FileUp className="w-10 h-10 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-slate-200">
                {isDragActive ? 'Drop your PDF here' : 'Drag & Drop your PDF'}
              </h3>
              <p className="text-sm text-slate-400">or click to browse from your computer</p>
            </div>
          </div>
        )}

        {/* Loading States */}
        {(status === 'extracting' || status === 'processing') && (
          <div className="flex flex-col items-center justify-center py-16 space-y-6 text-center">
            <Loader2 className="w-16 h-16 text-primary animate-spin" />
            <div className="space-y-2">
              <h3 className="text-2xl font-semibold text-slate-200 animate-pulse-slow">
                {status === 'extracting' ? 'Extracting Text...' : 'AI is Processing Document...'}
              </h3>
              <p className="text-slate-400">
                {status === 'extracting' 
                  ? 'Reading PDF pages. This might take a moment for larger files.'
                  : `Document has ${pageCount} pages. Groq is summarizing and formatting.`}
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {status === 'error' && (
          <div className="text-center py-12 space-y-4">
            <div className="inline-flex w-16 h-16 rounded-full bg-red-500/20 items-center justify-center mb-4">
              <span className="text-2xl">❌</span>
            </div>
            <h3 className="text-xl font-semibold text-red-400">Processing Failed</h3>
            <p className="text-slate-300">{errorMsg}</p>
            <button 
              onClick={() => setStatus('idle')}
              className="mt-6 px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors border border-slate-700"
            >
              Try Another File
            </button>
          </div>
        )}

        {/* Success State (Results) */}
        {status === 'done' && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-2xl font-semibold flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-green-400" />
                  Extraction Complete
                </h3>
                <p className="text-sm text-slate-400 mt-1 flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  {file?.name} ({pageCount} pages)
                </p>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={handleCopy}
                  className="flex items-center gap-2 px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary-dark font-medium rounded-lg transition-all border border-primary/30"
                >
                  <Copy className="w-4 h-4" />
                  {copied ? 'Copied!' : 'Copy Results'}
                </button>
                <button 
                  onClick={() => setStatus('idle')}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-200 font-medium rounded-lg transition-all border border-white/10"
                >
                  Start Over
                </button>
              </div>
            </div>

            <div className="relative">
              <div className="absolute top-0 right-0 h-full w-4 bg-gradient-to-l from-[#030014] to-transparent pointer-events-none z-10" />
              <div className="bg-black/40 rounded-xl p-6 border border-white/5 h-[500px] overflow-y-auto font-mono text-sm leading-relaxed text-slate-300 whitespace-pre-wrap rounded-lg">
                {result}
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
