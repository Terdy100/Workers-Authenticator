/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { getSupabase, handleSupabaseError } from './supabase';
import { QRCodeSVG } from 'qrcode.react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { 
  ShieldCheck, 
  User as UserIcon, 
  Scan, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  QrCode,
  ArrowLeft,
  Camera,
  Shield,
  RefreshCw,
  Clock,
  Settings,
  LogIn,
  UserPlus,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface WorkerProfile {
  id?: string;
  name: string;
  workerId: string;
  photoUrl: string;
  ghanaCardUrl?: string;
  role?: 'worker' | 'admin';
}

interface VerificationSession {
  id: string;
  inspectorId: string;
  workerId?: string;
  status: 'pending' | 'verified' | 'expired';
  createdAt: string;
  verifiedAt?: string;
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'selection' | 'worker' | 'inspector' | 'profile_setup' | 'auth'>('selection');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [configError, setConfigError] = useState<string | null>(null);
  
  const isAdmin = user?.email === 'seyramsparkdzakpasu100@gmail.com' || profile?.role === 'admin';
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [scannedWorker, setScannedWorker] = useState<WorkerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const channelRef = useRef<any>(null);
  
  // Form state for profile setup
  const [nameInput, setNameInput] = useState('');
  const [workerIdInput, setWorkerIdInput] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [ghanaCardFile, setGhanaCardFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [ghanaCardPreview, setGhanaCardPreview] = useState<string>('');

  // Check auth state on load
  useEffect(() => {
    // Check for Supabase config
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      setConfigError('Supabase configuration is missing. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your Vercel or Netlify environment variables.');
      setLoading(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const role = params.get('role');
    if (role === 'inspector') {
      setView('inspector');
    } else if (role === 'worker') {
      setView('worker');
    }

    const checkUser = async () => {
      const { data: { session } } = await getSupabase().auth.getSession();
      setUser(session?.user ?? null);
      if (session?.user) {
        await fetchProfile(session.user.id);
      }
      setLoading(false);
    };

    checkUser();

    const { data: { subscription } } = getSupabase().auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await getSupabase()
        .from('workers')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (data) {
        setProfile({
          id: data.id,
          name: data.name,
          workerId: data.worker_id,
          photoUrl: data.photo_url,
          ghanaCardUrl: data.ghana_card_url,
          role: data.role
        });
        setNameInput(data.name);
        setWorkerIdInput(data.worker_id);
        setPhotoPreview(data.photo_url);
        setGhanaCardPreview(data.ghana_card_url);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  };

  const handleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      if (authMode === 'signup') {
        const { error } = await getSupabase().auth.signUp({ email, password });
        if (error) throw error;
        setError("Success! Please check your email to verify your account, then log in.");
        setAuthMode('login');
      } else {
        const { error } = await getSupabase().auth.signInWithPassword({ email, password });
        if (error) throw error;
        setView('selection');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await getSupabase().auth.signOut();
    setView('selection');
  };

  // Timer for QR expiry
  useEffect(() => {
    let timer: any;
    if (view === 'inspector' && session && session.status === 'pending') {
      timer = setInterval(() => {
        const now = Date.now();
        const created = new Date(session.createdAt).getTime();
        const diff = Math.floor((now - created) / 1000);
        const remaining = 120 - diff;
        
        if (remaining <= 0) {
          setTimeLeft(0);
          clearInterval(timer);
        } else {
          setTimeLeft(remaining);
        }
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [view, session]);

  const uploadFile = async (file: File, path: string) => {
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${path}/${fileName}`;

      const { error: uploadError } = await getSupabase()
        .storage
        .from('worker-images')
        .upload(filePath, file);

      if (uploadError) {
        console.error('Storage Upload Error:', uploadError);
        throw new Error(`Storage Error: ${uploadError.message}`);
      }

      const { data } = getSupabase()
        .storage
        .from('worker-images')
        .getPublicUrl(filePath);

      return data.publicUrl;
    } catch (err: any) {
      throw new Error(err.message || 'Failed to upload image to storage.');
    }
  };

  const saveProfile = async () => {
    if (!nameInput || !workerIdInput) {
      setError("Name and Worker ID are required.");
      return;
    }

    if (!profile && !photoFile) {
      setError("Please upload a passport photo.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // 1. Check if this Worker ID is already taken by someone else
      const { data: existingWorker, error: checkError } = await getSupabase()
        .from('workers')
        .select('id, worker_id')
        .eq('worker_id', workerIdInput)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existingWorker && existingWorker.id && existingWorker.id !== user.id && !isAdmin) {
        setError(`The Worker ID "${workerIdInput}" is already registered to another account.`);
        setLoading(false);
        return;
      }

      if (!isAdmin && profile) {
        setError("Only administrators can modify worker profiles.");
        setLoading(false);
        return;
      }

      let finalPhotoUrl = photoPreview;
      let finalGhanaCardUrl = ghanaCardPreview;

      // Upload new files if selected
      if (photoFile) {
        finalPhotoUrl = await uploadFile(photoFile, 'photos');
      }
      if (ghanaCardFile) {
        finalGhanaCardUrl = await uploadFile(ghanaCardFile, 'ghana-cards');
      }

      const newProfile: WorkerProfile = { 
        id: user.id,
        name: nameInput, 
        workerId: workerIdInput,
        photoUrl: finalPhotoUrl,
        ghanaCardUrl: finalGhanaCardUrl || undefined
      };
      
      // Prepare the data for Supabase
      const upsertData: any = {
        worker_id: workerIdInput,
        name: nameInput,
        photo_url: finalPhotoUrl,
        ghana_card_url: finalGhanaCardUrl || null,
        role: profile?.role || (isAdmin ? 'admin' : 'worker')
      };

      // ADMIN LOGIC: 
      // If you are the admin, we want to make sure your profile is linked to your Auth ID
      // but ONLY if you are registering your "Primary" admin ID.
      const isAdminEmail = user.email === 'seyramsparkdzakpasu100@gmail.com';
      const isKnownAdminId = ['SP-0001A', 'Spark-001', 'Spark-0001', 'Spark-Admin'].includes(workerIdInput);
      
      if (profile?.id) {
        // If we already have a profile loaded, keep that link
        upsertData.id = profile.id;
      } else if (isAdminEmail && isKnownAdminId) {
        // If this is your first time registering one of your admin IDs, link it to your account
        upsertData.id = user.id;
      }
      // For all other workers registered by you, we leave 'id' empty. 
      // This allows you to create as many workers as you want without "Unique ID" conflicts.
      
      console.log('Saving profile as admin:', isAdminEmail, 'Data:', upsertData);

      const { error: dbError } = await getSupabase()
        .from('workers')
        .upsert(upsertData);

      if (dbError) throw dbError;
      
      setProfile(newProfile);
      setView('selection');
    } catch (err: any) {
      const errorMessage = err.message || "Failed to save profile. Please check your connection.";
      setError(errorMessage);
      
      // Determine if it's a storage error or a database error for the logs
      const errorPath = errorMessage.includes('Storage') ? 'storage/worker-images' : `workers/${workerIdInput}`;
      handleSupabaseError(err, 'create', errorPath);
    } finally {
      setLoading(false);
    }
  };

  const createSession = async () => {
    // Remove global loading for a more "immediate" feel
    setError(null);
    setScannedWorker(null);
    
    // Clean up existing channel if any
    if (channelRef.current) {
      getSupabase().removeChannel(channelRef.current);
      channelRef.current = null;
    }

    try {
      const inspectorId = Math.random().toString(36).substring(7);
      const { data, error: dbError } = await getSupabase()
        .from('verifications')
        .insert({
          inspector_id: inspectorId,
          status: 'pending'
        })
        .select()
        .single();

      if (dbError) throw dbError;

      const newSession: VerificationSession = {
        id: data.id,
        inspectorId: data.inspector_id,
        status: data.status,
        createdAt: data.created_at
      };

      setSession(newSession);
      setTimeLeft(120); // Reset timer
      console.log('Session created:', newSession.id);

      // Listen for updates using Supabase Realtime
      const channel = getSupabase()
        .channel(`verification_${data.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'verifications',
            filter: `id=eq.${data.id}`
          },
          async (payload) => {
            console.log('Realtime update received:', payload);
            const updatedData = payload.new;
            
            if (updatedData.status === 'verified' && updatedData.worker_id) {
              console.log('Worker verified, fetching details for:', updatedData.worker_id);
              
              // Fetch data from the workers table
              const { data: workerData, error: workerError } = await getSupabase()
                .from('workers')
                .select('name, worker_id, photo_url, ghana_card_url')
                .eq('worker_id', updatedData.worker_id)
                .single();

              if (!workerError && workerData) {
                console.log('Worker details fetched securely:', workerData.name);
                setScannedWorker({
                  name: workerData.name,
                  workerId: workerData.worker_id,
                  photoUrl: workerData.photo_url,
                  // We check if the card exists, but we DO NOT store the real URL in state
                  ghanaCardUrl: workerData.ghana_card_url ? 'VERIFIED_HIDDEN' : null
                });
              }
            }
          }
        )
        .subscribe();

      channelRef.current = channel;
    } catch (err: any) {
      console.error("Session creation failed:", err);
      setError("Failed to start verification. Please try again.");
    }
  };

  const handleScan = async (sessionId: string) => {
    if (!profile) {
      setError("Please set up your worker profile first.");
      setView('profile_setup');
      return;
    }
    
    setLoading(true);
    try {
      // 1. Verify the worker exists in the database first to avoid FK violation
      const { data: workerExists, error: workerCheckError } = await getSupabase()
        .from('workers')
        .select('worker_id')
        .eq('worker_id', profile.workerId)
        .single();

      if (workerCheckError || !workerExists) {
        setError("Your worker profile was not found in the official database. Please re-register your profile.");
        setView('profile_setup');
        return;
      }

      // 2. Fetch the session
      const { data: sessionData, error: fetchError } = await getSupabase()
        .from('verifications')
        .select('*')
        .eq('id', sessionId)
        .single();
      
      if (fetchError || !sessionData) {
        setError("Invalid or expired session.");
        return;
      }

      const created = new Date(sessionData.created_at).getTime();
      if (Date.now() - created > 120000) {
        setError("This QR code has expired. Ask for a new one.");
        return;
      }

      const { error: updateError } = await getSupabase()
        .from('verifications')
        .update({
          worker_id: profile.workerId,
          status: 'verified',
          verified_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (updateError) throw updateError;
      
      setSession({
        id: sessionData.id,
        inspectorId: sessionData.inspector_id,
        workerId: profile.workerId,
        status: 'verified',
        createdAt: sessionData.created_at
      });
    } catch (err: any) {
      setError(err.message || "Verification failed. Please try again.");
      handleSupabaseError(err, 'update', `verifications/${sessionId}`);
    } finally {
      setLoading(false);
    }
  };

  if (configError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl border border-red-100 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Configuration Error</h2>
          <p className="text-slate-500 mb-6">{configError}</p>
          <div className="bg-slate-50 p-4 rounded-xl text-left text-xs font-mono text-slate-600">
            1. Go to Vercel Dashboard<br/>
            2. Settings &gt; Environment variables<br/>
            3. Add VITE_SUPABASE_URL<br/>
            4. Add VITE_SUPABASE_ANON_KEY
          </div>
        </div>
      </div>
    );
  }

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('selection')}>
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
          <span className="font-bold text-lg tracking-tight">Spark Wash</span>
        </div>
        <div className="flex items-center gap-4">
          {user && (
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setView('profile_setup')}
                className="flex items-center gap-2 text-sm font-semibold bg-slate-100 py-1.5 px-3 rounded-full hover:bg-slate-200 transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">Profile</span>
              </button>
              <button 
                onClick={handleLogout}
                className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-6">
        <AnimatePresence mode="wait">
          {view === 'selection' && (
            <motion.div 
              key="selection"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8 mt-8"
            >
              <div className="text-center">
                <h1 className="text-3xl font-bold mb-2">Verification System</h1>
                <p className="text-slate-500">Fast, secure identity checks for Spark Wash workers.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <button 
                  onClick={() => {
                    if (!user) {
                      setAuthMode('login');
                      setView('auth');
                    } else if (!profile) {
                      // Worker is logged in but has no profile record yet
                      setView('worker'); 
                    } else {
                      setView('worker');
                    }
                  }}
                  className="bg-white p-8 rounded-3xl shadow-md border border-slate-100 hover:border-emerald-500 transition-all text-left group"
                >
                  <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <UserIcon className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">I am a Worker</h3>
                  <p className="text-slate-500 text-sm">
                    {!user ? 'Sign in to see your ID.' : (profile ? 'View your digital ID and scan codes.' : 'Contact admin to register your profile.')}
                  </p>
                </button>

                <button 
                  onClick={() => {
                    setView('inspector');
                    createSession();
                  }}
                  className="bg-white p-8 rounded-3xl shadow-md border border-slate-100 hover:border-blue-500 transition-all text-left group"
                >
                  <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Shield className="w-7 h-7 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">I am an Inspector</h3>
                  <p className="text-slate-500 text-sm">Generate a 2-minute code for a worker to scan.</p>
                </button>
              </div>
            </motion.div>
          )}

          {view === 'auth' && (
            <motion.div 
              key="auth"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md mx-auto bg-white rounded-3xl shadow-xl p-8 border border-slate-100 mt-8"
            >
              <h2 className="text-2xl font-bold text-slate-900 mb-2">{authMode === 'login' ? 'Worker Login' : 'Worker Sign Up'}</h2>
              <p className="text-slate-500 mb-8 text-sm">
                {authMode === 'login' ? 'Welcome back! Please enter your credentials.' : 'Create an account to register your worker profile.'}
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl py-3 px-4 focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="worker@sparkwash.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                  <input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl py-3 px-4 focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="••••••••"
                  />
                </div>

                {error && (
                  <div className="p-4 bg-red-50 text-red-600 rounded-xl text-sm flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                  </div>
                )}

                <button 
                  onClick={handleAuth}
                  disabled={loading || !email || !password}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-4 rounded-2xl transition-all flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (authMode === 'login' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />)}
                  {authMode === 'login' ? 'Sign In' : 'Sign Up'}
                </button>

                <button 
                  onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                  className="w-full text-slate-500 text-sm hover:text-emerald-600 transition-colors"
                >
                  {authMode === 'login' ? "Don't have an account? Sign Up" : "Already have an account? Log In"}
                </button>

                <button 
                  onClick={() => setView('selection')}
                  className="w-full text-slate-400 font-medium py-2 hover:text-slate-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}

          {view === 'profile_setup' && (
            <motion.div 
              key="profile_setup"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md mx-auto bg-white rounded-3xl shadow-xl p-8 border border-slate-100 mt-8"
            >
              <h2 className="text-2xl font-bold text-slate-900 mb-6">Official Profile Setup</h2>
              <p className="text-slate-500 mb-6 text-sm">Enter your official details. These will be stored in our backend for inspector verification.</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. John Doe"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl py-3 px-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Worker ID</label>
                  <input 
                    type="text" 
                    placeholder="e.g. SW-1024"
                    value={workerIdInput}
                    onChange={(e) => setWorkerIdInput(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl py-3 px-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Passport Photo</label>
                    <div className="relative group">
                      <div className="w-full h-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center overflow-hidden transition-colors group-hover:border-emerald-500">
                        {photoPreview ? (
                          <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <Camera className="w-6 h-6 text-slate-300" />
                        )}
                        <input 
                          type="file" 
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setPhotoFile(file);
                              setPhotoPreview(URL.createObjectURL(file));
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Ghana Card (Opt)</label>
                    <div className="relative group">
                      <div className="w-full h-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center overflow-hidden transition-colors group-hover:border-emerald-500">
                        {ghanaCardPreview ? (
                          <img src={ghanaCardPreview} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <Shield className="w-6 h-6 text-slate-300" />
                        )}
                        <input 
                          type="file" 
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setGhanaCardFile(file);
                              setGhanaCardPreview(URL.createObjectURL(file));
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={saveProfile}
                  disabled={loading || !nameInput || !workerIdInput || !isAdmin}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-4 px-6 rounded-2xl transition-all mt-4"
                >
                  {loading ? 'Processing...' : (isAdmin ? 'Save Changes' : 'Viewing Only (Admin Required)')}
                </button>
                <button 
                  onClick={() => setView('selection')}
                  className="w-full text-slate-400 font-medium py-2 hover:text-slate-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}

          {view === 'worker' && (
            <motion.div 
              key="worker"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <button 
                onClick={() => setView('selection')}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              
              <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
                <div className="p-8 text-center">
                  <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Camera className="w-10 h-10 text-emerald-600" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Scan Inspector Code</h2>
                  <p className="text-slate-500 mb-8">Point your camera at the QR code shown by the inspector.</p>
                  
                  <Scanner onScan={handleScan} />
                </div>
              </div>

              {session?.status === 'verified' && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-emerald-50 border border-emerald-100 p-6 rounded-2xl flex items-center gap-4"
                >
                  <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  <div>
                    <h4 className="font-bold text-emerald-900 text-lg">Identity Verified!</h4>
                    <p className="text-emerald-700">The inspector has received your details.</p>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {view === 'inspector' && (
            <motion.div 
              key="inspector"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <button 
                onClick={() => {
                  setView('selection');
                  setSession(null);
                  setScannedWorker(null);
                }}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>

              <div className="bg-white rounded-3xl shadow-xl p-8 border border-slate-100 text-center relative overflow-hidden">
                {!scannedWorker ? (
                  <>
                    <h2 className="text-2xl font-bold mb-2">Verification Code</h2>
                    <p className="text-slate-500 mb-8">Ask the worker to scan this code.</p>
                    
                    <div className="bg-slate-50 p-8 rounded-3xl inline-block border border-slate-100 mb-8 relative">
                      {session?.id && timeLeft > 0 ? (
                        <div className="relative">
                          <QRCodeSVG 
                            value={session.id} 
                            size={200}
                            level="H"
                            includeMargin={true}
                            className={cn(timeLeft < 10 && "opacity-50")}
                          />
                          {timeLeft < 10 && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-4xl font-bold text-red-600">{timeLeft}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="w-[200px] h-[200px] flex flex-col items-center justify-center gap-4">
                          {timeLeft <= 0 ? (
                            <>
                              <AlertCircle className="w-12 h-12 text-red-500" />
                              <span className="text-red-600 font-bold">Code Expired</span>
                            </>
                          ) : (
                            <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
                          )}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-col items-center gap-4">
                      {timeLeft > 0 ? (
                        <div className="flex items-center gap-2 text-slate-600 bg-slate-100 px-4 py-2 rounded-full">
                          <Clock className="w-4 h-4" />
                          <span className="text-sm font-bold">Expires in {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                        </div>
                      ) : (
                        <button 
                          onClick={createSession}
                          className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all"
                        >
                          <RefreshCw className="w-5 h-5" />
                          Regenerate Code
                        </button>
                      )}
                      
                      {timeLeft > 0 && (
                        <div className="flex items-center justify-center gap-2 text-slate-400 animate-pulse">
                          <QrCode className="w-4 h-4" />
                          <span className="text-sm font-medium uppercase tracking-widest">Waiting for scan...</span>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-8"
                  >
                    <div className="flex flex-col items-center">
                      <div className="w-32 h-32 bg-slate-100 rounded-full flex items-center justify-center relative mb-6">
                        {scannedWorker.photoUrl ? (
                          <img 
                            src={scannedWorker.photoUrl} 
                            alt={scannedWorker.name} 
                            className="w-full h-full rounded-full object-cover border-4 border-white shadow-2xl"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <UserIcon className="w-16 h-16 text-slate-300" />
                        )}
                        <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-2 rounded-full border-4 border-white shadow-lg">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="text-center">
                        <h2 className="text-4xl font-black text-slate-900 tracking-tight">{scannedWorker.name}</h2>
                        <div className="flex items-center justify-center gap-2 mt-2">
                          <span className="bg-emerald-100 text-emerald-700 text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full">
                            Verified Worker
                          </span>
                          <span className="bg-slate-100 text-slate-600 text-xs font-mono font-bold px-3 py-1 rounded-full">
                            {scannedWorker.workerId}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-1">Status</span>
                        <div className="text-lg font-bold text-emerald-600 flex items-center gap-2">
                          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                          Active
                        </div>
                      </div>
                      <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block mb-1">Company</span>
                        <p className="text-lg font-bold text-slate-700">Spark Wash</p>
                      </div>
                    </div>

                    {scannedWorker.ghanaCardUrl && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest">Ghana Card Verification</span>
                          <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            Official Document
                          </span>
                        </div>
                        <div className="rounded-3xl overflow-hidden border-4 border-slate-50 shadow-xl bg-slate-100 relative">
                          {/* We use a generic blurred card image instead of the real one */}
                          <img 
                            src="https://picsum.photos/seed/id-card/800/500?blur=10" 
                            alt="ID Verification" 
                            className="w-full h-auto object-contain max-h-[300px] opacity-40 grayscale"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-50/10 backdrop-blur-[2px]">
                            <div className="bg-white/95 px-8 py-4 rounded-3xl shadow-2xl border border-emerald-100 flex flex-col items-center gap-2 transform -rotate-2">
                              <div className="bg-emerald-100 p-2 rounded-full">
                                <ShieldCheck className="w-8 h-8 text-emerald-600" />
                              </div>
                              <span className="text-2xl font-black text-emerald-700 tracking-tighter uppercase">ID Verified</span>
                              <div className="h-px w-full bg-emerald-100 my-1" />
                              <span className="text-[9px] font-black text-emerald-600/60 uppercase tracking-[0.2em]">Privacy Protected</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="pt-4">
                      <button 
                        onClick={() => {
                          setScannedWorker(null);
                          createSession();
                        }}
                        className="w-full bg-slate-900 text-white font-bold py-5 px-6 rounded-3xl hover:bg-slate-800 active:scale-[0.98] transition-all shadow-xl shadow-slate-200"
                      >
                        Verify Another Worker
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-6 left-6 right-6 sm:left-auto sm:right-6 sm:w-96 bg-red-600 text-white p-4 rounded-2xl shadow-2xl flex items-center gap-3 z-50"
          >
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">{error}</p>
            <button onClick={() => setError(null)} className="ml-auto text-white/60 hover:text-white">
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading && (
        <div className="fixed inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center z-50">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      )}
    </div>
  );
}

function Scanner({ onScan }: { onScan: (data: string) => void }) {
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    if (scanning) {
      scannerRef.current = new Html5QrcodeScanner(
        "qr-reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      scannerRef.current.render(
        (decodedText) => {
          onScan(decodedText);
          setScanning(false);
          scannerRef.current?.clear();
        },
        (error) => {
          // Ignore errors during scanning
        }
      );
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
      }
    };
  }, [scanning, onScan]);

  return (
    <div className="space-y-4">
      {!scanning ? (
        <button 
          onClick={() => setScanning(true)}
          className="w-full bg-slate-900 text-white font-semibold py-4 px-6 rounded-2xl flex items-center justify-center gap-2 hover:bg-slate-800 transition-all"
        >
          <Camera className="w-5 h-5" />
          Start Camera
        </button>
      ) : (
        <div id="qr-reader" className="overflow-hidden rounded-2xl border-2 border-slate-100"></div>
      )}
    </div>
  );
}
