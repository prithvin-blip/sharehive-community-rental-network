import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ShoppingBag, PlusCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.displayName?.split(' ')[0] || 'Student';

  return (
    <div className="max-w-4xl mx-auto pt-8 sm:pt-16">
      <div className="text-center mb-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-medium mb-6"
        >
          <Sparkles className="w-4 h-4" />
          <span>DSCE Elite Network</span>
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight mb-4"
        >
          Welcome back, {firstName}
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-lg text-gray-600 mb-10 max-w-2xl mx-auto"
        >
          Start your journey in the campus community rental network.
        </motion.p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        <motion.div
           initial={{ opacity: 0, x: -20 }}
           animate={{ opacity: 1, x: 0 }}
           transition={{ delay: 0.3 }}
        >
          <Link
            to="/sell"
            className="group block w-full h-full p-8 bg-white border-2 border-gray-100 hover:border-yellow-400 rounded-3xl transition-all shadow-sm hover:shadow-md"
          >
            <div className="bg-yellow-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-yellow-400 group-hover:text-white transition-colors text-yellow-600">
              <PlusCircle className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Sell</h2>
            <p className="text-gray-500 font-medium">Lend an item</p>
            <p className="text-sm text-gray-400 mt-4 leading-relaxed">
              List calculators, lab coats, and engineering books you aren't using today and earn passive income from your peers.
            </p>
          </Link>
        </motion.div>

        <motion.div
           initial={{ opacity: 0, x: 20 }}
           animate={{ opacity: 1, x: 0 }}
           transition={{ delay: 0.4 }}
        >
          <Link
            to="/buy"
            className="group block w-full h-full p-8 bg-white border-2 border-gray-100 hover:border-indigo-400 rounded-3xl transition-all shadow-sm hover:shadow-md"
          >
            <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-indigo-500 group-hover:text-white transition-colors text-indigo-500">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Buy</h2>
            <p className="text-gray-500 font-medium">Rent an item</p>
            <p className="text-sm text-gray-400 mt-4 leading-relaxed">
              Need a drafter for your Engineering Drawing lab instantly? Borrow from students on campus right now.
            </p>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
