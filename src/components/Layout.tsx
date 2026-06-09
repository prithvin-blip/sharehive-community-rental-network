import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Hexagon, Home, ShoppingBag, PlusCircle, User, LogOut } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const location = useLocation();

  const navigation = [
    { name: 'Dashboard', href: '/', icon: Home },
    { name: 'Buy (Borrow)', href: '/buy', icon: ShoppingBag },
    { name: 'Sell (Lend)', href: '/sell', icon: PlusCircle },
    { name: 'Profile', href: '/profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex">
              <Link to="/" className="flex-shrink-0 flex items-center gap-2">
                <Hexagon className="h-8 w-8 text-yellow-500 fill-yellow-400" />
                <span className="font-bold text-xl text-slate-900 tracking-tight hidden sm:block">Share Hive</span>
              </Link>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="hidden sm:flex items-center space-x-1">
                {navigation.map((item) => (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      location.pathname === item.href
                        ? 'bg-yellow-50 text-yellow-800'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
              
              <div className="flex items-center space-x-3 border-l border-gray-200 pl-4">
                <img
                  src={user?.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'}
                  alt={user?.displayName || 'User'}
                  className="h-8 w-8 rounded-full border border-gray-200"
                />
                <button
                  onClick={signOut}
                  className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  aria-label="Sign out"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 mb-20 sm:mb-0">
        {children}
      </main>
      
      {/* Mobile nav */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 pb-safe">
        <div className="flex justify-around">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex flex-col items-center py-3 px-2 ${
                  isActive ? 'text-yellow-600' : 'text-gray-500'
                }`}
              >
                <Icon className="h-6 w-6" />
                <span className="text-[10px] mt-1 font-medium">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
