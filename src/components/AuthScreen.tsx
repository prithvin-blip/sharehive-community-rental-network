import { motion } from 'motion/react';
import { Hexagon } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function AuthScreen() {
  const { signIn } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-gray-100"
      >
        <div className="flex flex-col items-center">
          <div className="h-16 w-16 bg-yellow-400 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
            <Hexagon className="h-10 w-10 text-slate-900" />
          </div>
          <h2 className="mt-2 text-center text-3xl font-bold tracking-tight text-gray-900">
            Share Hive
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600 font-medium">
            Exclusive Campus Rental Network
            <br/>Dayananda Sagar College of Engineering
          </p>
        </div>
        
        <div className="mt-8 space-y-4">
          <button
            onClick={signIn}
            className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-xl text-slate-900 bg-yellow-400 hover:bg-yellow-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-400 transition-colors shadow-sm"
          >
            Sign in with Google
          </button>
        </div>
      </motion.div>
    </div>
  );
}
