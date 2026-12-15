import React from 'react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { SidebarProvider, useSidebar } from '../context/SidebarContext';

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isOpen } = useSidebar();
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar />
      <div className={`flex min-h-dvh flex-col transition-[padding] duration-200 ${isOpen ? 'lg:pl-64' : ''}`}>
        <Header />
        <main className="mx-auto w-full max-w-[var(--max-width-content)] flex-1 px-4 pb-12 pt-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
};

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <SidebarProvider>
    <Shell>{children}</Shell>
  </SidebarProvider>
);

export default MainLayout;
