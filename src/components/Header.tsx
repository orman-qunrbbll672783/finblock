"use client";

import { Zap, Github, ExternalLink } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold text-white tracking-tight">FinBlock</span>
              <span className="ml-2 text-xs font-medium text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded-full border border-blue-400/20">
                TESTNET
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-1 text-sm text-gray-400">
            <span className="italic">&quot;Build your financial AI, block by block&quot;</span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://testnet.algoexplorer.io/dispenser"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm text-emerald-400 hover:text-emerald-300 transition-colors bg-emerald-400/10 hover:bg-emerald-400/15 px-3 py-1.5 rounded-lg border border-emerald-400/20"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Fund Wallet
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 hover:text-white transition-colors"
            >
              <Github className="w-5 h-5" />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
