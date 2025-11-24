'use client';

import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import ForkWarning from './ForkWarning';
import TransactionConfirmationModal from './TransactionConfirmationModal';
import { useTransaction } from '@/contexts/TransactionContext';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { isOpen, title, description, details, loading, confirm, reject } = useTransaction();

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar />
      
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <Header />
        
        {/* Fork Warning */}
        <div className="px-6 pt-4">
          <ForkWarning />
        </div>
        
        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
          {children}
        </main>
      </div>

      {/* Transaction Confirmation Modal */}
      <TransactionConfirmationModal
        isOpen={isOpen}
        onConfirm={confirm}
        onReject={reject}
        title={title}
        description={description}
        details={details}
        loading={loading}
      />
    </div>
  );
}

